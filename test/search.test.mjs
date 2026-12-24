// 실행: node --test
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { prepare, search, byKind } from '../lib/search.js';
import { DICT, SECTIONS } from '../lib/glossary.js';
import { key } from '../lib/blocks.js';
const D = JSON.parse(fs.readFileSync(new URL('../data/index.json', import.meta.url))), IX = prepare(D);
const run = (q, o = {}) => { const r = search(IX, { q, brand: -1, pt: '', ...o }); return { g: r.guides.map(x => x.c[0] + ' ' + x.c[1] + ' ' + x.c[2]), n: r.none.map(x => x.c[1]), c: r.cars.map(x => D.brands[x.c[1]][1] + ' ' + (x.c[3] || x.c[2]) + ' ' + x.c[4]) }; };
const top = (q, where, want) => test(`"${q}" 검색의 첫 ${where === 'g' ? '국내 자료' : where === 'c' ? '유럽 시트' : '자료 없음'}: ${want}`, () => { const r = run(q)[where]; assert.ok(r.length, '결과 없음'); assert.match(r[0], want); });

top('아이오닉5', 'g', /아이오닉 5 NE/); top('아이오닉 5', 'g', /아이오닉 5 NE/); top('ioniq5', 'c', /아이오닉 5 \(NE/);
top('아이오닉5', 'c', /아이오닉 5 \(NE/); top('아이오닉5n', 'c', /아이오닉 5 N/); top('싼타페', 'c', /싼타페.*2024/); top('코나', 'c', /코나.*2023/);
top('ev6', 'g', /기아 EV6/); top('기아EV6', 'g', /기아 EV6/); top('이브이6', 'g', /기아 EV6/);
top('산타페 2019', 'c', /싼타페 \(TM\)/); top('싼타페 15년식', 'c', /싼타페 \(DM\)/); top('ㅅㅌㅍ', 'c', /싼타페/);
top('소렌토', 'c', /쏘렌토/); top('모닝', 'c', /모닝 \(JA/); top('k5', 'c', /K5/); top('qm6', 'c', /QM6/); top('SM6', 'c', /SM6/); top('스타렉스 2015', 'c', /그랜드 스타렉스/);
top('토레스', 'g', /토레스 EVX/); top('티볼리', 'c', /티볼리/); top('캐스퍼', 'g', /캐스퍼 일렉트릭/); top('포터', 'g', /포터 2 일렉트릭/);
top('모델3', 'c', /테슬라 모델 3/); top('모델 y', 'g', /모델 Y/); top('테슬라 모델 3', 'g', /모델 3/);
top('벤츠 e클래스', 'c', /E클래스/); top('벤츠E클래스', 'c', /E클래스/); top('e300', 'c', /E클래스/); top('520d', 'c', /5시리즈/); top('glc300', 'c', /GLC/); top('bmw i4', 'c', /i4/);
top('푸조 2008', 'c', /푸조 2008/); top('citroen c4', 'c', /시트로엥 C4/); top('프리우스', 'c', /프리우스/); top('rav4', 'c', /라브4/); top('전기버스', 'g', /./);
top('그랜저', 'n', /그랜저/); top('쏘나타', 'n', /쏘나타/); top('모하비', 'n', /모하비/); top('ㄱㄹㅈ', 'n', /그랜저/); top('포터', 'n', /포터 2 디젤/); top('트레일블레이저', 'n', /트레일블레이저/);

// 차 이름 뒤에 동력을 어떤 말로 붙여도 찾아야 한다
top('포터 ev', 'g', /포터 2 일렉트릭/); top('포터ev', 'g', /포터 2 일렉트릭/); top('포터 일렉트릭', 'g', /포터 2 일렉트릭/); top('ev 포터', 'g', /포터 2 일렉트릭/); top('현대 포터 전기', 'g', /포터 2 일렉트릭/); top('카운티 전기차', 'g', /카운티 일렉트릭/);
top('그랜저 hev', 'g', /그랜저 하이브리드/); top('쏘나타hev', 'g', /쏘나타 하이브리드/); top('쏘나타 phev', 'g', /쏘나타 플러그인/); top('쏘렌토 hybrid 2024', 'g', /쏘렌토 하이브리드 MQ4 PE/); top('유니버스 수소차', 'g', /유니버스 수소/); top('넥쏘 fcev', 'g', /넥쏘/);
top('코나 ev', 'c', /코나.*2023/); top('ev 6', 'g', /기아 EV6/); top('ev', 'g', /EV\d/); top('니로ev', 'g', /니로 EV/); top('레이 ev', 'g', /레이 EV/); top('토레스 ev', 'g', /토레스 EVX/);
top('C클래스 하이브리드', 'c', /C클래스 하이브리드/); top('니로 플러그인 하이브리드', 'c', /니로 플러그인/); top('쏘렌토 phev', 'c', /쏘렌토 플러그인/); top('ioniq electric', 'g', /아이오닉 일렉트릭/); top('a6 hybrid', 'c', /A6/); top('chev', 'c', /쉐보레/);
test('동력을 붙이면 다른 동력의 차는 나오지 않는다', () => { for (const [q, p] of [['포터 ev', 'E'], ['코나 ev', 'E'], ['코나 hev', 'H'], ['쉐보레 ev', 'E'], ['싼타페 하이브리드', 'H']]) { const r = search(IX, { q }); assert.ok(r.guides.length + r.cars.length, q); assert.ok([...r.guides, ...r.cars].every(x => x.pt === p), q); assert.deepEqual(r.none, [], q); } });
test('국내 전기·하이브리드·수소차는 모두 "이름 + 동력"으로 나온다', () => { const W = { E: ['ev', '전기차', '일렉트릭'], H: ['hev', '하이브리드', 'hybrid'], F: ['수소', '수소차', 'fcev'] };
  for (const r of IX.guides) for (const w of W[r.pt] || []) { const n = r.c[1].replace(/\([^)]*\)/g, ' ').replace(/플러그인|하이브리드|일렉트릭|일렉트리파이드|수소전기(버스|트럭|차)?|EV$/g, ' ').trim(); if (n) assert.ok(search(IX, { q: n + ' ' + w }).guides.includes(r), n + ' ' + w); } });

test('연식이 맞지 않는 세대는 나오지 않는다', () => { const r = run('싼타페 2010').c; assert.deepEqual(r, ['현대 싼타페 (CM) 2006']); });
test('"자료 없음"으로 안내하는 이름이 실제로는 있지 않은지', () => {
  for (const q of ['eq900', 'k3', 'k7', 'k9', '모하비', '베뉴', '엑센트', '체어맨', 'sm7', '다마스', '라보', '이쿼녹스', '포르테'])
    { const r = run(q); const own = r.c.filter(x => /^(현대|기아|제네시스|쌍용|르노|쉐보레)/.test(x)); assert.deepEqual([r.g.filter(x => !/공통/.test(x)), own], [[], []], q); assert.ok(r.n.length, q + ' 안내 누락'); }
});
test('유럽 목록에 없어 따로 넣은 시트도 찾아진다(sources/own.json)', () => { assert.deepEqual(run('제네시스 g90 2024').c, ['제네시스 G90 (RS4) 2023']); assert.ok(run('스토닉 2026').c.includes('기아 Stonic 2025')); for (const [q, w] of [['베라크루즈', '현대 베라크루즈 (EN) 2009'], ['스타리아 하이브리드', '현대 스타리아 하이브리드 (US4) 2025'], ['로체', '기아 로체 (MG) 2006'], ['투스카니 2007', '현대 투스카니 (GK) 2006'], ['쏘렌토 2025 하이브리드', '기아 쏘렌토 하이브리드 (MQ4 PE) 2024'], ['토레스 하이브리드', '쌍용 (KG모빌리티) 토레스 하이브리드 (J140) 2025'], ['액티언 2025', '쌍용 (KG모빌리티) 액티언 (J120) 2024'], ['렉스턴 스포츠', '쌍용 (KG모빌리티) 렉스턴 스포츠 · 칸 2019'], ['무쏘 ev', '쌍용 (KG모빌리티) 무쏘 EV (O100) 2025'], ['사이버트럭', '테슬라 사이버트럭 2023'], ['트래버스', '쉐보레 트래버스 2021'], ['sm5 2012', '르노 SM5 (L43) 2011'], ['g80 전기차', '제네시스 G80 일렉트리파이드 (RG3) 2021'], ['팰리세이드 2023', '현대 팰리세이드 (LX2 부분변경) 2022'], ['팰리세이드 2021', '현대 팰리세이드 (LX2) 2020'], ['타스만', '기아 타스만 (TK1) 2025'], ['아반떼 2024', '현대 아반떼 (CN7 부분변경) 2023'], ['카니발 2021', '기아 카니발 (KA4) 2020']]) assert.ok(run(q).c.includes(w), q); });
test('자료를 찾지 못한 차종도 연식을 따진다', () => { assert.deepEqual(run('싼타페 2019').n, []); assert.equal(run('싼타페 2024').n.length, 1); assert.equal(run('싼타페').n.length, 1); assert.equal(run('그랜저 2012').n.length, 1); });
test('동력 필터', () => { for (const [p, ok] of [['E', 'E'], ['F', 'F'], ['L', 'LCN']]) { const r = search(IX, { q: '', brand: -1, pt: p }); assert.ok(r.cars.length); assert.ok(r.cars.every(x => ok.includes(x.pt))); } });
test('북미판 대응 가이드를 붙인 K5 하이브리드가 찾아지고, 가이드에 출처와 장 단추가 있다', () => {
  assert.ok(run('k5 하이브리드 2018').c.includes('기아 K5 하이브리드 (JF) 2016'));
  for (const [car, id, n] of [[90071, '8add36bda0', 29], [436, '907ddfc701', 31], [438, '1d2fc9b423', 30]]) { const g = D.cars.find(c => c[0] === car)[10]; assert.equal(g.length, 1); assert.deepEqual([g[0][1], g[0][3], g[0][6], g[0][7]], [id, n, 1, '기아 북미판']); assert.equal(D.jumps[id].length, 9); }
});
test('시트에 고전압 장치가 있는 차는 하이브리드로 나온다(own.json의 fix·join)', () => {
  const H = search(IX, { pt: 'H' }).cars, G = search(IX, { pt: 'G' }).cars, has = (L, id) => L.some(x => x.c[9].some(d => d[1] === id));
  for (const [q, id] of [['레니게이드', '6eee124022'], ['xl1', '81176999a4'], ['nsx', '2358f3a295'], ['포르쉐 스파이더', '70459d47b3'], ['푸조 3008', 'dc8f1ceca0'], ['푸조 5008', '4b8e8798af'], ['c5 aircross', '5b51a74a70']]) { assert.ok(has(H, id), q); assert.ok(!has(G, id), q); assert.ok(has(search(IX, { q: q + ' 하이브리드' }).cars, id), q); }
});
test('푸조 3008 하이브리드: 연식·사진·이름표가 시트에 나온 차체와 맞다', () => {
  const at = id => D.cars.find(c => c[9].concat(c[10]).some(d => d[1] === id)), A = at('dc8f1ceca0'), B = at('1a27bf9423'), P = at('3cb7516d92');
  assert.deepEqual([A[4], A[5], A[13], A[15]], [2023, 2024, '완전변경 전 차', '']); assert.deepEqual([B[4], B[5], B[13], B[15]], [2023, 0, '완전변경 뒤 차', '1e440e5e']);
  assert.deepEqual([P[9], P[10]].map(L => L.map(d => d[8])), [['완전변경 전 차'], ['완전변경 뒤 차']]); assert.equal(P[10][0][6], 1);
});
test('레니게이드 4xe는 한 줄로 나오고 새 판 시트가 먼저다', () => {
  const L = search(IX, { q: '레니게이드 하이브리드' }).cars.map(x => x.c); assert.equal(L.length, 1); assert.deepEqual(L[0][9].map(d => [d[1], d[8]]), [['6eee124022', '개정 02 · 새 판'], ['b94a1e14ea', '개정 01 · 옛 판']]);
  for (const [a, b] of Object.entries(D.moved)) { assert.ok(!D.cars.some(c => c[0] === +a), a); assert.ok(D.cars.some(c => c[0] === b), a); } assert.equal(D.moved[1407], L[0][0]);
});
test('유럽 문서는 저장소 사본이거나 Euro Rescue 원본 주소다', () => { let n = 0; for (const c of D.cars) for (const d of [...c[9], ...c[10]]) { assert.match(d[1], d.length > 3 ? /^[0-9a-f]{10}$/ : /^[a-z]{2}\/[0-9a-f-]{36}-[0-9a-f]{64}\.pdf$/i); n++; } assert.ok(n > 3000); });
test('모든 브랜드가 한글 이름을 가진다', () => assert.deepEqual(D.brands.filter(b => !b[1]).map(b => b[0]), []));
test('일반차/트럭 토글: 가린 자료는 반드시 건수로 알려 준다', () => {
  const n = r => r.guides.length + r.cars.length;
  for (const o of [...D.brands.map((_, i) => ({ brand: i })), ...['볼보', '포터', '버스', '벤츠', '스카니아', '싼타페'].map(q => ({ q }))]) for (const big of [false, true]) {
    const all = search(IX, o), r = byKind(all, big); assert.equal(n(r) + r.other, n(r.swapped ? { guides: all.guides.filter(x => x.big !== big), cars: all.cars.filter(x => x.big !== big) } : all), JSON.stringify(o)); assert.equal(n(r) > 0, n(all) > 0, JSON.stringify(o)); if (r.swapped) assert.equal(n(r), n(all)); }
  assert.ok(byKind(search(IX, { q: '포터' }), true).swapped); assert.ok(byKind(search(IX, { q: '볼보' }), false).other > 0);
});
test('용어집에서 같은 원문이 서로 다른 한글로 두 번 정의되지 않았다', () => {
  const t = fs.readFileSync(new URL('../lib/glossary.js', import.meta.url), 'utf8').split('const T = `')[1].split('`;')[0], m = new Map();
  for (const l of t.split('\n')) { const [ko, ...s] = l.split('|').map(x => x.trim()); for (const x of s) { const k = key(x); assert.ok(!m.has(k) || m.get(k) === ko, `${x}: ${m.get(k)} / ${ko}`); m.set(k, ko); } }
  assert.equal(SECTIONS.length, 10);
});
