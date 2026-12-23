"""PDF를 쪽마다 WebP 이미지로 바꾼다. 원본 그림과의 일치도(SSIM)가 기준보다 낮으면 품질을 올려 다시 저장한다.

사용법: python3 scripts/render.py <PDF 폴더> <출력 폴더> <기록 파일.json> [긴 매뉴얼이면 manual]
필요한 것: pip install pymupdf opencv-python-headless numpy
"""
import hashlib, json, os, sys
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np, pymupdf

MIN = 0.97  # 원본 일치도 하한
cv2.setNumThreads(1)
pymupdf.TOOLS.mupdf_display_errors(False)

def prep(a):
    a = cv2.cvtColor(a, cv2.COLOR_BGR2GRAY).astype(np.float32); m = cv2.blur(a, (8, 8))
    return a, m, cv2.blur(a * a, (8, 8)) - m * m

def ssim(A, b):
    a, ma, va = A; b, mb, vb = prep(b); ab = cv2.blur(a * b, (8, 8)) - ma * mb
    return float((((2 * ma * mb + 6.5) * (2 * ab + 58.5)) / ((ma * ma + mb * mb + 6.5) * (va + vb + 58.5))).mean())

def one(job):
    src, out, manual = job
    try:
        raw = open(src, 'rb').read(); name = hashlib.sha1(raw).hexdigest()[:10]; dst = os.path.join(out, name); os.makedirs(dst, exist_ok=True)
        doc = pymupdf.open(stream=raw, filetype='pdf'); low = 1; size = 0; ratio = []
        for i, p in enumerate(doc, 1):
            z = (1350 if manual else 1500) / min(p.rect.width, p.rect.height); ratio.append(round(p.rect.height / p.rect.width, 4))
            f = f'{dst}/{i}.webp'
            x = p.get_pixmap(matrix=pymupdf.Matrix(z, z), alpha=False); im = np.frombuffer(x.samples, np.uint8).reshape(x.height, x.width, 3)[:, :, ::-1].copy(); A = prep(im)
            for q in ((42, 60, 78, 92) if manual else (50, 65, 80, 92)):
                b = cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q])[1]; s = ssim(A, cv2.imdecode(b, 1))
                if s >= MIN: break
            open(f, 'wb').write(b); low = min(low, s); size += len(b)
        return os.path.basename(src), {'id': name, 'n': len(doc), 'r': ratio, 'min': round(low, 4), 'size': size}
    except Exception as e:
        return os.path.basename(src), {'error': f'{type(e).__name__}: {e}'}

if __name__ == '__main__':
    src, out, log = sys.argv[1:4]; manual = 'manual' in sys.argv[4:]
    done = json.load(open(log)) if os.path.exists(log) else {}
    jobs = [(os.path.join(src, f), out, manual) for f in sorted(os.listdir(src)) if f.lower().endswith('.pdf') and 'id' not in done.get(f, {})]
    with ProcessPoolExecutor(max(1, (os.cpu_count() or 2) - 1)) as ex:
        for k, (f, r) in enumerate(ex.map(one, jobs, chunksize=2), 1):
            done[f] = r
            if k % 100 == 0: json.dump(done, open(log, 'w')); print(k, '/', len(jobs), flush=True)
    json.dump(done, open(log, 'w')); ok = [r for r in done.values() if 'id' in r]
    print(f"문서 {len(ok)} · 쪽 {sum(r['n'] for r in ok)} · {sum(r['size'] for r in ok) / 1e6:.0f}MB · 가장 낮은 일치도 {min((r['min'] for r in ok), default=0)} · 실패 {[(f, r['error']) for f, r in done.items() if 'error' in r][:5]}")
