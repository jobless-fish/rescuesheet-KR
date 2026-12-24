"""PDF에서 문단(위치·크기·색·굵기·기울기)을 뽑는다. 번역과 한글 다시 쓰기의 바탕 자료가 된다.

사용법: python3 scripts/extract.py <PDF 폴더> <출력 폴더>
"""
import collections, hashlib, json, os, re, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np, pymupdf
pymupdf.TOOLS.mupdf_display_errors(False)

TOK = re.compile(rb'\((?:\\.|[^\\()]|\((?:\\.|[^\\()])*\))*\)|<[0-9A-Fa-f\s]*>|\bBI\b.*?\bEI\b|(?<![^\s\[\]<>/()])BT(?![^\s\[\]<>/()])|(?<![\d.])([0-3])\s+Tr\b', re.S)
def _tok(m):
    t = m.group(0)
    return b'BT 3 Tr ' if t == b'BT' else b'3 Tr' if m.group(1) is not None else t

def hide_text(doc):
    """모든 글자를 보이지 않게 바꾼다. 선·그림·바탕색은 그대로 남는다."""
    todo = set()
    for p in doc:
        todo.update(p.get_contents())
        todo.update(x[0] for x in p.get_xobjects())
    for x in todo:
        try: s = doc.xref_stream(x)
        except Exception: continue
        if s and b'BT' in s: doc.update_stream(x, TOK.sub(_tok, s))

BUL = re.compile(r'^\s*([■▪•●◼◆►▶➢➤✓✔·‣⁃○◦–—-]|\d{1,2}[.)]|\(\d{1,2}\)|[a-zA-Z][.)]|[①-⑳])\s')
LEAD = re.compile(r'^\s*([■▪•●◼◆►▶➢➤✓✔·‣⁃○◦–—-]|\d{1,2}[.)]?|\(\d{1,2}\)|[a-zA-Z][.)]|[①-⑳])\s*$')

def lines_of(page):
    out = []
    for b in page.get_text('rawdict', flags=pymupdf.TEXT_PRESERVE_WHITESPACE | pymupdf.TEXT_MEDIABOX_CLIP | pymupdf.TEXT_IGNORE_ACTUALTEXT)['blocks']:
        for l in b.get('lines', []):
            dx, dy = l['dir']; cur = None
            for s in l['spans']:
                C = s['chars']; t = ''.join(c['c'] for c in C)
                if not t.strip() or s.get('alpha', 255) < 40: 
                    if cur and t: cur['t'] += ' '
                    continue
                if re.fullmatch(r'[\s\ue000-\uf8ff]+', t): cur = None; continue # 기호 글꼴의 그림은 원본 그대로 둔다
                ox, oy = s['origin']; u = ox * dx + oy * dy; v = -ox * dy + oy * dx; k = next(c['origin'] for c in C if c['c'].strip()); q = -k[0] * dy + k[1] * dx; off = abs(q - v) > .15 * s['size']; v = q if off else v # 앞의 빈칸만 높이가 다른 글이 있다
                x0, y0, x1, y1 = s['bbox']
                w = abs((x1 - x0) * dx) + abs((y1 - y0) * dy); m = len(t.rstrip())
                a = k[0] * dx + k[1] * dy; e = C[m]['origin'][0] * dx + C[m]['origin'][1] * dy if m < len(t) else u + w; e = e if e > a else u + w; sz = s['size'] # 앞뒤 빈칸은 폭이 없을 때도 있어 글자의 실제 자리를 쓴다
                bold = bool(s['flags'] & 16) or bool(re.search(r'bold|black|heavy|demi|semib', s['font'], re.I))
                if cur and -0.6 * sz < a - cur['e'] < (1.6 if LEAD.match(cur['t']) else .9) * sz and abs(v - cur['v']) < .35 * sz:
                    if a - cur['e'] > .12 * sz and not cur['t'].endswith(' '): cur['t'] += ' '
                    if a - cur['e'] > .4 * sz: cur['g'].append((cur['e'], a, len(cur['t'].split())))
                    cur['t'] += t; cur['e'] = max(cur['e'], e); cur['p'].append((len(t.strip()), sz, s['color'], bold)); cur['h'].append((len(t.strip()) * sz, v)); cur['z'] = max(cur['z'], sz)
                else:
                    cur = {'t': t, 'a': a, 'e': e, 'v': v, 'z': sz, 'd': (round(dx, 4), round(dy, 4)), 'p': [(len(t.strip()), sz, s['color'], bold)], 'h': [(len(t.strip()) * sz, v)], 'g': []}; out.append(cur)
    # 같은 줄인데 떨어져 기록된 조각을 잇는다.
    out.sort(key=lambda l: (l['d'], round(l['v'], 1), l['a'])); res = []
    for l in out:
        l['t'] = re.sub(r'\s+', ' ', l['t']).strip()
        for q in reversed(res[-12:]):
            if q['d'] == l['d'] and abs(q['v'] - l['v']) < .3 * min(q['z'], l['z']) and abs(q['z'] - l['z']) < .35 * max(q['z'], l['z']) and -.5 * l['z'] < l['a'] - q['e'] < (3 if LEAD.match(q['t']) else .55) * l['z']:
                if l['a'] - q['e'] > .4 * l['z']: q['g'].append((q['e'], l['a'], len(q['t'].split())))
                q['g'] += [(x, y, n + len(q['t'].split())) for x, y, n in l['g']]; q['t'] += (' ' if l['a'] - q['e'] > .1 * l['z'] else '') + l['t']; q['e'] = max(q['e'], l['e']); q['p'] += l['p']; q['h'] += l['h']; q['z'] = max(q['z'], l['z']); break
        else: res.append(l)
    for l in res: l['v'] = max(l['h'])[1] # 줄 높이는 위첨자가 아니라 가장 길게 쓴 글자를 따른다
    seen, uniq = set(), []
    for l in res: # 그림자처럼 겹쳐 쓴 글자는 한 번만
        k = (l['t'], round(l['a']), round(l['v']))
        if k not in seen: seen.add(k); uniq.append(l)
    return uniq

def split(L, pix):
    """표의 칸을 나누는 세로선을 넘어 이어진 줄을 칸마다 나눈다. pix: 글자를 뺀 회색 화면(1pt=1px)"""
    H, W = pix.shape; out = []
    for l in L:
        if l['d'] != (1, 0) or not l['g']: out.append(l); continue
        y0, y1 = max(0, int(l['v'] - .75 * l['z'])), min(H, int(l['v'] + .2 * l['z']) + 1); at = []
        for a, b, n in l['g']:
            r = pix[y0:y1, max(0, int(a)):min(W, int(b) + 1)].astype(int)
            if r.shape[1] > 2 and r.shape[0] > 3 and ((r < np.median(r) - 40).all(0)).any(): at.append((a, b, n))
        w = l['t'].split(); x, i = l['a'], 0
        for a, b, n in at:
            if i < n < len(w): out.append({**l, 't': ' '.join(w[i:n]), 'a': x, 'e': a, 'g': []}); x, i = b, n
        out.append({**l, 't': ' '.join(w[i:]), 'a': x, 'g': []} if i else l)
    return out

def style(ls):
    c = {}
    for l in ls:
        for n, z, col, b in l['p']: k = (round(z, 1), col, b); c[k] = c.get(k, 0) + n
    return max(c, key=c.get)

def paras(L, pix):
    """이어지는 줄을 문단으로 묶는다. pix: 글자를 뺀 회색 화면(1pt=1px) — 줄 사이에 선이나 색 경계가 있으면 나눈다."""
    H, W = pix.shape
    def cut(p, n):
        if p['d'] != (1, 0): return False
        x0, x1 = int(max(p['a'], n['a'])), int(min(p['e'], n['e'])); y0, y1 = int(p['v'] - p['z'] * .3), int(n['v'] - n['z'] * .3)
        if x1 - x0 < 2: x0, x1 = int(min(p['a'], n['a'])), int(max(p['e'], n['e']))
        x0, x1, y0, y1 = max(0, x0), min(W, x1), max(0, y0), min(H, y1 + 1)
        if x1 <= x0 or y1 <= y0: return False
        r = pix[y0:y1, x0:x1].astype(int); m = r.mean(1); s = r.std(1); return bool(((abs(np.diff(m)) > 12) & (s[1:] < 14) & (s[:-1] < 14)).any())
    L = sorted(L, key=lambda l: (l['d'], l['v'], l['a'])); used = [False] * len(L); out = []
    for i, l in enumerate(L):
        if used[i]: continue
        used[i] = True; g = [l]
        while True:
            p = g[-1]; best = None; hang = bool(BUL.match(g[0]['t']))
            for j in range(i + 1, len(L)):
                n = L[j]
                if n['d'] != p['d']: break
                dv = n['v'] - p['v']
                if dv > 1.9 * p['z']: break
                if used[j] or dv < .75 * p['z'] or abs(n['z'] - p['z']) > .15 * p['z'] or n['e'] < p['a'] or n['a'] > p['e']: continue
                dx = n['a'] - p['a']; left = abs(dx) < .7 * p['z'] or (hang and len(g) == 1 and 0 < dx < 3 * p['z']); flow = dv < 1.6 * p['z'] and re.match(r'[a-zäöüß]{2}|[(&]', n['t']) and not re.search(r'[.!?:;]$', p['t']) and abs(dx) < 5 * p['z']; mid = abs((n['a'] + n['e']) - (p['a'] + p['e'])) < 1.2 * p['z']; right = abs(n['e'] - p['e']) < .5 * p['z']
                if not (left or mid or right or flow) or BUL.match(n['t']) or LEAD.match(n['t']): continue
                if style([p])[1:] != style([n])[1:] and style([p])[2] != style([n])[2]: continue
                if len(g) > 1 and dv > 1.25 * (g[-1]['v'] - g[-2]['v']): continue
                wide = max(x['e'] for x in g) - min(x['a'] for x in g); full = (p['e'] - p['a']) > .72 * max(wide, n['e'] - n['a'])
                if re.search(r'[.!?:;]$', p['t']) and re.match(r'[A-ZÄÖÜÉ0-9"“]', n['t']) and not full: continue
                if left and not mid and not full and re.match(r'[A-ZÄÖÜ]', n['t']) and not re.search(r'(\b(of|the|and|or|to|for|with|a|in|on|der|die|das|und|oder|mit|für|von|zu)|[,/&-])$', p['t'], re.I): continue
                if best is None or dv < best[0]: best = (dv, j)
            if not best or cut(p, L[best[1]]): break
            used[best[1]] = True; g.append(L[best[1]])
        out.append(g)
    return out

def join(g):
    s = g[0]['t']
    for l in g[1:]:
        if re.search(r'[^\W\d_]-$', s) and re.match(r'[a-zäöüß]', l['t']): s = s[:-1] + l['t']
        else: s += ' ' + l['t']
    return re.sub(r'\s+', ' ', s.replace('\u00ad', '')).strip()

def weave(S):
    """양쪽 맞춤으로 낱말 사이가 벌어져 따로 떨어진 조각을 제 줄에 도로 잇는다."""
    for s in S:
        if len(s['l']) < 2 or s['d'][0] < .99 or s.get('h'): continue
        z = s['z']; x0 = min(l[0] for l in s['l']); x1 = max(l[1] for l in s['l']); ch = False
        for l in s['l']:
            while l[1] < x1 - 1.5 * z:
                g = [q for q in S if q is not s and len(q['l']) == 1 and not q.get('h') and 'k' not in q and q['d'] == s['d'] and q['c'] == s['c'] and abs(q['l'][0][2] - l[2]) < 1.5 and abs(q['z'] - z) < 1 and 0 < q['l'][0][0] - l[1] < 3.2 * z and q['l'][0][1] <= x1 + 2]
                if not g: break
                q = min(g, key=lambda q: q['l'][0][0]); e = q['l'][0]
                if e[0] - l[1] > 1.3 * z and not any(a[1] > x1 - 1.5 * z and abs(a[2] - l[2]) < 1.5 for a in (r['l'][0] for r in S if len(r['l']) == 1 and r['l'][0][0] >= e[0])): break
                l[4] += ('' if re.match(r'[,.)/]', e[4]) else ' ') + e[4]; l[1] = e[1]; S.remove(q); ch = True
        if ch: s['t'] = join([{'t': l[4]} for l in s['l']])
    return S

def rejoin(S):
    """양쪽 맞춤 줄이 낱말마다 끊겨 문단 여러 개로 흩어진 것을 모은다. 낱말 사이가 고르게 벌어진 줄로 이어진 문단들을 한 문단으로 합친다."""
    E = [(l, s) for s in S if s['d'][0] > .99 and not s.get('h') and not s.get('o') and 'k' not in s for l in s['l']]; E.sort(key=lambda q: (round(q[0][2] / 2), q[0][0])); up = {id(s): id(s) for _, s in E}
    def top(i):
        while up[i] != i: i = up[i]
        return i
    def close(run):
        g = [b[0][0] - a[0][1] for a, b in zip(run, run[1:])]; z = run[0][1]['z']
        if len(run) < 3 or len({id(s) for _, s in run}) < 2 or max(g) > min(g) * 1.35 + .25 * z or sum(len(l[4].split()) == 1 for l, _ in run) < .7 * len(run) or sum(bool(re.match(r'[a-zäöüß]', l[4])) for l, _ in run) < 1 or any(re.fullmatch(r'[\d.,]+|mm|cm|inch(es)?', l[4]) for l, _ in run): return
        for _, s in run[1:]: up[top(id(s))] = top(id(run[0][1]))
    run = []
    for q in E:
        p = run and run[-1]
        if p and abs(q[0][2] - p[0][2]) < 1.5 and abs(q[1]['z'] - p[1]['z']) < 1 and q[1]['c'] == p[1]['c'] and .2 * q[1]['z'] < q[0][0] - p[0][1] < 3.2 * q[1]['z']: run.append(q)
        else:
            if run: close(run)
            run = [q]
    if run: close(run)
    G = collections.OrderedDict()
    for s in S: G.setdefault(top(id(s)) if id(s) in up else id(s), []).append(s)
    out = []
    for g in G.values():
        if len(g) == 1: out.append(g[0]); continue
        R = []
        for l in sorted((l for s in g for l in s['l']), key=lambda l: (round(l[2] / 2), l[0])):
            if R and abs(R[-1][2] - l[2]) < 1.5 and l[0] >= R[-1][1] - 1: R[-1][1] = l[1]; R[-1][4] += ('' if re.match(r'[,.)/]', l[4]) else ' ') + l[4]
            else: R.append(list(l))
        out.append({**max(g, key=lambda s: len(s['l'])), 'l': R, 't': join([{'t': l[4]} for l in R])})
    return out

def one(job):
    src, out = job
    try:
        raw = open(src, 'rb').read(); name = hashlib.sha1(raw).hexdigest()[:10]; to = f'{out}/{name}.json'
        doc = pymupdf.open(stream=raw, filetype='pdf')
        for p in doc:
            if p.rotation: p.remove_rotation()
        Ls = [lines_of(p) for p in doc]; hide_text(doc); P = []
        for p, L in zip(doc, Ls):
            x = p.get_pixmap(colorspace=pymupdf.csGRAY, alpha=False); pix = np.frombuffer(x.samples, np.uint8).reshape(x.height, x.stride)[:, :x.width]; L = split(L, pix)
            S = []
            for g in paras(L, pix):
                z, col, b = style(g); S.append({'t': join(g), 'z': z, 'c': f'{col:06x}', 'b': int(b), 'd': g[0]['d'], 'l': [[round(l['a'], 1), round(l['e'], 1), round(l['v'], 1), round(l['z'], 1), l['t']] for l in g]})
            P.append({'w': round(p.rect.width, 2), 'h': round(p.rect.height, 2), 's': rejoin(weave(S))})
        json.dump(P, open(to, 'w'), ensure_ascii=False); return os.path.basename(src), name, None
    except Exception as e: return os.path.basename(src), None, f'{type(e).__name__}: {e}'

if __name__ == '__main__':
    src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
    pick = sys.argv[3:] or sorted(f for f in os.listdir(src) if f.lower().endswith('.pdf'))
    with ProcessPoolExecutor() as ex: R = list(ex.map(one, [(f'{src}/{f}', out) for f in pick], chunksize=2))
    print(f"문서 {sum(r[1] is not None for r in R)}/{len(R)} · 실패", [(r[0][:40], r[2]) for r in R if r[2]][:5])
