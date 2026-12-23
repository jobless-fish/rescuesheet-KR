"""PDF에는 들어 있지만 화면에는 보이지 않는 글자(흰 칸이나 그림에 덮인 옛 글)를 찾아 문단에 h 표시를 한다.
h가 붙은 문단은 korean.py가 옮기지 않는다.
사용법: python3 hidden.py <PDF폴더> <문단폴더> [문서…]"""
import collections, difflib, json, os, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np, pymupdf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from korean import hide_text
from raster import shot
Z = 3
def flat(t): return re.sub(r'[\W_]+', '', t).lower()
def rect(s): return min(l[0] for l in s['l']), min(l[2] - .75 * l[3] for l in s['l']), max(l[1] for l in s['l']), max(l[2] + .05 * l[3] for l in s['l'])
def cross(a, b):
    w, h = min(a[2], b[2]) - max(a[0], b[0]), min(a[3], b[3]) - max(a[1], b[1]); return w * h if w > .5 and h > .5 else 0
def lines(s): return [(l[0], l[2] - .75 * l[3], l[1], l[2] + .02 * l[3]) for l in s['l']]
def read(im, R):
    """여러 자리를 한 장에 쌓아 한 번에 읽는다. 자리마다 읽힌 글을 돌려준다."""
    H = []; Y = []; y = 30
    for r in R:
        x0, y0, x1, y1 = [int(v * Z) for v in (r[0] - 3, r[1] - 3, r[2] + 3, r[3] + 4)]; c = im[max(0, y0):y1, max(0, x0):x1].astype(np.uint8)
        if min(c.shape[:2]) < 6 or c.std() < 2: Y.append(None); continue
        c = cv2.cvtColor(c, cv2.COLOR_RGB2GRAY); m = np.median(c); c = 255 - c if m < 128 else c; hi, lo = np.median(c), np.percentile(c, 1); c = np.clip((c.astype(float) - lo) * 255 / max(12, hi - lo), 0, 255).astype(np.uint8); c = cv2.resize(c, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC); H.append((y, c)); Y.append((y - 20, y + c.shape[0] + 20)); y += c.shape[0] + 50
    if not H: return [''] * len(R)
    a = np.full((y + 10, max(c.shape[1] for _, c in H) + 60), 255, np.uint8)
    for y, c in H: a[y:y + c.shape[0], 30:30 + c.shape[1]] = c
    t = subprocess.run(['tesseract', 'stdin', 'stdout', '--psm', '6', '-l', 'deu+eng', 'tsv'], input=cv2.imencode('.png', a)[1].tobytes(), capture_output=True, env={**os.environ, 'OMP_THREAD_LIMIT': '1'}).stdout.decode('utf8', 'ignore')
    W = [(int(f[7]) + int(f[9]) / 2, f[11]) for f in (l.split('\t') for l in t.split('\n')[1:]) if len(f) > 11 and f[0] == '5']
    return [flat(''.join(w for v, w in W if q[0] <= v <= q[1])) if q else '' for q in Y]
def like(t, seen):
    """화면에서 읽은 글에 t가 얼마나 들어 있는가(0~1)."""
    t = flat(t)
    if not t or not seen: return 0
    return sum(b.size for b in difflib.SequenceMatcher(None, t, seen, autojunk=False).get_matching_blocks() if b.size > min(2, len(t) - 1)) / len(t)
def one(a):
    n, src, xf = a; pymupdf.TOOLS.mupdf_display_errors(False); os.environ['OMP_THREAD_LIMIT'] = '1'; cv2.setNumThreads(1); R = []
    P = json.load(open(xf)); d = pymupdf.open(src); q = None
    for i, x in enumerate(P):
        for s in x['s']: s.pop('h', None)
        S = [s for s in x['s'] if not s.get('o') and s['d'][0] == 1 and len(flat(s['t'])) > 1]
        if not S: continue
        g = d[i]
        if g.rotation: g.remove_rotation()
        T = g.get_texttrace(); low = min((t['bbox'][3] - t['bbox'][1] for t in T), default=0) * .8; cover = [(k, *b[1]) for k, b in enumerate(g.get_bboxlog()) if b[0] in ('fill-image', 'fill-shade', 'fill-path', 'fill-imgmask') and b[1][3] - b[1][1] >= low]; C_ = np.array(cover or [(-1, 0, 0, 0, 0)], float)
        def under(t):
            u = t['bbox']; w = np.minimum(C_[:, 3], u[2]) - np.maximum(C_[:, 1], u[0]); h = np.minimum(C_[:, 4], u[3]) - np.maximum(C_[:, 2], u[1]); return bool(((C_[:, 0] > t['seqno']) & (w > 0) & (h > 0) & (w * h > .85 * (u[2] - u[0]) * (u[3] - u[1]))).any())
        ghost = [t['bbox'] for t in T if t['type'] == 3 or t['opacity'] < .05 or under(t)]
        L = [lines(s) for s in S]; pair = collections.defaultdict(set)
        order = sorted((r[0], r, j) for j, l in enumerate(L) for r in l)
        for u, (_, a_, j) in enumerate(order):
            for _, b_, k in order[u + 1:]:
                if b_[0] > a_[2]: break
                if j != k and cross(a_, b_) > .12 * min((a_[2] - a_[0]) * (a_[3] - a_[1]), (b_[2] - b_[0]) * (b_[3] - b_[1])): pair[j].add(k); pair[k].add(j)
        big = [rect(q) for q in S]
        for j, a_ in enumerate(big):
            for k in range(j + 1, len(big)):
                if cross(a_, big[k]) > .3 * min((a_[2] - a_[0]) * (a_[3] - a_[1]), (big[k][2] - big[k][0]) * (big[k][3] - big[k][1])) and max(len(S[j]['l']), len(S[k]['l'])) < 5: pair[j].add(k); pair[k].add(j)
        C = {j for j, l in enumerate(L) if any(cross(r, u) > .4 * min((r[2] - r[0]) * (r[3] - r[1]), (u[2] - u[0]) * (u[3] - u[1])) for r in l for u in ghost)} | set(pair)
        if not C: continue
        if q is None:
            q = pymupdf.open(src)
            for p in q:
                if p.rotation: p.remove_rotation()
            hide_text(q)
        A, B = shot(d, g, Z, Z).astype(np.int16), shot(q, q[i], Z, Z).astype(np.int16); h, w = min(A.shape[0], B.shape[0]), min(A.shape[1], B.shape[1]); D = np.abs(A[:h, :w] - B[:h, :w]).sum(2) > 24
        def ink(r):
            c = D[max(0, int(r[1] * Z)):int(r[3] * Z) + 1, max(0, int(r[0] * Z)):int(r[2] * Z) + 1]; return c.mean() if c.size else 0
        gone = set()
        none = {j for j in C if max(ink(r) for r in L[j]) <= .02}; need = sorted(none | set(pair)); got = dict(zip(need, read(A, [rect(S[j]) for j in need])))
        for j in sorted(none):
            if like(S[j]['t'], got[j]) < .5: gone.add(j); R.append((i + 1, '덮임', S[j]['t'][:40]))
        seen = {}
        for j in sorted(pair):
            if j in gone: continue
            for k in sorted(pair[j]):
                if k <= j or k in gone or j in gone: continue
                for v in (j, k):
                    if v not in seen:
                        r = rect(S[v]); o = like(S[v]['t'], got[v]); c = D[max(0, int(r[1] * Z)):int(r[3] * Z) + 1, max(0, int((r[0] - 40) * Z)):int((r[2] + 40) * Z)].any(0); m = np.where(c)[0]; e = [int((r[0] - max(0, r[0] - 40)) * Z), int((r[2] - max(0, r[0] - 40)) * Z)]
                        near = sum(min((abs(m - z).min() if len(m) else 99), 30) for z in e); gap = sum(ink((z - .6, r[1], z + .6, r[3])) > .05 for z in (r[0] - 1.6, r[2] + 1.6)); seen[v] = (o, -near - 8 * gap)
                a_, b_ = seen[j], seen[k]
                fj, fk = flat(S[j]['t']), flat(S[k]['t']); area = lambda t: (t[2] - t[0]) * (t[3] - t[1])
                one_of = fj in fk or fk in fj or any(cross(u, v) > .5 * min(area(u), area(v)) for u in L[j] for v in L[k]) # 거의 같은 자리의 두 글은 하나만 보인다
                if a_[0] >= .75 and b_[0] >= .75 and not one_of: continue
                if abs(a_[0] - b_[0]) < .12: lose = j if a_[1] < b_[1] else k
                else: lose = j if a_[0] < b_[0] else k
                if seen[lose][0] > .75 and not one_of and abs(a_[0] - b_[0]) >= .12: continue
                gone.add(lose); R.append((i + 1, '겹침', S[lose]['t'][:40], round(seen[lose][0], 2), '남김', S[k if lose == j else j]['t'][:40], round(seen[k if lose == j else j][0], 2)))
        for j in gone: S[j]['h'] = 1
    json.dump(P, open(xf, 'w'), ensure_ascii=False); return n, R
if __name__ == '__main__':
    src, xd = sys.argv[1:3]; pick = set(sys.argv[3:]); F = json.load(open(xd.rstrip('/') + '.files.json')); J = [(n, f'{src}/{f}', f'{xd}/{n}.json') for n, f in F.items() if (not pick or n in pick) and os.path.exists(f'{xd}/{n}.json')]
    with ProcessPoolExecutor() as ex:
        for n, R in ex.map(one, J, chunksize=4):
            if R: print(n, len(R), *R, sep='\n  ' if len(R) < 60 else ' ', flush=True)
