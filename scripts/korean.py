"""시트의 외국어 글자를 배경색으로 지우고 그 자리에 한글(프리텐다드)을 다시 쓴 자료를 만든다.

원본 이미지는 그대로 두고 쪽마다 [지울 칸, 새 글자]만 ko.json에 적는다. 바탕이 한 색이 아닌 곳은 글자를 뺀 PDF 화면을 잘라 p<쪽>.webp로 둔다.
사용법: python3 scripts/korean.py <PDF 폴더> <문단 폴더> <번역.json> <시트 폴더> [문서 이름 …]
"""
import hashlib, json, os, re, sys
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np, pymupdf
sys.path.insert(0, os.path.dirname(__file__))
from extract import hide_text, BUL
from segs import key, norm, load
from raster import shot
from chapters import fill, heads, places
cv2.setNumThreads(1); pymupdf.TOOLS.mupdf_display_errors(False)
FONT = os.environ.get('PRETENDARD', os.path.join(os.path.dirname(__file__), '../sources/font'))
ADV = {}
def widths():
    from fontTools.ttLib import TTFont
    for b, n in ((0, 'Medium'), (1, 'Bold')):
        f = TTFont(f'{FONT}/Pretendard-{n}.otf'); c, h, u = f.getBestCmap(), f['hmtx'], f['head'].unitsPerEm
        ADV[b] = {k: h[v][0] / u for k, v in c.items()}
LS = .01 # 자간(글자 크기 1 기준). 화면의 letter-spacing과 같은 값이어야 한다
def tw(t, b): A = ADV[b]; return sum(A.get(ord(c), .9) + LS for c in t)

UNIT = re.compile(r'(\d) (?=(?:V|kV|Ah?|k?Wh?|mm|cm|m|km|kg|g|L|l|bar|MPa|psi|°C|°|%|Nm|cc|°F)(?![A-Za-z]))')
DEP = re.compile(r'^(수|것|때|뒤|후|전|중|등|곳|데|채|만|번|개|쪽|경우|있|없|않|말|한다|된다|위해|대해|따라)') # 앞말에 붙여 읽는 말
JOSA = re.compile(r'(을|를|은|는|이|가|에|에서|에게|로|으로|와|과|도|의|면|고|며|거나|해|하여|한|된|할|될|던|서|지|게|때|후|뒤|및|또는)$')
LEADW = {'안', '못', '각', '두', '세', '한', '이', '그', '첫', '매', '총', '약', '최대', '최소', '및', '또는', '절대', '모든'}
SOFT = re.compile('(?<=울트라)(?=커패시터)|(?<=프리)(?=텐셔너)|(?<=리튬)(?=인산철)|(?<=고강도)(?=강판)') # 칸이 아주 좁을 때만 나누는 긴 낱말
MARK = r'(?:\d{1,2}[.)]|[–•►➜]|[①-⑳]|\([a-zA-Z0-9]\)|[a-z]\))' # 목록의 번호와 글머리표
def items(ko, n, L):
    """한 문단에 이어 쓴 목록을 항목별 (번호, 글)로 나눈다. 원문도 여러 줄일 때만 나눈다."""
    N = [m[1] for l in L if (m := re.match(r'(\d{1,2})\s+\S', l[4].strip()))] # 점 없이 번호만 앞에 적은 목록: "1 배터리 2 퓨즈"
    if len(N) > 1 and re.match(r'\d{1,2}\s', L[0][4].strip()) and [int(v) for v in N] == list(range(int(N[0]), int(N[0]) + len(N))):
        at = []; k = 0
        for v in N:
            m = re.compile(r'(?:^|(?<= ))' + v + r' (?=\S)').search(ko, k)
            if not m: break
            at.append(m.start()); k = m.end()
        if len(at) == len(N) and at[0] == 0: return [(v, ko[a:b].strip()[len(v):].strip()) for v, a, b in zip(N, at, at[1:] + [len(ko)])]
    p = [x for x in re.split(r'(?:^|(?<= ))(?=' + MARK + r' \S)', ko) if x.strip()]; d = [int(m[1]) for x in p if (m := re.match(r'(\d+)[.)]', x))]
    if len(p) < 2 or n < len(p) or d != list(range(d[0], d[0] + len(d)) if d else []): return None
    return [((m := re.match('(' + MARK + r') (.*)', x.strip(), re.S)) and m[1] or '', m[2] if m else x.strip()) for x in p]
def contents(ko, L):
    """차례: '제목 … 쪽 / 제목 … 쪽'을 항목이 시작하는 줄에 하나씩 놓는다. 제목 속의 ' / '와 두 줄에 걸친 항목 때문에 줄 수가 달라도 맞춘다."""
    p, a = [], 0
    for m in re.finditer(r'… ?\d+( / )', ko): p.append(ko[a:m.start(1)].strip()); a = m.end()
    p.append(ko[a:].strip()); G = [[]]
    for l in L:
        G[-1].append(l)
        if re.search(r'\d\s*$', l[4]): G.append([])
    G = [g for g in G if g]
    if len(p) < 2 or len(p) != len(G): return None
    o = []
    for x, g in zip(p, G):
        w = x.split(); n = min(len(g), len(w)); c = len(x) / len(g)
        if len(w) < len(g): return None
        k = [[] for _ in g]; s = 0
        for i, q in enumerate(w): k[min(len(g) - 1, max(s, 0))].append(q); s = s + 1 if s < len(g) - 1 and (len(' '.join(k[s])) >= c or len(w) - i - 1 <= len(g) - 1 - s) else s
        o += [('', ' '.join(q)) for q in k]
    return o if all(t for _, t in o) else None

def rows(ko, L):
    """줄마다 다른 항목을 적은 문단은 번역에 ' / '로 나누어 두었다. 원문의 줄 수와 같으면 한 줄씩 제자리에 놓는다. ⏎는 줄 나눔을 못박을 때 쓴다."""
    if '⏎' in ko: p = ko.split('⏎'); return [('', x.strip()) for x in p] if len(p) == len(L) else None # 줄 나눔을 직접 적은 번역
    if (c := contents(ko, L)): return c
    p = ko.split(' / '); return [('', x.strip()) for x in p] if len(p) == len(L) > 1 and not any(re.search(r'\s/\s|/$', l[4].strip()) for l in L) else None
ABB = re.compile(r'^\W*(?:\d+[.)]?|[^\W\d][.)]|e\.g\.?|i\.e\.|z\.|B\.|approx\.|ca\.|no\.|nr\.|min\.|max\.|incl\.|bzw\.|ggf\.|etc\.|vs\.|Fig\.|예:)[:;.]?$', re.I)
def ends(t): return [i for i, w in enumerate(t) if re.search(r'[.!?:;][)”"’]?$', w) and not ABB.match(w)]
def cuts(ko, L, z, b, room):
    """원문이 문장을 끝내고 줄을 바꿨으면 번역도 그 문장 뒤에서 줄을 바꾼다. 자리가 모자라면 이어 쓴다."""
    S = [l[4].split() for l in L]; k = ko.split(); E = ends([w for l in S for w in l]); K = ends(k); at = []; c = 0
    if len(E) != len(K): return None
    for l, m in zip(S, S[1:]):
        c += len(l)
        if c - 1 in E and m and re.match(r'[^\W\d_]', m[0]) and m[0][0].isupper(): at.append(K[E.index(c - 1)] + 1)
    P = [' '.join(k[i:j]) for i, j in zip([0] + at, at + [len(k)])]
    if len(P) < 2 or not all(P): return None
    W = (max(l[1] for l in L) - min(l[0] for l in L)) / z; n = [count(atoms(t, b, W), W, tw(' ', b)) for t in P]
    return [('', t) for t in P] if None not in n and sum(n) * 1.3 <= len(L) * 1.2 + room / z + .1 else None

def atoms(t, b, W):
    """줄을 바꿀 수 있는 가장 작은 조각들. (글자, 앞에 빈칸이 있는가, 폭)"""
    out = []
    for w in re.sub(r'(^| )(' + MARK + ') (?=\\S)', '\\1\\2\u00a0', UNIT.sub('\\1\u00a0', t)).split(' '): # 숫자와 단위는 떼어 놓지 않는다
        w = w.replace('\u00a0', ' '); n = tw(w, b)
        if n > W * .6 and (p := [x for x in re.split(r'(?<=[/\-·,)])(?!\d)|(?=\()', w) if x]) and len(p) > 1: out += [(x, k == 0, tw(x, b)) for k, x in enumerate(p)]
        elif n > W and len(p := SOFT.split(w)) > 1: out += [(x, k == 0, tw(x, b)) for k, x in enumerate(p)]
        elif w: out.append((w, True, n))
    return out
def count(A, W, sp, pad=0):
    """앞에서부터 채울 때의 줄 수. 한 조각이 줄보다 길면 None"""
    n, cur = 1, pad
    for k, (_, g, w) in enumerate(A):
        if w > W or not k and pad + w > W: return None
        q = cur + (sp if g and k else 0) + w
        if q <= W + 1e-6: cur = q
        else: n += 1; cur = w
    return n
def pen(a, g, b, deep):
    """a와 b 사이에서 줄을 바꿀 때의 벌점. 뜻이 이어지는 자리는 크고, 문장이나 구절이 끝나는 자리는 작다."""
    p = 0 if JOSA.search(a) else .06
    if not g: p += .12
    if re.search(r'[.!?]$', a): p -= .25
    elif re.search(r'[,;:)/]$', a): p -= .08
    if DEP.match(b): p += .3
    if a in LEADW: p += .25
    return p + (.12 if deep else 0)
def breaks(t, b, W, pad=0):
    """줄 수를 늘리지 않으면서 줄 길이가 고르고 뜻이 끊기지 않게 나눈다."""
    A = atoms(t, b, W); sp = tw(' ', b); N = len(A); need = count(A, W, sp, pad)
    if need is None: return None
    if need == 1: return [t]
    deep = []; d = 0
    for x, *_ in A: d += x.count('(') - x.count(')'); deep.append(d > 0)
    best = [(0, 0., 0)] * (N + 1)
    for i in range(N - 1, -1, -1):
        w = 0. if i else pad; o = None
        for j in range(i, N):
            w += A[j][2] + (sp if j > i and A[j][1] else 0)
            if w > W + 1e-6: break
            r = (W - w) / W; last = j == N - 1
            c = (r * r * (.6 if need < 4 and len(t) < 26 else .12) + (.12 if w < .25 * W and i else 0)) if last else r * r + pen(A[j][0], A[j + 1][1], A[j + 1][0], deep[j]) + best[j + 1][1]
            q = (1 + (0 if last else best[j + 1][0]), c, j + 1)
            if o is None or q < o: o = q
        best[i] = o
    out = []; i = 0
    while i < N: j = best[i][2]; out.append(''.join((' ' if A[k][1] and k > i else '') + A[k][0] for k in range(i, j))); i = j
    return out

GONE = '␡' # 지우기만 하고 다시 쓰지 않는 조각
Z = 2.0 # 자리를 재는 화면의 배율(px/pt)
def mode(r, d):
    """점들에서 가장 흔한 색(d 단위로 묶어 센다)."""
    k = r.astype(np.int32) // d; k = k[:, 0] * 65536 + k[:, 1] * 256 + k[:, 2]; q, n = np.unique(k, return_counts=True); return np.median(r[k == q[n.argmax()]], axis=0)
def inside(v, lo, hi): return max(lo, min(hi, int(v)))

class Room:
    """글자를 뺀 화면에서 새 글자가 쓸 수 있는 빈자리를 찾는다."""
    def __init__(s, img, tol=40): s.tol = tol; s.a = img.astype(np.int16); s.H, s.W = img.shape[:2]; s.own = np.zeros((s.H, s.W), np.uint8)
    def bg(s, x0, y0, x1, y1):
        r = s.a[inside(y0 * Z, 0, s.H - 1):inside(y1 * Z, 1, s.H), inside(x0 * Z, 0, s.W - 1):inside(x1 * Z, 1, s.W)].reshape(-1, 3)
        if not len(r): return np.array([255, 255, 255])
        return mode(r, 6)
    def clear(s, x0, y0, x1, y1, bg, me):
        X0, Y0, X1, Y1 = int(x0 * Z), int(y0 * Z), int(np.ceil(x1 * Z)), int(np.ceil(y1 * Z))
        if X0 < 0 or Y0 < 0 or X1 > s.W or Y1 > s.H or X1 <= X0 or Y1 <= Y0: return False
        o = s.own[Y0:Y1, X0:X1]
        if ((o != 0) & (o != me)).any(): return False
        return not (np.abs(s.a[Y0:Y1, X0:X1] - bg).sum(2) > s.tol).any()
    def grow(s, box, side, lim, bg, me):
        x0, y0, x1, y1 = box; step = .5; g = 0
        while g < lim:
            n = g + step
            ok = s.clear(x1 + g, y0, x1 + n, y1, bg, me) if side == 'r' else s.clear(x0 - n, y0, x0 - g, y1, bg, me) if side == 'l' else s.clear(x0, y0 - n, x1, y0 - g, bg, me) if side == 'u' else s.clear(x0, y1 + g, x1, y1 + n, bg, me)
            if not ok: break
            g = n
        return g

def geom(ko, s, room, me):
    """새 글자가 놓일 칸과 둘레의 빈자리를 잰다."""
    L, z, b = s['l'], s['z'], s['b']; n = len(L); a = [l[0] for l in L]; e = [l[1] for l in L]
    k = next((i for i in range(n) if abs(a[i] - a[0]) > .4 * z), n) # 앞의 몇 줄이 왼쪽 그림을 비켜 들어가 있는 글: 모든 줄을 그림 오른쪽에 맞춘다
    if not s.get('o') and 1 < k < n and s['d'][0] == 1 and a[0] - a[k] > 2 * z and max(a[k:]) - min(a[k:]) < .8 * z and max(e) - a[0] > .5 * (max(e) - a[k]) and not room.clear(a[k], L[0][2] - .7 * z, a[0] - .25 * z, L[k - 1][2], room.bg(a[0], L[0][2] - .8 * z, max(e), L[-1][2]), me):
        L = [[a[0]] + list(l[1:]) for l in L]; a = [a[0]] * n
    x0, x1 = min(a), max(e); lead = (L[-1][2] - L[0][2]) / (n - 1) if n > 1 else z * 1.25
    y0, y1 = L[0][2] - .8 * z, L[-1][2] + .24 * z; m = BUL.match(norm(s['t'])); mk = BUL.match(ko)
    bg = room.bg(x0, y0, x1, y1); ul = False
    if n == 1 and s['d'][0] == 1:
        r = np.abs(room.a[int((y1 - .2 * z) * Z):int((y1 + .2 * z) * Z), int(x0 * Z):int(x1 * Z)] - bg).sum(2) > 60
        ul = bool(r.size and 0 < (r.mean(1) > .85).sum() <= max(3, .16 * z * Z) and room.clear(x0, y1 - .84 * z, x1, y1 - .26 * z, bg, me))
    box = (x0, y0, x1, y1 - .24 * z if ul else y1); lim = max(8 * z, .7 * (x1 - x0))
    gr = max(0, room.grow(box, 'r', lim, bg, me) - .35 * z); gl = max(0, room.grow(box, 'l', lim, bg, me) - .35 * z)
    down = max(0, room.grow(box, 'd', 1.6 * lead if n > 1 else 1.4 * z, bg, me) - .2 * z); up = max(0, room.grow(box, 'u', 1.4 * z, bg, me) - .2 * z)
    if ul: up = down = 0 # 두 줄로 나누면 밑줄이 글자를 가로지른다
    if n > 1:
        d = {'l': np.std(a if not m else a[1:]), 'm': np.std([(p + q) / 2 for p, q in zip(a, e)]), 'r': np.std(e)}; al = 'l' if d['l'] < .25 * z or d['l'] <= min(d['m'], d['r']) + .15 * z else min(d, key=d.get)
    else: al = 'm' if not s.get('o') and not m and gl > .4 * z and abs(gl - gr) < max(.3 * z, .12 * (gl + gr)) and max(gl, gr) < lim - z else 'l'
    al = s.get('al', al)
    if n > 1 and '…' in ko and not s.get('o') and rows(ko, L): al = 'l' # 차례는 쪽 번호 쪽으로 붙이지 않는다
    ind = max(0, min(a[1:]) - a[0]) if m and n > 1 and al == 'l' else 0
    rw = rows(ko, L) if not s.get('o') else None; cut = [('', t.strip()) for t in ko.split('⏎')] if '⏎' in ko and not rw else None; ko = ko.replace('⏎', ' '); mk = BUL.match(ko); head, body = (mk.group(1), ko[mk.end():]) if mk and al == 'l' else ('', ko); it = rw or cut or (items(ko, n, L) or (cuts(ko, L, z, b, down) if n > 1 and not mk else None) if al == 'l' and not s.get('o') else None)
    in0 = L[0][0] - min(a[1:]) if n > 1 and al == 'l' and not s.get('o') and not head and not rw else 0 # 첫 줄 앞에 그림이나 '경고' 같은 표시가 끼어 있으면 그 뒤에서 시작한다
    in0 = in0 if in0 > .9 * z and not room.clear(x0, L[0][2] - .7 * z, L[0][0] - .25 * z, L[0][2], bg, me) else 0
    if it: head = max((h for h, _ in it), key=lambda h: tw(h, b))
    return dict(bg=tuple(bg), me=me, ul=ul, s=s, L=L, z=z, b=b, n=n, x0=x0, x1=x1, y0=y0, y1=y1, lead=lead, gl=gl, gr=gr, down=down, up=up, al=al, ind=ind, head=head, it=it or [(head, body)], rows=bool(rw), m=bool(m), mid=False, yc=(L[0][2] + L[-1][2]) / 2, o=s.get('o'), hd=bool(s.get('o') and mk and n == 1 and len(ko) < 40 and (max(bg) - min(bg) > 40 or min(bg) < 215)), cell=False, in0=in0)

def room_for(g, f):
    """글자 크기 f로 쓸 때의 폭과 줄 간격. 들어가지 않으면 None"""
    z, b = g['z'], g['b']; w0 = g['x1'] - g['x0']; ext = {'l': g['gr'], 'r': g['gl'], 'm': 2 * min(g['gl'], g['gr'])}[g['al']]
    o = (g['ind'] if g['ind'] > max(.5 * z, (tw(g['head'], b) + .2) * f) else (tw(g['head'], b) + .3) * f) if g['head'] else 0; have = g['y1'] - g['y0']; sp = tw(' ', b)
    spare = 2 * min(g['up'], g['down']) if g['mid'] else g['down']
    for wd in (w0, w0 + ext * .5, w0 + ext):
        W = (wd - o) / f
        if W <= 0: continue
        n = [count(atoms(t, b, w), w, sp, 0 if j or h else g['in0'] / f) for j, (h, t) in enumerate(g['it']) for w in [W if h or not g['head'] else wd / f]]
        if None in n: continue
        n = sum(n)
        need = (n - 1) * 1.3 * f + 1.04 * f
        if need <= have + .05 * z or need <= have + spare and wd >= w0 + ext * .5 - .1: return wd, o
    return None

def align(G):
    """위아래로 나란한 칸끼리 왼쪽·가운데 맞춤을 통일하고, 같은 줄의 칸은 가운데 높이를 맞춘다."""
    P = [g for g in G if g['head'] and g['al'] != 'r']; new = {}
    for i, g in enumerate(P): # 가운데로 모아 쓴 글머리표 목록은 왼쪽 끝을 하나로 맞춰 쓴다
        Q = [q for q in P if q is not g and abs(q['yc'] - g['yc']) < 5 * g['z'] and abs(q['x0'] + q['x1'] - g['x0'] - g['x1']) < .6 * g['z'] and abs(q['x0'] - g['x0']) > .3 * g['z']]
        if Q or g['al'] == 'm' and g['n'] > 1: new[i] = min([q['x0'] for q in Q] + [g['x0']])
    for i, x in new.items(): P[i].update(x0=x, al='l', done=True)
    side = lambda g, q: q is not g and abs(q['yc'] - g['yc']) < 9 * g['z'] and abs(q['x0'] + q['x1'] - g['x0'] - g['x1']) < 6 * g['z']
    for g in G: g['cell'] = bool(g['o'] and not g['m'] and g['x1'] - g['x0'] < 10 * g['z'] and sum(abs(q['yc'] - g['yc']) < 1.5 * g['z'] for q in G) > 3 and sum(side(g, q) for q in G) > 1)
    more = [g for g in G if g['o'] and not g['cell'] and g['x1'] - g['x0'] < 10 * g['z'] and sum(side(g, q) and q['cell'] for q in G) > 1]
    for g in more: g['cell'] = True
    K = [g for g in G if g['cell']]; A = B = 0
    for g in K: # 그림으로 된 기호표: 칸마다 재지 않고 표 전체의 맞춤을 하나로 정한다
        for q in K:
            if q is not g and abs(q['x0'] + q['x1'] - g['x0'] - g['x1']) < 6 * g['z']: a = abs(q['x0'] - g['x0']); b = abs(q['x0'] + q['x1'] - g['x0'] - g['x1']) / 2; A += a < b - 1; B += b < a - 1
    for g in K:
        if not g['m']: g['al'] = 'm' if B > A else 'l'; g['done'] = True
    for g in G:
        if g.get('done'): continue
        z = g['z']; c = (g['x0'] + g['x1']) / 2; A = B = 0
        for q in G:
            if q is g or not .75 < q['z'] / z < 1.33 or not (abs(q['yc'] - g['yc']) < 14 * z): continue
            same = abs(q['x0'] - g['x0']) < .3 * z; mid = abs((q['x0'] + q['x1']) / 2 - c) < .2 * z
            A += same; B += mid and not same
        if g['m'] or g['n'] > 1 and g['al'] == 'l' or not g['o'] and 'al' in g['s']: continue
        if A > B: g['al'] = 'l'
        elif B > 1 and not A and not g['o'] and min(g['gl'], g['gr']) > .3 * z: g['al'] = 'm'
    for g in G:
        z = g['z']; R = [q for q in G if q is not g and abs(q['yc'] - g['yc']) < .4 * z and q['n'] != g['n'] and .75 < q['z'] / z < 1.33]
        g['mid'] = g['cell'] and not g['m'] or not g['m'] and (g['n'] == 1 or bool(R) or g['al'] == 'm') and g['n'] < 5 and not g['in0']
        if g['mid'] and not g['cell'] and g['n'] > 1 and not R and any(q['n'] == 1 and q['al'] == 'm' and abs(q['L'][0][2] - g['L'][0][2]) < .35 * z and abs(q['yc'] - g['yc']) > .4 * z and .9 < q['z'] / z < 1.1 for q in G if q is not g): g['mid'] = False # 첫 줄을 나란히 맞춰 쓴 이름표는 첫 줄에 맞춘다
    for k in ('x0',): # 조금씩 어긋난 왼쪽 끝을 한 줄로 맞춘다
        for g in sorted((g for g in G if g['al'] == 'l'), key=lambda g: g[k]):
            Q = [q for q in G if q['al'] == 'l' and abs(q[k] - g[k]) < .3 * g['z'] and abs(q['yc'] - g['yc']) < 14 * g['z']]
            if len(Q) > 1: v = float(np.median([q[k] for q in Q])); g['nx'] = v
    for g in G:
        if 'nx' in g and abs(g['nx'] - g['x0']) < .3 * g['z']: g['x0'] = min(g['nx'], g['x1'] - .5 * g['z'])
    P = [g for g in G if g['head'] and g['al'] == 'l' and len(g['it']) == 1]; new = {}
    for i, g in enumerate(P): # 같은 목록의 글머리표와 글 사이 간격을 하나로 맞춘다
        Q = [q['ind'] for q in P if abs(q['x0'] - g['x0']) < .5 * g['z'] and abs(q['yc'] - g['yc']) < 14 * g['z'] and len(q['head']) == len(g['head']) and .5 * q['z'] < q['ind'] < 3 * q['z'] and .8 < q['z'] / g['z'] < 1.25]
        if Q: new[i] = float(np.median(Q))
    for i, v in new.items(): P[i]['ind'] = v
    for g in G: # 같은 줄에 있는 한 줄짜리 글자의 높이를 맞춘다
        if g['n'] == 1:
            Q = [q['yc'] for q in G if q['n'] == 1 and abs(q['yc'] - g['yc']) < .25 * g['z'] and .8 < q['z'] / g['z'] < 1.25]; g['yb'] = g['yc'] if g['ul'] else float(np.median(Q)) # 밑줄 위의 글은 옆 칸에 맞추느라 밑줄로 내려가지 않게 한다

def pitch(G):
    """그림에서 읽은 목록은 줄 높이가 조금씩 어긋나므로 고른 간격으로 맞춘다."""
    S = sorted((g for g in G if g['o'] and g['n'] == 1 and not g['cell']), key=lambda g: g['yc']); run = []
    def flush():
        if len(run) > 2:
            y = np.array([g['yc'] for g in run]); i = np.arange(len(run)); k = np.polyfit(i, y, 1); v = np.polyval(k, i)
            if np.abs(v - y).max() < .4 * run[0]['z']:
                for g, u in zip(run, v): g['yc'] = g['yb'] = float(u); g['mid'] = True
    for g in S:
        if run and (abs(g['x0'] - run[-1]['x0']) > .5 * g['z'] or not .9 * g['z'] < g['yc'] - run[-1]['yc'] < 2.4 * g['z']): flush(); run = []
        run.append(g)
    flush()

def even(G):
    """그림에서 읽은 글자는 크기와 굵기가 조금씩 다르게 잡힌다. 장 제목끼리, 한 줄에 나란한 칸끼리 같게 한다."""
    K = [g for g in G if g['o'] and g['cell'] and not g['hd']]
    if len(K) > 4: # 기호표는 칸마다 재어진 크기가 달라도 한 크기, 한 굵기로 쓴다
        z = float(np.median([g['z'] for g in K])); Q = [g for g in K if .6 < g['z'] / z < 1.67]; b = int(sum(g['b'] for g in Q) * 2 > len(Q))
        for g in Q: g['z'], g['b'] = z, b
    for g in G:
        if g['hd']: g['b'] = 1
    for g in G:
        R = [q for q in G if q['o'] and q['n'] == 1 and not q['hd'] and not q['cell'] and abs(q['yc'] - g['yc']) < .5 * g['z'] and .6 < q['z'] / g['z'] < 1.67]
        if len(R) > 2 and g in R and not g.get('ev'):
            z = float(np.median([q['z'] for q in R])); b = int(sum(q['b'] for q in R) * 2 >= len(R))
            for q in R: q['z'], q['b'], q['ev'] = z, b, True

STEP = (1, .93, .86, .79, .72, .66, .6, .54, .48)
def sizes(G, W):
    """같은 쪽에서 비슷한 크기로 쓰인 글자를 한 무리로 보고, 이어진 표·목록 단위로 한 크기를 정한다."""
    low = 7 * W / 595 if W < 700 else 7 * W / 842; C = []
    for g in sorted(G, key=lambda g: (g['cell'], g['hd'], g['b'] and not g['cell'], g['z'])):
        if C and C[-1][0]['cell'] == g['cell'] and C[-1][0]['hd'] == g['hd'] and (g['cell'] or C[-1][0]['b'] == g['b']) and g['z'] <= C[-1][0]['z'] * (1.8 if g['cell'] or g['hd'] else 1.3 if g['o'] else 1.12): C[-1].append(g)
        else: C.append([g])
    for c in C:
        z = float(np.median([g['z'] for g in c])); cap = max(.97 * z, min(low, 1.3 * z)); P = list(range(len(c)))
        def root(i):
            while P[i] != i: P[i] = P[P[i]]; i = P[i]
            return i
        for i, g in enumerate(c):
            g['f'] = next((cap * k for k in STEP if room_for(g, cap * k)), None); g['cap'] = cap
            for j in range(i):
                q = c[j]; gx = max(g['x0'], q['x0']) - min(g['x1'], q['x1']); gy = max(g['y0'], q['y0']) - min(g['y1'], q['y1'])
                if gx < 0 and gy < 2.5 * z or gy < 0 and gx < 10 * z: P[root(i)] = root(j)
        T = {}
        for i, g in enumerate(c): T.setdefault(root(i), []).append(g)
        for t in T.values():
            v = [g['f'] for g in t if g['f']]; lo = cap * .78
            a = [x for x in v if x >= lo]; r = [x for x in v if x < lo]
            for g in t:
                if g['f'] is None: g['f'] = cap * STEP[-1]; g['tight'] = True
                else: g['f'] = min(a) if g['f'] >= lo else max(min(r), g['f'] * .85)

def put(g, W):
    """정해진 크기로 줄을 나누고 자리를 정한다. [크기, 맞춤, [[x, y, 글자]…]]"""
    f, z, b = g['f'], g['z'], g['b']; r = room_for(g, f)
    if r: wd, o = r
    else: wd = g['x1'] - g['x0'] + {'l': g['gr'], 'r': g['gl'], 'm': 2 * min(g['gl'], g['gr'])}[g['al']]; o = (g['ind'] if g['ind'] > max(.5 * z, (tw(g['head'], b) + .2) * f) else (tw(g['head'], b) + .3) * f) if g['head'] else 0
    T = []; H = {}
    for h, t in g['it']:
        w = max(1, (wd - (o if h else 0)) / f)
        if h: H[len(T)] = h
        q = breaks(t, b, w, 0 if T or h else g['in0'] / f) or [t]; T += [(o if h else 0 if T or j else g['in0'], v) for j, v in enumerate(q)]
    n = len(T); one = g['rows'] and n == g['n']; have = g['y1'] - g['y0']; base = g['L'][0][2]
    lh = min(1.4, max(1.3, g['lead'] / f)) * f if g['n'] > 1 else 1.3 * f
    if g['mid']: yc = g.get('yb', g['yc']) - .33 * z; y = yc + .35 * f - (n - 1) * lh / 2
    else: y = base; y = max(g['y0'] + .8 * f, min(y, g['y1'] + g['down'] - .24 * f - (n - 1) * lh))
    x = g['x0'] if g['al'] == 'l' else g['x1'] if g['al'] == 'r' else (g['x0'] + g['x1']) / 2
    own = one and (max(l[0] for l in g['L']) - g['x0'] > z) and g['al'] == 'l' # 줄마다 왼쪽 끝이 다르면 원래 자리를 따른다
    if one or own: return round(f, 1), 'lmr'.index(g['al']), [[round(l[0] if own else x, 1), round(l[2], 1), t] for l, (_, t) in zip(g['L'], T) if t]
    out = [[round(x, 1), round(y + i * lh, 1), h] for i, h in H.items()] + [[round(x + (q if g['al'] == 'l' else 0), 1), round(y + i * lh, 1), t] for i, (q, t) in enumerate(T)]
    return round(f, 1), 'lmr'.index(g['al']), out

def dodge(g, f, out, room):
    """원문은 비켜 간 그림(경고 표시 따위) 위에 새 글자가 놓이면, 줄마다 빈자리를 찾아 다시 나누어 쓴다."""
    z, b, bg, me = g['z'], g['b'], g['bg'], g['me']; free = lambda x0, y, x1, f, h=.78: room.clear(x0, y - h * f, x1, y + .08 * f, bg, me)
    if g['al'] != 'l' or g['rows'] or g['n'] < 2 or any(h for h, _ in g['it']) or all(free(x, y, x + tw(t, b) * f, f) for x, y, t in out): return None
    if sum(free(l[0], l[2], l[1], z, .62) for l in g['L']) < .8 * g['n']: return None
    xi = max(l[0] for l in g['L']); shy = xi - g['x0'] > z # 원문도 그림을 비켜 들여 썼으면 그 자리에서 시작한다
    x1 = g['x1'] + g['gr']; top = g['y0'] + .8 * z; end = g['y1'] + g['down'] - .2 * z; sp = tw(' ', b)
    for k in (1, .93, .86, .79, .72):
        u = f * k; y = top - .8 * z + .8 * u; T = []; A = [[*a, not n and j] for j, (_, t) in enumerate(g['it']) for n, a in enumerate(atoms(t, b, (x1 - g['x0']) / u))]; i = 0
        while i < len(A) and y <= end + .05 * z:
            x = g['x0']
            if shy and not (free(x, y, x + 6 * u, u) and free(x, y - .25 * z, x + 6 * u, u)): x = xi
            if not free(x, y, x + 3 * u, u): y += .25 * z; continue
            e = x + 3 * u
            while e < x1 and free(e, y, min(x1, e + .5 * z), u): e = min(x1, e + .5 * z)
            j = i; w = 0; q = ''
            while j < len(A) and not (q and A[j][3]) and (w + (sp if q and A[j][1] else 0) + A[j][2]) * u <= e - x: w += (sp if q and A[j][1] else 0) + A[j][2]; q += (' ' if q and A[j][1] else '') + A[j][0]; j += 1
            if q: T.append([round(x, 1), round(y, 1), q]); i = j
            y += 1.3 * u
        if i == len(A): return round(u, 1), T
    return None

def undisc(s, k, B, cx, cy):
    """색 동그라미 안에 번호를 따로 그려 넣은 줄은 번호를 원본 그대로 두고 그 뒤부터 바꿔 쓴다."""
    N = re.compile(r'(\d{1,2}[.)]?|[①-⑳])\s+(?=\S)'); M = [i for i, l in enumerate(s['l']) if N.match(l[4].strip())]; n = len(s['l'])
    if s.get('o') or s['d'][0] != 1 or not M or M[0] or len(M) not in (1, n): return s, k
    R = r'(?:^|(?<=\s))(\d{1,2}[.)]?|[①-⑳])\s+(?=\S)' if len(M) > 1 else r'^(\d{1,2}[.)]?|[①-⑳])\s+(?=\S)'; p = re.split(R, k); at, p = p[1::2], [x.strip() for x in p[2::2]]
    if len(p) != len(M): return s, k
    same = (s, '⏎'.join(a + ' ' + b for a, b in zip(at, p))) if n > 1 and len(M) == n else (s, k); L = [list(l) for l in s['l']]
    for i in M:
        a, e, v, z, t = s['l'][i]; x0, x1, y0, y1 = int((a - .75 * z) * cx), int((a + 1.6 * z) * cx), int((v - 1.3 * z) * cy), int((v + .6 * z) * cy); r = B[max(0, y0):y1, max(0, x0):x1]
        if r.size < 30: return same
        m = (np.abs(r - mode(r.reshape(-1, 3), 10)).sum(2) > 70).astype(np.uint8); _, _, S, _ = cv2.connectedComponentsWithStats(m)
        o = (a + .3 * z) * cx - max(0, x0); D = [q for q in S[1:] if .85 * z * cx < q[2] < 2 * z * cx and abs(q[2] - q[3] * cx / cy) < .3 * q[2] and q[0] <= o <= q[0] + q[2] < r.shape[1]] # 번호를 둘러싼 동그라미만. 오른쪽 끝까지 이어지는 것은 제목 막대나 그 테두리다
        if len(D) != 1: return same
        L[i][0] = max(0, x0) / cx + (D[0][0] + D[0][2]) / cx + .3 * z; L[i][4] = N.sub('', t.strip(), count=1)
    if any(l[1] - l[0] < z for l in L): return same
    k = '⏎'.join(p); return dict(s, l=L, t=' '.join(l[4] for l in L), k=k), k

def murky(room, c, f, b, al, out):
    """글자색과 밝기가 비슷한 그림이 글자 밑에 있으면 둘레에 두를 색을 돌려준다. 바탕이 한 가지 색이면 원문도 그 색 위에 그대로 읽히던 글이므로 두르지 않는다."""
    lum = np.array([.3, .59, .11]); L = float(np.array([int(c[n:n + 2], 16) for n in (0, 2, 4)]) @ lum); R = []
    for x, y, t in out:
        w = tw(t, min(b, 1)) * f; x0 = x - (0, w / 2, w)[al]; R.append(room.a[int(max(0, y - .72 * f) * Z):int((y + .06 * f) * Z), int(max(0, x0) * Z):int((x0 + w) * Z)].reshape(-1, 3))
    R = np.concatenate(R) if R else np.zeros((0, 3))
    if not len(R): return None
    d = np.abs(R @ lum - L); t = mode(R, 10); flat = (np.abs(R - t).sum(1) < 40).mean() > .93
    if flat and int(c, 16) and max(int(c[n:n + 2], 16) for n in (0, 2, 4)) - min(int(c[n:n + 2], 16) for n in (0, 2, 4)) > 100 and abs(float(t @ lum) - L) < 40 and np.abs(t - [int(c[n:n + 2], 16) for n in (0, 2, 4)]).sum() > 60: return 'ffffff' # 파란 바탕의 빨간 글자
    return 'flip' if flat and L < 60 and t @ lum < 60 else None if flat or (d < 85).mean() <= .05 else '000000' if L > 128 else 'ffffff' # 파란 띠에 검게 쓴 제목은 희게 쓴다

def remains(base, s, keep, cx, cy):
    """글자를 지운 자리에 같은 글자가 그림이나 그림자로 겹쳐 남은 획을 찾는다. 결과: (색, 자리들)"""
    z = s['z']; c = np.array([int(s['c'][n:n + 2], 16) for n in (0, 2, 4)]); h, w = base.shape[:2]
    for a, e, v, *_ in s['l']:
        x0, x1, y0, y1 = inside((a - .3 * z) * cx, 0, w), inside((e + .5 * z) * cx, 0, w), inside((v - .92 * z) * cy, 0, h), inside((v + .42 * z) * cy, 0, h); r = base[y0:y1, x0:x1]
        if r.shape[0] < 5 or r.shape[1] < 5: continue
        t = mode(r.reshape(-1, 3), 10); d = np.abs(r - t).sum(2)
        if (d < 40).mean() < .5: continue
        n, Q, S, _ = cv2.connectedComponentsWithStats((d > 45).astype(np.uint8), connectivity=8); K = []
        for i in range(1, n):
            x, y, p, q, k = S[i]
            if y == 0 or y + q == r.shape[0] or x == 0 or x + p == r.shape[1] or q > 1.15 * z * cy or p > (e - a + z) * cx or q < .2 * z * cy and p > .8 * z * cx: continue
            m = np.median(r[Q == i], axis=0)
            if not (np.abs(m - c).sum() < 230 or max(m) - min(m) < 40): continue
            if any(l[0] * cx < x0 + x + p and l[1] * cx > x0 + x and (l[2] - .8 * l[3]) * cy < y0 + y + q and (l[2] + .2 * l[3]) * cy > y0 + y for u in keep for l in u['l']): continue
            K.append((x, y, x + p, y + q))
        T = [q for q in K if q[3] - q[1] > .3 * z * cy]
        if len(T) < 3: K = T = [q for q in K if q[2] - q[0] < 1.2 * z * cx and a * cx < x0 + (q[0] + q[2]) / 2 < e * cx and (v - .8 * z) * cy < y0 + (q[1] + q[3]) / 2 < (v + .25 * z) * cy] # 글자 줄 안에 남은 획 조각
        if not T: continue
        if len(K) != len(T) and max(q[2] for q in T) - min(q[0] for q in T) < 1.3 * z * cx: continue
        yield t, [(max(0, x0 + q[0] - 2), max(0, y0 + q[1] - 2), min(w, x0 + q[2] + 2), min(h, y0 + q[3] + 2)) for q in K]

def rules(base, s, cx, cy):
    """새 글과 어긋날 밑줄을 찾는다: 여러 줄에 그어진 밑줄, 한 줄의 일부에만 그어진 밑줄. 결과: (바탕색, 자리)"""
    z = s['z']; h, w = base.shape[:2]; c = np.array([int(s['c'][n:n + 2], 16) for n in (0, 2, 4)])
    for a, e, v, *_ in s['l']:
        X0, X1, y0, y1 = inside((a - 2 * z) * cx, 0, w), inside((e + 2 * z) * cx, 0, w), inside((v - .1 * z) * cy, 0, h), inside((v + .45 * z) * cy, 0, h); r = base[y0:y1, X0:X1]
        if r.shape[0] < 6 or r.shape[1] < z * cx: continue
        t = mode(r.reshape(-1, 3), 10); n, Q, S, _ = cv2.connectedComponentsWithStats((np.abs(r - t).sum(2) > 60).astype(np.uint8), connectivity=8)
        for i in range(1, n):
            x, y, p, q, k = S[i]; at = (y + q / 2 + y0) / cy - v; m = np.median(r[Q == i], axis=0)
            if p < .8 * z * cx or q > .16 * z * cy + 2 or p < 5 * q or k < .8 * p * q or y == 0 or y + q >= r.shape[0] or not .02 * z < at < .3 * z: continue
            if (X0 + x) / cx < a - .6 * z or (X0 + x + p) / cx > e + z or min(np.abs(m - c).sum(), 400 - np.abs(m - t).sum()) > 200: continue # 글 밖으로 이어지거나 흐린 선이면 표나 그림의 선이다
            if len(s['l']) == 1 and p > .85 * (e - a) * cx: continue # 한 줄에 온전히 그은 밑줄은 둔다
            yield t, (X0 + x, max(0, y0 + y - 1), min(w, X0 + x + p), min(h, y0 + y + q + 1))

def letters(im, x0, y0, x1, y1, t, z):
    """그림 글자의 칸을 실제 글자 덩어리에 맞춘다. 끝의 마침표와 아래로 뻗은 획은 넣고, 표나 색 띠의 테두리 선은 뺀다."""
    h, w = im.shape[:2]; X0, Y0, X1, Y1 = max(0, int(x0 - .25 * z)), max(0, int(y0 - .3 * z)), min(w, int(x1 + .5 * z)), min(h, int(y1 + .3 * z)); W, H = X1 - X0, Y1 - Y0
    n, Q, S, C = cv2.connectedComponentsWithStats((np.abs(im[Y0:Y1, X0:X1] - t).sum(2) > 75).astype(np.uint8), connectivity=8); B, top, bot, lef, rig = [], 0, H, 0, W; mid = (y0 + y1) / 2 - Y0
    for i in range(1, n):
        x, y, a, b, k = S[i]; cx, cy = C[i][0] + X0, C[i][1] + Y0
        if x <= 1 and x + a >= W - 1 and k < .5 * a * b or a > .8 * W and b < .2 * z: # 가로로 지나는 선
            for u in np.where((Q == i).sum(1) > .7 * W)[0]: # 선이 지나는 줄
                if u < mid: top = max(top, int(u) + 1)
                else: bot = min(bot, int(u))
            continue
        if a < .25 * z and (y <= 1 and y + b >= H - 1 or b > 1.35 * z): # 세로로 지나는 선
            if x + a / 2 < W / 2: lef = max(lef, x + a)
            else: rig = min(rig, x)
            continue
        if x == 0 or y == 0 or x + a == W or y + b == H:
            if not (x0 <= cx <= x1 and y0 <= cy <= y1): continue
        if x0 <= cx <= x1 and y0 <= cy <= y1 or k < (.3 * z) ** 2 and cy > (y0 + y1) / 2 and cx <= x1 + .4 * z or X0 + x < x1 + .12 * z < X0 + x + a and a < 1.1 * z and .25 * z < b < 1.2 * z and y0 <= cy <= y1: B.append((x, y, x + a, y + b))
    if not B: return x0, y0, x1, y1
    a, b, c, d = min(q[0] for q in B) - 3, min(q[1] for q in B) - 3, max(q[2] for q in B) + 3, max(q[3] for q in B) + 3; b, d = max(b, top), min(d, bot); a, c = max(a, lef), min(c, rig)
    return (max(0, X0 + a), max(0, Y0 + b), min(w, X0 + c), min(h, Y0 + d)) if c - a > 2 and d - b > 2 else (x0, y0, x1, y1)

def crumbs(im, x0, y0, x1, y1, t, z):
    h, w = im.shape[:2]; X0, Y0, X1, Y1 = max(0, int(x0 - .3 * z)), max(0, int(y0 - .4 * z)), min(w, int(x1 + .6 * z)), min(h, int(y1 + .4 * z)); W, H = X1 - X0, Y1 - Y0
    n, _, S, _ = cv2.connectedComponentsWithStats((np.abs(im[Y0:Y1, X0:X1] - t).sum(2) > 36).astype(np.uint8), connectivity=8); L = [tuple(int(v) for v in S[i][:4]) for i in range(1, n)]
    B = [(x, y, x + a, y + b) for x, y, a, b in L if b < .4 * z and a < 1.2 * z and x > 0 and y > 0 and x + a < W and y + b < H]
    if not B: return []
    u = (min(q[0] for q in B) - 1, min(q[1] for q in B) - 1, max(q[2] for q in B) + 1, max(q[3] for q in B) + 1)
    if len(B) > 3 and sum(x < u[2] and x + a > u[0] and y < u[3] and y + b > u[1] for x, y, a, b in L) == len(B): B = [(u[0] + 1, u[1] + 1, u[2] - 1, u[3] - 1)]
    return [(max(0, X0 + a - 1), max(0, Y0 + b - 1), min(w, X0 + c + 1), min(h, Y0 + d + 1)) for a, b, c, d in B]

def loose(s, todo):
    """양쪽 맞춤 때문에 문단에서 떨어져 나온 낱말인가. 번역은 문단에 이미 들어 있으므로 지우기만 한다."""
    if s.get('o') or s['d'][0] != 1 or len(s['l']) > 1 or not re.fullmatch(r"[a-zäöüß' ]{1,24}[.,:;]?", s['t'].strip()): return False
    a, e, v, z = s['l'][0][:4]
    for t, k in todo:
        L = t['l']
        if t is not s and k != GONE and not t.get('o') and len(L) > 1 and t['d'][0] == 1 and .85 < t['z'] / z < 1.18 and L[0][2] - .3 * z < v < L[-1][2] + 1.4 * z and min(l[0] for l in L) - z < a and e < max(l[1] for l in L) + 1.2 * z and (len(s['t'].strip()) < 3 or not any(abs(l[2] - v) < .5 * z and min(e, l[1]) - max(a, l[0]) > .3 * z for l in L)): return True
    return False
def ink_color(s, A, B, im, base, cx, cy):
    """흐리게 그린 글자(그 차에 없는 항목)는 새 글자도 화면에 보이는 만큼 흐리게 쓴다."""
    P = []; Q = []; o = np.array([int(s['c'][n:n + 2], 16) for n in (0, 2, 4)])
    for a, e, v, z, *_ in s['l']: # 바탕과 비슷한 색의 글자 위에 진한 글자를 겹쳐 쓴 문서: 저장된 화면에 보이는 색을 따른다
        at = np.s_[int(max(0, v - .75 * z) * cy):int((v + .05 * z) * cy), int(max(0, a) * cx):int(e * cx)]; u = im[at].reshape(-1, 3)
        if len(u) < 60: continue
        t = mode(base[at].reshape(-1, 3), 10); g = np.abs(u - t).sum(1)
        if np.abs(o - t).sum() < 160 and (g > 330).mean() > .08: return '%02x%02x%02x' % tuple(int(v) for v in np.median(u[g >= np.quantile(g, .95)], axis=0))
    if s.get('o') or s['z'] * cy < 13: return s['c']
    for a, e, v, z, *_ in s['l']:
        y0, y1, x0, x1 = int(max(0, v - .8 * z) * cy), int((v + .2 * z) * cy), int(max(0, a) * cx), int(e * cx); u, w = A[y0:y1, x0:x1].reshape(-1, 3), B[y0:y1, x0:x1].reshape(-1, 3); k = np.abs(u - w).sum(1) > 24; P.append(u[k]); Q.append(w[k])
    P, Q = np.concatenate(P), np.concatenate(Q)
    if len(P) < 60: return s['c']
    g = np.abs(P - Q).sum(1); m = g >= np.quantile(g, .9); c, b = np.median(P[m], axis=0), np.median(Q[m], axis=0)
    return '%02x%02x%02x' % tuple(int(v) for v in c) if np.abs(c - o).sum() > 150 and np.abs(c - b).sum() < .75 * np.abs(o - b).sum() else s['c']

def halo(doc, x, sm):
    """글자 모양의 번짐인가: 비치는 그림인데 보이는 곳이 모두 한 색이다."""
    try:
        k = pymupdf.Pixmap(doc, x); k = pymupdf.Pixmap(pymupdf.csRGB, k) if k.n - k.alpha != 3 else k; m = pymupdf.Pixmap(doc, sm)
        a = np.frombuffer(k.samples, np.uint8).reshape(k.h, k.w, k.n)[:, :, :3].astype(float); q = np.frombuffer(m.samples, np.uint8).reshape(m.h, m.w)
        if q.shape != a.shape[:2]: q = cv2.resize(q, (a.shape[1], a.shape[0]))
        q = q > 25; return bool(q.any() and q.mean() < .85 and a[q].std(0).max() < 14)
    except Exception: return False
def shades(doc, P):
    """글자를 받치던 번짐(글자 줄마다 따로 붙은 비치는 그림)을 찾아 지운다. 결과: {쪽: [번짐 자리]}"""
    out = {}
    for _ in range(4): # 같은 그림이 이름만 달리 여러 번 든 문서가 있어 더 나오지 않을 때까지 뺀다
        gone = set()
        for i, x in enumerate(P):
            L = [(l, min(int(s['c'][n:n + 2], 16) for n in (0, 2, 4)) > 200) for s in x['s'] if s['d'][0] == 1 and not s.get('o') and not s.get('h') and re.search('[가-힣]', lookup(s) or '') for l in s['l']]
            if not L or i >= len(doc): continue
            soft = {v[0]: v[1] for v in doc[i].get_images(full=True) if v[1]}
            for m in doc[i].get_image_info(xrefs=True) if soft else ():
                x0, y0, x1, y1 = m['bbox']
                if m['width'] < 6 or m['xref'] not in soft: continue
                W = {w for (a, e, v, z, *_), w in L if a - 1.4 * z < x0 and x1 < e + 1.4 * z and y0 < v - .6 * z and v < y1 and y1 - y0 < 3.6 * z and (w or x0 < a + .5 * z and e - .5 * z < x1)}
                if not W: continue
                if m['xref'] not in gone:
                    try: k = pymupdf.Pixmap(doc, m['xref']); k = pymupdf.Pixmap(pymupdf.csRGB, k) if k.n - k.alpha != 3 else k
                    except Exception: continue
                    if not (True in W and np.frombuffer(k.samples, np.uint8).mean() <= 90) and not (False in W and halo(doc, m['xref'], soft[m['xref']])): continue
                    gone.add(m['xref'])
                out.setdefault(i, []).append((x0, y0, x1, y1))
        for i in out:
            for x in gone & {v[0] for v in doc[i].get_images()}: doc[i].delete_image(x)
        if not gone: break
    return out
def page(p, q, S, ko, im, sheet, i, stat, sh=(), lit=None):
    """p: 원본 쪽, q: 글자를 뺀 쪽, im: 저장된 시트 이미지(BGR). 결과: [너비, 높이, 지울 칸, 새 글자, 조각 그림]"""
    W, H = p.rect.width, p.rect.height; ih, iw = im.shape[:2]; cx, cy = iw / W, ih / H
    S = [s for s in S if not s.get('h')] # h: 다른 그림에 덮여 보이지 않는 글자(hidden.py)
    todo = [(s, k) for s in S if (k := ko(s)) and (k == GONE or norm(k) != norm(s['t']) and re.search('[가-힣]', k))]; stat['all'] += len(S); stat['ko'] += len(todo)
    if not todo: return None
    todo = [(s, GONE if loose(s, todo) else k) for s, k in todo]; todo += [(s, GONE) for s in S if not any(s is t for t, _ in todo) and loose(s, todo)]
    keep = [s for s in S if not any(s is t for t, _ in todo)]
    A, B = shot(p.parent, p, cx, cy), shot(q.parent, q, cx, cy); h, w = min(ih, B.shape[0]), min(iw, B.shape[1]); A, B, im = A[:h, :w].astype(np.int16), B[:h, :w].astype(np.int16), im[:h, :w, ::-1].astype(np.int16)
    todo = [undisc(s, k, B, cx, cy) if k != GONE else (s, k) for s, k in todo]; tint, rim = {}, {}; spots, boxes, patch, base, B0 = [], [], np.zeros((h, w), np.uint8), im.copy(), B.copy(); own = []
    for s, ko_ in todo:
        if s.get('o') == 3: continue # 지울 칸을 따로 잰(o가 2) 글: 쓰기만 한다
        dx, dy = s['d']
        for a, e, v, z, *_ in s['l']:
            if ko_ == GONE and s.get('o') == 2: # 사람이 직접 잰 지울 칸
                x0, y0, x1, y1 = inside(a * cx, 0, w), inside((v - .72 * z) * cy, 0, h), inside(e * cx, 0, w), inside((v + .28 * z) * cy, 0, h); t = mode(im[y0:y1, x0:x1].reshape(-1, 3), 10); boxes.append([x0, y0, x1, y1, t]); base[y0:y1, x0:x1] = t; own.append((x0, y0, x1, y1)); continue
            pts = np.array([[u * dx - t * dy, u * dy + t * dx] for u in (a - .06 * z, e + .06 * z) for t in (v - .98 * z, v + .3 * z)])
            X0, Y0 = pts.min(0); X1, Y1 = pts.max(0); x0, y0, x1, y1 = inside(X0 * cx, 0, w), inside(Y0 * cy, 0, h), inside(np.ceil(X1 * cx), 0, w), inside(np.ceil(Y1 * cy), 0, h)
            if x1 - x0 < 2 or y1 - y0 < 2: continue
            a_, b_ = A[y0:y1, x0:x1], B0[y0:y1, x0:x1]; ink = np.abs(a_ - b_).sum(2) > 24
            if not s.get('o') and dy == 0 and ink.any(): # 글자를 빼면서 남은 글자가 밀려 원본에 없던 획이 생긴 줄: 바탕색으로 채운다
                r = im[y0:y1, x0:x1]; t = mode(r.reshape(-1, 3), 10); new = (np.minimum(np.abs(a_ - t).sum(2) + 15, np.abs(r - t).sum(2)) < 40) & (np.abs(b_ - t).sum(2) > 75)
                if new.sum() > max(12, .008 * new.size) and (np.abs(r - t).sum(2) < 40).mean() > .5:
                    stat['moved'] += 1; k = np.abs(r - t).sum(2) > 36; r_, c_ = np.where(k.any(1))[0], np.where(k.any(0))[0]
                    y1, y0, x1, x0 = min(h, y0 + r_[-1] + 4), max(0, y0 + r_[0] - 3), min(w, x0 + c_[-1] + 4), max(0, x0 + c_[0] - 3); boxes.append([x0, y0, x1, y1, t]); base[y0:y1, x0:x1] = t; continue
            if s.get('o') or not ink.any(): # 그림 글자. 몇 글자만 진짜 글자인 쪽도 있어 글자를 뺀 화면은 믿지 않는다
                r = im[y0:y1, x0:x1].reshape(-1, 3); m = np.median(r, axis=0)
                if (np.abs(r - m).sum(1) > 60).mean() < .01: continue # 원래 보이지 않는 글자
                t = mode(r, 10); stat['solid'] += 1
                if not s.get('o') and z * cy >= 13: # 그림 속에 흐리게 그려진 글자의 색
                    k = np.abs(r - t).sum(1); f = np.median(r[k >= np.quantile(k, .96)], axis=0); o = np.array([int(s['c'][n:n + 2], 16) for n in (0, 2, 4)])
                    if np.abs(f - o).sum() > 150 and np.abs(f - t).sum() < .75 * np.abs(o - t).sum(): tint[id(s)] = '%02x%02x%02x' % tuple(int(v) for v in f)
                x0, y0, x1, y1 = letters(im, x0, y0, x1, y1, t, z * cy)
                X0, Y0, X1, Y1 = max(0, x0 - 6), max(0, y0 - 6), min(w, x1 + 6), min(h, y1 + 6)
                edge = np.concatenate([im[y0, x0:x1], im[y1 - 1, x0:x1]])
                if (np.abs(edge - t).sum(1) > 40).mean() < .12 or s.get('o') and (np.abs(im[y0:y1, x0:x1] - t).sum(2) < 60).mean() > (.35 if t.min() > 225 else .5): # 바로 옆 줄의 글자가 테두리에 걸려도 바탕이 한 색이면 단색으로 채운다
                    boxes.append([x0, y0, x1, y1, t]); base[y0:y1, x0:x1] = t
                    if s.get('o'): spots.append((x0, y0, x1, y1, t, z * cy))
                    continue
                # 사진이나 무늬 위의 글자: 글자만 지우고 둘레 그림으로 메운다
                f = np.abs(im[Y0:Y1, X0:X1] - np.array([int(s['c'][n:n + 2], 16) for n in (0, 2, 4)])).sum(2) < 200; f[:y0 - Y0] = f[y1 - Y0:] = False; f[:, :x0 - X0] = f[:, x1 - X0:] = False
                g = cv2.inpaint(im[Y0:Y1, X0:X1].astype(np.uint8), cv2.dilate(f.astype(np.uint8), np.ones((5, 5))), 4, cv2.INPAINT_TELEA)[y0 - Y0:y1 - Y0, x0 - X0:x1 - X0]; B[y0:y1, x0:x1] = g; base[y0:y1, x0:x1] = g; patch[y0:y1, x0:x1] = 1; continue
            # 글자 자국이 있는 줄·칸만 남겨 지울 칸을 줄인다(표의 선을 건드리지 않게)
            r, c = np.where(ink.any(1))[0], np.where(ink.any(0))[0]; pad = 3; y1, y0 = min(h, y0 + r[-1] + 1 + pad), max(0, y0 + r[0] - pad); x1, x0 = min(w, x0 + c[-1] + 1 + pad), max(0, x0 + c[0] - pad)
            b_ = B[y0:y1, x0:x1]; m = np.median(b_.reshape(-1, 3), axis=0)
            if (np.abs(b_ - m).sum(2) <= 9).all():
                k = np.abs(A[y0:y1, x0:x1] - b_).sum(2) < 4; o = im[y0:y1, x0:x1][k]; t = np.median(o, axis=0) if len(o) > 20 else m; boxes.append([x0, y0, x1, y1, t]); base[y0:y1, x0:x1] = t
            else: patch[y0:y1, x0:x1] = 1; base[y0:y1, x0:x1] = b_
    for x0, y0, x1, y1 in own: patch[y0:y1, x0:x1] = 0 # 사람이 잰 칸은 조각 그림으로 되덮지 않는다
    if sh: # 그림자를 뺀 자리를 메우고, 흰 글자가 묻히는 밝은 바탕이면 검게 쓴다
        d = np.abs(shot(lit.parent, lit, cx, cy)[:h, :w].astype(np.int16) - B0).sum(2) > 5; near = np.zeros((h, w), bool)
        for x0, y0, x1, y1 in sh: near[inside(y0 * cy, 0, h):inside(y1 * cy, 0, h) + 1, inside(x0 * cx, 0, w):inside(x1 * cx, 0, w) + 1] = True
        k = cv2.dilate((d & near).astype(np.uint8), np.ones((3, 3))) > 0; patch[k] = 1; base[k] = B0[k]; stat['shade'] += len(sh)
        for s, ko_ in todo:
            if s['d'][0] != 1 or min(int(s['c'][n:n + 2], 16) for n in (0, 2, 4)) <= 200: continue
            v = [B0[inside((v - .8 * z) * cy, 0, h):inside((v + .2 * z) * cy, 0, h), inside(a * cx, 0, w):inside(e * cx, 0, w)].reshape(-1, 3) for a, e, v, z, *_ in s['l']]; v = np.concatenate(v)
            close_ = any(r[0] < s['l'][0][1] and r[2] > s['l'][0][0] and r[1] < s['l'][0][2] < r[3] + 1 for r in sh)
            if len(v) and close_: tint[id(s)] = '000000' if np.median(v @ [.3, .59, .11]) > 125 else 'ffffff'; rim[id(s)] = 'ffffff' if tint[id(s)] == '000000' else '000000'
    for x0, y0, x1, y1, t, z in spots: # 그림 글자를 지운 둘레에 남은 점·획 끝을 마저 지운다
        for q in crumbs(base, x0, y0, x1, y1, t, z): boxes.append([*q, t]); base[q[1]:q[3], q[0]:q[2]] = t; B[q[1]:q[3], q[0]:q[2]] = t
    for s, k in todo:
        if s.get('o') or s['d'][0] != 1 or s['d'][1] != 0: continue
        for t, Q in remains(base, s, keep, cx, cy):
            stat['left'] += 1
            for x0, y0, x1, y1 in Q: boxes.append([x0, y0, x1, y1, t]); base[y0:y1, x0:x1] = t; B[y0:y1, x0:x1] = t
        if k != GONE:
            for t, (x0, y0, x1, y1) in list(rules(base, s, cx, cy)): stat['rule'] += 1; boxes.append([x0, y0, x1, y1, t]); base[y0:y1, x0:x1] = t; B[y0:y1, x0:x1] = t
    over = [(l[0], l[2] - .9 * l[3], l[1], l[2] + .3 * l[3]) for s, _ in todo if s.get('o') == 2 for l in s['l']]
    for s in keep: # 바꾸지 않는 글자(번호·기호)는 지우지 않는다. 그림을 보고 새로 잡은 칸 안의 것은 뺀다
        dx, dy = s['d']
        if min(abs(dx), abs(dy)) > .1: continue # 비스듬한 배경무늬: 자리를 감싸는 칸이 넓어 지운 글자까지 되살아난다
        for a, e, v, z, *_ in s['l']:
            if re.search(r'[\x00-\x1f]', s['t']): e = min(e, a + 1.1 * z) # 번호 뒤에 붙은 탭의 폭은 뺀다
            if any(q[0] <= (a + e) / 2 <= q[2] and q[1] <= v - .3 * z <= q[3] for q in over): continue
            pts = np.array([[u * dx - t * dy, u * dy + t * dx] for u in (a, e) for t in (v - .8 * z, v + .22 * z)]); X0, Y0 = pts.min(0); X1, Y1 = pts.max(0); x0, y0, x1, y1 = [inside(k, 0, m) for k, m in ((X0 * cx, w), (Y0 * cy, h), (X1 * cx + 1, w), (Y1 * cy + 1, h))]
            hit = [t for t in boxes if t[0] < x1 and t[2] > x0 and t[1] < y1 and t[3] > y0]
            if hit and x1 > x0 and y1 > y0: d = np.abs(A[y0:y1, x0:x1] - B0[y0:y1, x0:x1]).sum(2) > 24; patch[y0:y1, x0:x1][d] = 2; base[y0:y1, x0:x1][d] = im[y0:y1, x0:x1][d]
    room = Room(cv2.resize(base.astype(np.uint8), (int(W * Z), int(H * Z)), interpolation=cv2.INTER_AREA), 90 if any(s.get('o') for s, _ in todo) else 40); T = [] # 그림 시트는 압축 얼룩이 있어 너그럽게 본다
    for j, (s, k) in enumerate(todo, 1):
        if k != GONE and s['d'][1] == 0 and s['d'][0] == 1:
            la, le = [l[0] for l in s['l']], [l[1] for l in s['l']]; mid = len(la) > 1 and np.std([u + w for u, w in zip(la, le)]) < .5 * s['z'] # 가운데로 모아 쓴 이름표는 짧은 줄 옆도 제 자리로 본다
            for a, e, v, z, *_ in s['l']: room.own[max(0, int((v - .8 * z) * Z)):int((v + .24 * z) * Z), max(0, int((min(la) if mid else a) * Z)):int((max(le) if mid else e) * Z)] = j % 255 + 1
    flat = [(j, s, k) for j, (s, k) in enumerate(todo, 1) if k != GONE and s['d'][0] == 1 and s['d'][1] == 0]
    G = [geom(k, s, room, j % 255 + 1) for j, s, k in flat]; align(G); even(G); pitch(G); sizes(G, W)
    for g in G:
        f, al, out = put(g, W); v = dodge(g, f, out, room); f, out = v or (f, out); stat['dodge'] += bool(v); wt = 1 if g['b'] else 2 if f < 6.6 * W / (595 if W < 700 else 842) else 0 # 작은 글자는 조금 더 굵게 쓴다
        stat['tight'] += g.get('tight', False); stat['small'] += f < g['cap'] * .7; T_ = tint.get(id(g['s'])) or ink_color(g['s'], A, B0, im, base, cx, cy); r = rim.get(id(g['s'])) or murky(room, T_, f, wt, al, out); T.append([f, 'ffffff', wt, al, 0, out] if r == 'flip' else [f, T_, wt, al, 0, out] + ([r] if r else []))
    for s, k in todo: # 기울거나 세로로 쓴 글자
        if k == GONE or s['d'][0] == 1 and s['d'][1] == 0: continue
        dx, dy = s['d']; ang = round(float(np.degrees(np.arctan2(dy, dx)))); z = s['z']; x0, x1 = min(l[0] for l in s['l']), max(l[1] for l in s['l']); f = min(z * .96, z * .96 * (x1 - x0) * len(s['l']) * 1.1 / max(1, tw(k, s['b']) * z)); t = breaks(k, s['b'], (x1 - x0) * 1.1 / f) or [k]
        out = [[round(x0 * dx - (s['l'][0][2] + r * f * 1.25) * dy, 1), round(x0 * dy + (s['l'][0][2] + r * f * 1.25) * dx, 1), x] for r, x in enumerate(t)]; stat['tight'] += f < z * .5; T.append([round(f, 1), s['c'], 1 if s['b'] else 0, 0, ang, out])
    pic = 0
    if patch.any():
        ys, xs = np.where(patch > 0); x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1; rgb = np.where((patch == 2)[..., None], im, B)[y0:y1, x0:x1].astype(np.uint8); al = np.where(patch[y0:y1, x0:x1] > 0, 255, 0).astype(np.uint8)
        fill = cv2.dilate(rgb, np.ones((3, 3))) if False else rgb; out = np.dstack([fill[..., ::-1], al]); buf = cv2.imencode('.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 82])[1]; open(f'{sheet}/p{i}.webp', 'wb').write(buf); stat['pic'] += 1; stat['bytes'] += len(buf)
        pic = [round(float(x0 / cx), 2), round(float(y0 / cy), 2), round(float((x1 - x0) / cx), 2), round(float((y1 - y0) / cy), 2)]
    R = [[round(x0 / cx, 2), round(y0 / cy, 2), round((x1 - x0) / cx, 2), round((y1 - y0) / cy, 2), '%02x%02x%02x' % tuple(int(round(v)) for v in t)] for x0, y0, x1, y1, t in boxes]
    return [round(W, 1), round(H, 1), R, T, pic]

TM = None; SEC = []
SWAP = str.maketrans({'⇨': '→', '➢': '▶', 'Δ': '△', 'ⓐ': '(a)', 'ⓑ': '(b)', '▹': '▷', '◼': '■', '➔': '→', '➜': '→', '：': ': ', '；': '; ', '−': '-', '˚': '°', 'Ⓒ': '©', '∆': '△', '）': ')', '（': '(', '･': '·', '～': '~', '⑴': '(1)', 'Ⓐ': '(A)', 'Ⓑ': '(B)', '➊': '①', '➋': '②', '➌': '③', '➍': '④', '➎': '⑤'}) # 프리텐다드에 없거나 폭이 어긋나는 기호
def lookup(s):
    """그림에서 읽은 글자는 사람이 보고 적은 번역(k)만 쓴다. 나머지는 번역 자료에서 찾는다."""
    k = s.get('k') if s.get('o') or 'k' in s else TM.get(key(s['t'])); n = None if s.get('o') or 'k' in s else re.fullmatch(r'(?i)(?:Page|Seite|Pagina|Página)(?: No\.| \|)? ?(\d+)', s['t'].strip()); k = f'{n.group(1)}쪽' if n else k # 차례의 'Page 14'가 'Page 1/4'와 같은 문장으로 묶이지 않게 한다
    if k and 'k' not in s and re.match(r'[\w(“"]', s['t']): k = re.sub(r'(^|/ |⏎)[-–−•▪·] (?=\S)', r'\1', k) # 글머리표가 따로 그려진 줄이면 번역의 글머리표는 뺀다
    m = k and not s.get('o') and re.match(r'([-–−•▪·■●➢►‣\uf0b7\uf0a7]) ', s['t'])
    if m and re.match('[가-힣]', k) and ' / ' not in k and '⏎' not in k: k = (m[1] if m[1] in '-–•▪·■●' else '•') + ' ' + k # 줄에 든 글머리표는 살린다
    return re.sub('  +', ' ', k.translate(SWAP)) if k else k # 글꼴이 깨진 줄도 화면을 읽어 k에 적어 둔다
def one(job):
    src, P, out, name = job; stat = dict.fromkeys(('all', 'ko', 'solid', 'tight', 'small', 'pic', 'bytes', 'shade', 'left', 'dodge', 'moved', 'rule'), 0)
    try:
        raw = open(src, 'rb').read(); d, h = pymupdf.open(stream=raw, filetype='pdf'), pymupdf.open(stream=raw, filetype='pdf')
        for x in (d, h):
            for p in x:
                if p.rotation: p.remove_rotation()
        hide_text(h); R = []; H = {}; K = []; blank = 0
        for pg, at, k, *y in FIX.get(name, ()): # 그 문서에서만 바로잡는 번역. 같은 글이 여럿이면 넷째 값(첫 줄의 높이)으로 가린다
            for s in P[pg - 1]['s']:
                if (s['t'] == at if len(at) < 7 else s['t'].startswith(at)) and (not y or abs(s['l'][0][2] - y[0]) < 3): s['k'] = k
        sh = shades(h, P); g = None
        if sh:
            g = pymupdf.open(stream=raw, filetype='pdf'); [v.remove_rotation() for v in g if v.rotation]; hide_text(g)
        for i, (p, q, x) in enumerate(zip(d, h, P), 1):
            K.append([])
            for s in x['s']: # 장 제목이 있는 자리(바로가기). 원문 표현(SEC)으로 먼저 찾고, 못 찾은 장은 한글 번역문(chapters.py)으로 찾는다
                k = key(s['t'])
                if s['d'][0] == 1: K[-1].append((round(max(0, (s['l'][0][2] - s['z']) / x['h']), 3), lookup(s) or ''))
                if len(s['t']) < 70 and s['d'][0] == 1:
                    for n, c in enumerate(SEC):
                        if c.search(k): H.setdefault(n, []).append((i, round(max(0, (s['l'][0][2] - s['z']) / x['h']), 3)))
            blank += sum(len(s['t']) for s in x['s']) < 40 and sum(abs(pymupdf.Rect(m['bbox']).get_area()) for m in p.get_image_info()) > .3 * abs(p.rect.get_area())
            im = cv2.imread(f'{out}/{name}/{i}.webp', 1)
            if im is None: raise FileNotFoundError(f'{i}.webp')
            if os.path.exists(f'{out}/{name}/p{i}.webp'): os.remove(f'{out}/{name}/p{i}.webp')
            R.append(page(p, q, x['s'], lookup, im, f'{out}/{name}', i, stat, sh.get(i - 1, ()), g and g[i - 1]))
        json.dump({'j': fill(places(H, len(P)), heads(K), len(P), name), **({'x': 1} if blank else {}), 'p': [v or 0 for v in R]}, open(f'{out}/{name}/ko.json', 'w'), ensure_ascii=False, separators=(',', ':')); return name, stat, None
    except Exception as e: return name, stat, f'{type(e).__name__}: {e}'
def init(tm):
    global TM, SEC, FIX; TM = tm['words']; FIX = tm.get('fix', {}); SEC = [re.compile(x) for x in tm['sections']]; widths()

if __name__ == '__main__':
    src, xd, tmf, out = sys.argv[1:5]; pick = set(sys.argv[5:]); tm = json.load(open(tmf)); cache = xd.rstrip('/') + '.files.json'
    if os.path.exists(cache): F = json.load(open(cache))
    else: F = {hashlib.sha1(open(f'{src}/{f}', 'rb').read()).hexdigest()[:10]: f for f in sorted(os.listdir(src)) if f.lower().endswith('.pdf')}; json.dump(F, open(cache, 'w'))
    X = {n: P for n, P in load(xd).items() if not pick or n in pick}; F = {n: f'{src}/{f}' for n, f in F.items() if n in X}
    with ProcessPoolExecutor(initializer=init, initargs=(tm,)) as ex: R = list(ex.map(one, [(f, X[n], out, n) for n, f in F.items()], chunksize=2))
    S = {k: sum(r[1][k] for r in R) for k in R[0][1]}; [print(n, [(r[0], r[1][k]) for r in R if r[1][k]]) for n, k in (('겹쳐 남은 획', 'left'), ('그림을 피해 쓴 문단', 'dodge'), ('밀린 글자를 채운 줄', 'moved'), ('지운 밑줄', 'rule'))]; print('그림자를 뺀 문서', [(r[0], r[1]['shade']) for r in R if r[1]['shade']]); print(f"문서 {len(R)} · 문단 {S['all']} 중 한글 {S['ko']} · 단색으로 채운 줄 {S['solid']} · 많이 줄인 글 {S['small']}(넘침 {S['tight']}) · 조각 그림 {S['pic']}장 {S['bytes'] / 1e6:.1f}MB · 실패", [r[::2] for r in R if r[2]][:5])
