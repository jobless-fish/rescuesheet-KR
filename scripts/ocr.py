"""글자가 그림이나 윤곽선으로 들어 있는 쪽의 글자를 읽어 extract.py와 같은 모양으로 문단 자료에 채워 넣는다.

사용법: python3 scripts/ocr.py <PDF 폴더> <문단 폴더> <쪽 목록.json: [[문서 이름, 쪽], …]>
필요한 것: apt install tesseract-ocr tesseract-ocr-deu
"""
import collections, hashlib, io, json, os, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np, pymupdf
sys.path.insert(0, os.path.dirname(__file__))
from extract import paras, style, join
pymupdf.TOOLS.mupdf_display_errors(False); cv2.setNumThreads(1)
Z = 300 / 72

def words(img, lang, psm):
    ok, b = cv2.imencode('.png', img)
    r = subprocess.run(['tesseract', '-', '-', '-l', lang, '--psm', str(psm), '--dpi', '300', 'tsv'], input=b.tobytes(), capture_output=True, env={**os.environ, 'OMP_THREAD_LIMIT': '1'}).stdout.decode('utf8', 'replace')
    out = []
    for l in r.split('\n')[1:]:
        c = l.split('\t')
        if len(c) < 12 or c[0] != '5' or not c[11].strip(): continue
        x, y, w, h = map(int, c[6:10]); out.append((c[11].strip(), float(c[10]), x, y, x + w, y + h, tuple(c[2:5])))
    return out

def good(t, cf):
    a = re.sub(r'[^\w]', '', t)
    if not a: return cf > 85 and t in '-–/&+•.,:()'
    if len(a) == 1: return cf > 80 and bool(re.match(r'[\dA-Za-z]', a))
    if re.search(r'(.)\1\1', a) and not a.isdigit(): return False
    return cf > (45 if len(a) > 3 else 62)

def lines(img, lang):
    """색 띠 위의 글자를 놓치지 않게 회색·빨강·초록·파랑 화면에서 따로 읽고, 같은 자리는 더 확실한 쪽을 쓴다."""
    A = []
    for ch, psm in ((None, 11), (None, 3), (2, 11), (1, 11), (0, 11)):
        A += scan(img, cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) if ch is None else img[:, :, ch], lang, psm)
    A.sort(key=lambda l: -(l['cf'] + min(20, len(l['t'])))); out = []
    for l in A:
        if not any(abs(l['v'] - o['v']) < .6 * max(l['z'], o['z']) and l['a'] < o['e'] + .2 * o['z'] and l['e'] > o['a'] - .2 * o['z'] for o in out): out.append(l)
    return out, cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

def scan(img, src, lang, psm):
    W = [w for w in words(src, lang, psm) if good(w[0], w[1])]; G = collections.OrderedDict()
    for w in W: G.setdefault(w[6], []).append(w)
    out = []
    for ws in G.values():
        ws.sort(key=lambda w: w[2]); runs = [[ws[0]]]
        for w in ws[1:]:
            p = runs[-1][-1]; h = max(p[5] - p[3], w[5] - w[3])
            if w[2] - p[4] > 1.3 * h: runs.append([w])
            else: runs[-1].append(w)
        for r in runs:
            t = ' '.join(w[0] for w in r)
            if not re.search(r'[A-Za-zÀ-ÿ]{2}', t) and not re.fullmatch(r'\W*\d[\d.,/ ]*\W*', t): continue
            fl = [w[5] for w in r if not re.search(r'[gjpqyQ,;()ß/|]', w[0])] or [w[5] - .21 * (w[5] - w[3]) for w in r]
            base = float(np.median(fl)); tall = [base - w[3] for w in r if re.search(r'[A-ZÄÖÜbdfhklt0-9]', w[0])] or [(base - w[3]) * 1.38 for w in r]
            z = float(np.median(tall)) / .72; est = (max(w[4] for w in r) - r[0][2]) / (.5 * len(t)); z = min(z, 1.45 * est); x0, x1, y0, y1 = r[0][2], max(w[4] for w in r), min(w[3] for w in r), max(w[5] for w in r)
            if z < 14 or z > 260 or (x1 - x0) < .5 * z: continue
            b = img[y0:y1, x0:x1].reshape(-1, 3).astype(int); q, n = np.unique(b // 16, axis=0, return_counts=True); bg = b[(b // 16 == q[n.argmax()]).all(1)].mean(0); d = np.abs(b - bg).sum(1)
            if d.max() < 90: continue
            ink = b[d > d.max() * .8].mean(0); m = (np.abs(img[y0:y1, x0:x1].astype(int) - bg).sum(2) > d.max() * .5).astype(np.uint8); dt = cv2.distanceTransform(cv2.copyMakeBorder(m, 1, 1, 1, 1, 0), cv2.DIST_L2, 3); sk = dt[dt >= .9 * cv2.dilate(dt, np.ones((3, 3)))]; sk = sk[sk > 0]
            bold = len(sk) and 2 * float(np.mean(sk)) / z > .118; c = [int(v) for v in ink[::-1]]; c = [0, 0, 0] if max(c) < 70 else [255] * 3 if min(c) > 205 else c
            out.append({'t': t, 'a': x0 / Z, 'e': x1 / Z, 'v': base / Z, 'z': z / Z, 'd': (1, 0), 'cf': float(np.mean([w[1] for w in r])), 'p': [(len(t), z / Z, c[0] << 16 | c[1] << 8 | c[2], bool(bold))]})
    return out

def one(job):
    src, n, pages, xd = job; d = pymupdf.open(src); X = json.load(open(f'{xd}/{n}.json')); k = 0
    for i in pages:
        p = d[i - 1]
        if p.rotation: p.remove_rotation()
        x = p.get_pixmap(matrix=pymupdf.Matrix(Z, Z), alpha=False); im = np.frombuffer(x.samples, np.uint8).reshape(x.height, x.width, 3)[:, :, ::-1].copy()
        old = [s for s in X[i - 1]['s'] if not s.get('o')]; txt = ' '.join(s['t'] for s in old); lang = 'deu+eng' if os.path.basename(src)[:2] == 'de' else 'eng+deu' if re.search(r'\b(und|Legende|ab \d)', txt) else 'eng'
        L, g = lines(im, lang)
        L = [l for l in L if not any(abs(q[2] - l['v']) < .8 * l['z'] and q[0] < l['e'] and q[1] > l['a'] for s in old for q in s['l'])] # 이미 글자로 들어 있는 줄은 뺀다
        pix = cv2.resize(cv2.medianBlur(g, 5), (int(p.rect.width), int(p.rect.height)), interpolation=cv2.INTER_AREA); S = []
        for q in paras(L, np.full_like(pix, 255)):
            z, c, b = style(q); S.append({'t': join(q), 'z': z, 'c': f'{c:06x}', 'b': int(b), 'd': [1, 0], 'o': 1, 'l': [[round(l['a'], 1), round(l['e'], 1), round(l['v'], 1), round(l['z'], 1), l['t']] for l in q]})
        X[i - 1]['s'] = old + S; k += len(S)
    json.dump(X, open(f'{xd}/{n}.json', 'w'), ensure_ascii=False); return n, k

if __name__ == '__main__':
    src, xd, lst = sys.argv[1:4]; J = collections.defaultdict(set)
    for n, i in json.load(open(lst)): J[n].add(i)
    F = {hashlib.sha1(open(f'{src}/{f}', 'rb').read()).hexdigest()[:10]: f'{src}/{f}' for f in os.listdir(src) if f.endswith('.pdf')}
    with ProcessPoolExecutor() as ex: R = list(ex.map(one, [(F[n], n, sorted(p), xd) for n, p in J.items()]))
    print('문서', len(R), '문단', sum(r[1] for r in R))
