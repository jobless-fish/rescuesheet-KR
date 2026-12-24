// 검색: 한글·영문·초성·연식·등급 숫자(520d, E300)를 모두 받아 준다.
export const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/[^\p{L}\p{N}]/gu, '');
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const LOOSE = { 'ㄲ': 'ㄱ', 'ㄸ': 'ㄷ', 'ㅃ': 'ㅂ', 'ㅆ': 'ㅅ', 'ㅉ': 'ㅈ' };
const cho = s => [...s].map(c => { const n = c.charCodeAt(0) - 0xac00; const k = n >= 0 && n < 11172 ? CHO[n / 588 | 0] : c; return LOOSE[k] ?? k; }).join('');

// 받침 없는 표기 흔들림(소렌토/쏘렌토, 산타페/싼타페)을 흡수한다.
const soft = s => s.replace(/[가-힣]/g, c => { const n = c.charCodeAt(0) - 0xac00, k = CHO[n / 588 | 0]; const l = LOOSE[k]; return l ? String.fromCharCode(0xac00 + CHO.indexOf(l) * 588 + n % 588) : c; });
const N = s => soft(norm(s));

// 세대 코드와 동력 이름을 뺀 기본 차명. "아이오닉5"가 "아이오닉 5 N"보다 "아이오닉 5 (NE)"에 먼저 닿게 한다.
const base = s => s && s.replace(/\([^)]*\)/g, ' ').replace(/플러그인|하이브리드|일렉트릭/g, ' ');

const BIG = /버스|트럭|일렉시티|카운티|유니버스|엑시언트/;
export function prepare(d) {
  const cars = d.cars.map(c => {
    const [en, ko, al] = d.brands[c[1]];
    const names = [c[2], c[3], base(c[3])].filter(Boolean).map(N), brand = [en, ko, ...al.split(' ')].filter(Boolean).map(N);
    return { t: 'car', c, big: /트럭|버스/.test(c[6]), b: c[1], pt: c[8], from: c[4], to: c[5] || 9999, sold: c[12], names, brand, alias: c[11].split(' ').filter(Boolean).map(N) };
  });
  const guides = d.guides.map(g => {
    const y = /(\d{4})?~(\d{4})?/.exec(g[4]);
    return { t: 'guide', c: g, big: BIG.test(g[1]) || /에디슨|타타|이엠코|하이거|범한/.test(g[0]), pt: g[3], from: +(y?.[1] || 0), to: +(y?.[2] || 9999), sold: 1, names: [N(g[1]), N(g[1] + g[2])], brand: g[0].split('·').map(N), alias: (g[5] + ' ' + g[2]).split(' ').filter(Boolean).map(N), common: g[0] === '공통' };
  });
  const none = d.none.map(n => ({ t: 'none', c: n, pt: '', from: n[3] || 0, to: 9999, names: n[1].split('·').map(N), brand: [N(n[0])], alias: n[2].split(' ').filter(Boolean).map(N) }));
  for (const r of [...cars, ...guides, ...none]) {
    r.hay = [...r.names, ...r.alias, ...r.brand].join('|');
    r.cho = '|' + [...r.names, ...r.alias, ...r.brand].filter(s => /[가-힣]/.test(s)).map(cho).join('|');
  }
  const allBrands = [...new Set([...cars, ...guides].flatMap(r => r.brand))].filter(b => b.length > 1).sort((a, b) => b.length - a.length);
  return { cars, guides, none, allBrands };
}

// 520d → BMW 5시리즈, E300 → 벤츠 E클래스
function grade(t) {
  let m;
  if ((m = /^([1-8])\d\d(d|i|e|li|ld|xd|xi)?$/.exec(t))) return ['bmw', m[1] + '시리즈'];
  if ((m = /^([abcesg])(\d{2,3})(d|e|cdi)?$/.exec(t))) return ['benz', m[1] + '클래스'];
  if ((m = /^(cla|cls|glc|gle|gla|glb|gls|glk|eqe|eqs|eqa|eqb)(\d{2,3})(d|e)?$/.exec(t))) return ['benz', m[1]];
  return null;
}
// 동력을 가리키는 말. 자료마다 이름이 제각각이라(포터 2 일렉트릭, 레이 EV) 글자 대신 그 차의 동력으로도 견준다. "포터ev"처럼 붙여 써도 알아듣는다. P는 플러그인 하이브리드.
const POWER = Object.fromEntries(Object.entries({ E: 'ev bev 전기 전기차 전기자동차 일렉트릭 일렉트리파이드 electric electrified', H: 'hev 하이브리드 hybrid 하브', P: 'phev 플러그인 플러그인하이브리드 plugin pluginhybrid', F: 'fcev 수소 수소차 수소전기 수소전기차 fuelcell' }).flatMap(([p, w]) => w.split(' ').map(x => [N(x), p])));
const TAIL = new RegExp(`^(.{2,}?)(${Object.keys(POWER).sort((a, b) => b.length - a.length).join('|')})$`);
const plug = r => /플러그인|phev|plugin/.test(r.hay);
const runs = (r, p) => r.pt === (p === 'P' ? 'H' : p) || r.pt === 'A';

export function search(ix, { q = '', brand = -1, pt = '', big = null }) {
  let raw = q.trim().toLowerCase().split(/[\s,/]+/).filter(Boolean);
  const toks = [];
  const plain = []; // 연식과 동력을 뺀 차 이름
  for (const [i, w] of raw.entries()) {
    const y = /^['’]?(\d{2}|\d{4})(년식?|년형)$/.exec(w);
    if (y) { toks.push({ y: +(y[1].length === 2 ? 2000 + +y[1] : y[1]) }); continue; }
    let s = N(w); if (!s) continue;
    if (/^(19[89]\d|20[0-3]\d)$/.test(s)) { toks.push({ y: +s, s }); continue; }
    if (POWER[s] && !(s === 'ev' && /^\d$/.test(raw[i + 1]))) { toks.push({ s, p: POWER[s], head: s === 'ev' ? /(^|[^a-z])ev/ : new RegExp(s) }); continue; } // "ev 6"은 차 이름이다
    const tail = ix.allBrands.some(b => b.startsWith(s)) ? null : TAIL.exec(s); plain.push(tail ? tail[1] : s);
    if (/^[ㄱ-ㅎ]+$/.test(s)) { toks.push({ k: cho(s) }); continue; }
    const b = ix.allBrands.find(b => s.length > b.length + 0 && s.startsWith(b) && s !== b);
    // K3처럼 짧은 이름은 다른 코드(SK3)의 꼬리와 겹치지 않게 앞 글자를 확인한다.
    toks.push({ s, g: grade(s), code: /^[a-z]{1,2}\d$/.test(s) ? new RegExp(`(^|[^a-z])${s}`) : null, split: b ? [b, s.slice(b.length)] : null, tail: tail && [tail[1], POWER[tail[2]]] });
  }
  const joined = N(raw.filter(w => !/^(19|20)\d\d$/.test(w)).join('')), bare = plain.join('');
  const asksPlug = toks.some(t => t.p === 'P' || t.tail?.[1] === 'P');
  const ok = (r, t) => {
    if (t.y) return (t.s && r.names.some(n => n.includes(t.s))) || (r.from <= t.y && r.to >= t.y);
    if (t.k) return r.cho.includes(t.k);
    if (t.p) return runs(r, t.p) || [...r.names, ...r.alias].some(n => t.head.test(n)); // hev 속의 ev에는 닿지 않게 한다
    if (t.tail && runs(r, t.tail[1]) && r.hay.includes(t.tail[0])) return true;
    if (t.code ? t.code.test(r.hay) : r.hay.includes(t.s)) return true;
    if (t.split && r.brand.includes(t.split[0]) && [...r.names, ...r.alias].some(n => n.includes(t.split[1]))) return true;
    return !!(t.g && r.brand.includes(t.g[0]) && r.names.some(n => n.startsWith(t.g[1])));
  };
  const score = r => {
    let s = r.sold ? 20 : 0;
    if (!toks.length && r.t === 'car' && /트럭|버스/.test(r.c[6])) s -= 30; // 브랜드만 고른 목록에서는 승용차 먼저
    if (joined) { const bn = r.names.concat(r.names.flatMap(n => r.brand.map(b => b + n)));
      const near = j => !j ? 0 : bn.includes(j) ? 100 : bn.some(n => n.startsWith(j)) ? 50 : r.names.some(n => n.includes(j)) ? 25 : 0;
      s += Math.max(near(joined) * 1.3, near(bare)); } // 동력까지 이름에 그대로 있는 차가 먼저
    for (const t of toks) { const p = t.p || t.tail?.[1]; if (!p) continue;
      if (runs(r, p)) s += r.pt === 'A' ? 30 : 60 + (p === 'P' ? plug(r) : p === 'H' && !asksPlug && !plug(r)) * 10;
      if (t.head && [...r.names, ...r.alias].some(n => t.head.test(n))) s += 5; }
    for (const t of toks) { if (t.y && t.s && r.names.some(n => n.includes(t.s))) s += r.names.includes(t.s) ? 90 : 60; if (t.g && r.brand.includes(t.g[0]) && r.names.some(n => n.startsWith(t.g[1]))) s += 80; if (t.k && r.cho.includes('|' + t.k)) s += 30; }
    return s;
  };
  const run = (a, f) => a.filter(r => (big === null || r.big === undefined || r.big === big) && (brand < 0 || r.b === undefined || r.b === brand) && (!pt || f(r)) && toks.every(t => ok(r, t)))
    .map(r => [score(r), r]).sort((a, b) => b[0] - a[0] || b[1].from - a[1].from).map(x => x[1]);
  const gas = r => pt === 'L' ? 'LCN'.includes(r.pt) && r.pt : r.pt === pt || r.pt === 'A';
  const bn = brand >= 0 ? ix.cars.find(r => r.b === brand)?.brand : null;
  const inBrand = r => !bn || r.brand.some(b => bn.includes(b) || bn.some(x => x.startsWith(b) || b.startsWith(x)) && b.length > 1);
  const active = toks.length || brand >= 0 || pt || big;
  return {
    active: !!active,
    guides: active ? run(ix.guides, gas).filter(inBrand) : [],
    none: toks.some(t => !t.y) && (!pt || pt === 'G' || pt === 'L') ? run(ix.none, () => true).filter(inBrand) : [],
    cars: active ? run(ix.cars, gas) : [],
  };
}

// 토글(일반차/트럭·버스)에 맞는 자료만 남긴다. 고른 쪽에 자료가 없으면 반대쪽을 보여 주고, 다른 쪽에 몇 건 있는지 함께 알려 준다.
export function byKind(r, big) {
  const of = k => ({ guides: r.guides.filter(x => x.big === k), cars: r.cars.filter(x => x.big === k) }), n = o => o.guides.length + o.cars.length;
  const mine = of(big), rest = of(!big), swapped = !n(mine) && n(rest) > 0;
  return { ...r, ...(swapped ? rest : mine), swapped, other: swapped ? 0 : n(rest) };
}
