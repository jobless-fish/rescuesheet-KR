"""추출한 문단에서 붙어 버린 이름표를 나누고, 번역이 필요한 문장을 고른다. 다른 도구가 함께 쓰는 규칙도 여기 둔다."""
import collections, glob, json, os, re, unicodedata

def key(s): # lib/blocks.js 의 key와 같은 규칙
    s = unicodedata.normalize('NFKC', s).lower().replace('ß', 'ss')
    return ''.join(c for c in s if unicodedata.category(c)[0] in 'LN' or c in '()+').replace('()', '')
def norm(t): return re.sub(r'\s+', ' ', t).strip()

ID = re.compile(r'^(rds|es|erg|rc|rs|vss|gfw|id|doc)?[\W_]*([A-Za-z]{0,6}[_\-./]?\d[\w\-./_]*|[A-Z0-9]{2,}([_\-/.][A-Za-z0-9]+)+)$')
def skip(t):
    """번역할 것이 없는 조각: 숫자, 주소, 문서 번호, 한글이 이미 있는 글."""
    if not re.search(r'[^\W\d_]{2}', t): return True
    ko, la = len(re.findall('[가-힣]', t)), len(re.findall(r'[A-Za-zÀ-ÿ]', t))
    if ko and (ko > .12 * la or la < 25): return True
    if re.fullmatch(r'(https?://|www\.)?[\w\-.]+\.(com|org|eu|de|net|co\.uk|fr|it|cn)(/\S*)?|\S+@\S+', t, re.I): return True
    return bool(re.fullmatch(r'\S+', t) and (re.search(r'_', t) or (re.search(r'\d', t) and re.fullmatch(r'[A-Z0-9a-z\-./()]+', t) and not re.search(r'[a-z]{4}', t))))

def load(d):
    """{문서 이름: 쪽 목록}. 따로도 자주 쓰이는 이름표가 한 문단으로 붙어 있으면 나눈다."""
    X = {os.path.basename(f)[:-5]: json.load(open(f)) for f in sorted(glob.glob(d + '/*.json'))}
    solo = collections.Counter(s['t'] for P in X.values() for p in P for s in p['s']); keys = {key(t) for t, n in solo.items() if n > 2 and len(t) < 60}
    single = collections.Counter(norm(s['l'][0][4]) for P in X.values() for p in P for s in p['s'] if len(s['l']) == 1)
    for P in X.values():
        for p in P:
            out = []
            for s in p['s']:
                L = s['l']
                if s.get('o') or len(L) < 2 or len(L) > 8 or key(s['t']) in keys and not all(single[norm(l[4])] > 5 for l in L): out.append(s); continue
                n = len(L); best = {0: []} # 줄 묶음이 모두 홀로 쓰이는 이름표일 때만 나눈다
                for i in range(n):
                    if i not in best: continue
                    for j in range(i + 1, min(n, i + 3) + 1):
                        t = norm(' '.join(l[4] for l in L[i:j]))
                        if (single[t] > 4 if j == i + 1 else solo[t] > 4) and re.match(r'[A-ZÄÖÜ]', t) and len(t) > 3 and (j not in best or len(best[j]) > len(best[i]) + 1): best[j] = best[i] + [(i, j)]
                if n in best and len(best[n]) > 1: out += [{**s, 't': norm(' '.join(l[4] for l in L[i:j])), 'l': L[i:j]} for i, j in best[n]]
                else: out.append(s)
            p['s'] = out
    return X
