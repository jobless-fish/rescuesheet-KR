"""시트의 장 제목을 한글 번역문으로 알아본다. 원문의 언어와 표현이 달라도 번역문의 뜻은 같다(제목 규칙은 sources/chapters.json).

korean.py가 바로가기(ko.json의 j)를 만들 때 쓴다. 따로 돌리면 이미 만들어 둔 ko.json에서 빠진 장만 채운다. 있던 장은 그대로 둔다.
사용법: python3 scripts/chapters.py <시트 폴더> [확인만]
"""
import glob, json, os, re, sys
_ = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../sources/chapters.json'), encoding='utf8'))
RULE = [re.compile(x) for x in _['rules']]; HIDDEN = _['hidden'] # hidden: 원문에 흰 바탕 흰 글씨로 숨어 있어 눈에 보이지 않는 제목
HEAD = re.compile(r'\s*0?(\d\d?)\s*(?:장\s|[.)]|\s)\s*(\D.*)$', re.S)
COMMON = re.compile('(?:차량)?식별(?:표시)?|차량식별및표시|차량화재|견인|(?:기타|중요|추가)정보|그림기호') # 번호가 없으면 본문의 작은 제목일 수도 있는 말

def name(s):
    s = re.sub(r'\(계속\)|[\s⏎/·,()~–-]+', '', s).rstrip('.'); return next((i for i, r in enumerate(RULE) if r.fullmatch(s)), None), s

def chapter(t):
    """'7. 물에 잠긴 경우' → 6(0부터 센 장). 장 제목이 아니면 None. 앞의 장을 빼서 번호가 하나씩 당겨진 시트가 있어 넷째 장부터는 하나 작은 번호도 받는다."""
    m = HEAD.match(t)
    if not m or len(t) > 60: return None
    n = int(m[1]); i = name(m[2])[0]; return i if i is not None and n in ((i + 1, i) if i > 2 else (i + 1,)) else None

def heads(pages):
    """쪽마다 [(높이, 한글)…]을 받아 {장: [(쪽, 높이)…]}. 번호가 따로 떨어진 제목은 장이 다섯 넘게 확인된 시트에서만 받는다."""
    H, B = {}, {}
    for i, L in enumerate(pages, 1):
        for y, s in L:
            c = chapter(s)
            if c is not None: H.setdefault(c, []).append((i, y)); continue
            c, w = name(s) if len(s) < 40 else (None, '')
            if c is not None and not COMMON.fullmatch(w): B.setdefault(c, []).append((i, y))
    if len(set(H) | set(B)) >= 5:
        for c, v in B.items(): H.setdefault(c, v)
    return H

def places(H, n):
    """장마다 바로가기가 갈 [장, 쪽, 높이]. 두꺼운 문서에서 여러 장의 제목이 한 쪽에 모여 있고 뒤에 또 나오면 목차이므로 건너뛴다."""
    toc = contents(H, n); out = []; lo = 1
    for s in sorted(H):
        c = next(((i, y) for i, y in H[s] if i not in toc and i >= lo), None)
        if c: out.append([s, *c]); lo = c[0] if n > 8 else 1
    return out

def contents(H, n):
    return {p for p in range(1, 9) if n > 8 and len(k := [v for v in H.values() if any(i == p for i, _ in v)]) > 3 and all(v[-1][0] > p + 1 for v in k)}

def fill(J, H, n, id=''):
    """이미 찾은 장 J는 그대로 두고 빠진 장만 한글 제목 H에서 채운다. 앞뒤 장 사이에 있는 것만 받는다."""
    J = {s: (p, y) for s, p, y in J}; toc = contents(H, n)
    for s in sorted(set(H) - set(J) - set(HIDDEN.get(id, ()))):
        lo = max((v for k, v in J.items() if k < s), default=(0, 0)); hi = min((v for k, v in J.items() if k > s), default=(n + 1, 0))
        c = next((c for c in H[s] if c[0] not in toc and lo < c < hi), None)
        if c: J[s] = c
    return [[s, *J[s]] for s in sorted(J)]

def main(out, dry):
    n = m = 0
    for f in sorted(glob.glob(f'{out}/*/ko.json')):
        t = open(f, encoding='utf8').read(); k = json.loads(t); P = k['p']
        H = heads([[(round(max(0, (b[5][0][1] - 1.034 * b[0]) / p[1]), 3), ' '.join(str(l[2]) for l in b[5])) for b in (p[3] or []) if not b[4]] if p else [] for p in P])
        i = os.path.basename(os.path.dirname(f)); J = fill(k['j'], H, len(P), i); left = sorted(set(H) - {s for s, *_ in J} - set(HIDDEN.get(i, ())))
        if left: print('앞뒤 장과 차례가 맞지 않아 두고 넘어감', f, [(s + 1, H[s][:3]) for s in left])
        if J == k['j']: continue
        a = '"j":' + json.dumps(k['j'], separators=(',', ':')); assert t.count(a) == 1, f
        n += 1; m += len(J) - len(k['j'])
        if not dry: open(f, 'w', encoding='utf8').write(t.replace(a, '"j":' + json.dumps(J, separators=(',', ':'))))
    print(f'빠진 장을 채울 시트 {n}건, 장 {m}개' + (' (확인만 함)' if dry else ''))

if __name__ == '__main__': main(sys.argv[1], len(sys.argv) > 2)
