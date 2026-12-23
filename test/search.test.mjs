// 실행: node --test
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { prepare, search, byKind } from '../lib/search.js';
import { DICT, SECTIONS } from '../lib/glossary.js';
import { key, match, toBlocks, toLines } from '../lib/blocks.js';
const D = JSON.parse(fs.readFileSync(new URL('../data/index.json', import.meta.url))), IX = prepare(D);
const run = (q, o = {}) => { const r = search(IX, { q, brand: -1, pt: '', ...o }); return { g: r.guides.map(x => x.c[0] + ' ' + x.c[1] + ' ' + x.c[2]), n: r.none.map(x => x.c[1]), c: r.cars.map(x => D.brands[x.c[1]][1] + ' ' + (x.c[3] || x.c[2]) + ' ' + x.c[4]) }; };
const top = (q, where, want) => test(`"${q}" 검색의 첫 ${where === 'g' ? '국내 자료' : where === 'c' ? '유럽 시트' : '자료 없음'}: ${want}`, () => { const r = run(q)[where]; assert.ok(r.length, '결과 없음'); assert.match(r[0], want); });

top('아이오닉5', 'g', /아이오닉 5 NE/); top('아이오닉 5', 'g', /아이오닉 5 NE/); top('ioniq5', 'c', /아이오닉 5 \(NE/);
top('아이오닉5', 'c', /아이오닉 5 \(NE/); top('아이오닉5n', 'c', /아이오닉 5 N/); top('싼타페', 'c', /싼타페.*2024/); top('코나', 'c', /코나.*2023/);
top('ev6', 'g', /기아 EV6/); top('기아EV6', 'g', /기아 EV6/); top('이브이6', 'g', /기아 EV6/);
top('산타페 2019', 'c', /싼타페 \(TM\)/); top('싼타페 15년식', 'c', /싼타페 \(DM\)/); top('ㅅㅌㅍ', 'c', /싼타페/);
top('소렌토', 'c', /쏘렌토/); top('모닝', 'c', /모닝 \(JA\)/); top('k5', 'c', /K5/); top('qm6', 'c', /QM6/); top('SM6', 'c', /SM6/); top('스타렉스', 'c', /그랜드 스타렉스/);
top('토레스', 'g', /토레스 EVX/); top('티볼리', 'c', /티볼리/); top('캐스퍼', 'g', /캐스퍼 일렉트릭/); top('포터', 'g', /포터 2 일렉트릭/);
top('모델3', 'c', /테슬라 모델 3/); top('모델 y', 'g', /모델 Y/); top('테슬라 모델 3', 'g', /모델 3/);
top('벤츠 e클래스', 'c', /E클래스/); top('벤츠E클래스', 'c', /E클래스/); top('e300', 'c', /E클래스/); top('520d', 'c', /5시리즈/); top('glc300', 'c', /GLC/); top('bmw i4', 'c', /i4/);
top('푸조 2008', 'c', /푸조 2008/); top('citroen c4', 'c', /시트로엥 C4/); top('프리우스', 'c', /프리우스/); top('rav4', 'c', /라브4/); top('전기버스', 'g', /./);
top('그랜저', 'n', /그랜저/); top('쏘나타', 'n', /쏘나타/); top('모하비', 'n', /모하비/); top('ㄱㄹㅈ', 'n', /그랜저/); top('포터', 'n', /포터 2 디젤/); top('트레일블레이저', 'n', /트레일블레이저/);

test('연식이 맞지 않는 세대는 나오지 않는다', () => { const r = run('싼타페 2010').c; assert.deepEqual(r, ['현대 싼타페 (CM) 2006']); });
test('"자료 없음"으로 안내하는 이름이 실제로는 있지 않은지', () => {
  for (const q of ['g90', 'eq900', 'k3', 'k7', 'k9', '모하비', '베뉴', '엑센트', '체어맨', 'sm5', 'sm7', '다마스', '라보', '이쿼녹스', '타스만', '포르테', '트래버스'])
    { const r = run(q); const own = r.c.filter(x => /^(현대|기아|제네시스|쌍용|르노|쉐보레)/.test(x)); assert.deepEqual([r.g.filter(x => !/공통/.test(x)), own], [[], []], q); assert.ok(r.n.length, q + ' 안내 누락'); }
});
test('자료를 찾지 못한 차종도 연식을 따진다', () => { assert.deepEqual(run('싼타페 2019').n, []); assert.equal(run('싼타페 2024').n.length, 1); assert.equal(run('싼타페').n.length, 1); assert.equal(run('그랜저 2012').n.length, 1); });
test('동력 필터', () => { for (const [p, ok] of [['E', 'E'], ['F', 'F'], ['L', 'LCN']]) { const r = search(IX, { q: '', brand: -1, pt: p }); assert.ok(r.cars.length); assert.ok(r.cars.every(x => ok.includes(x.pt))); } });
test('유럽 문서는 저장소 사본이거나 Euro Rescue 원본 주소다', () => { let n = 0; for (const c of D.cars) for (const d of [...c[9], ...c[10]]) { assert.match(d[1], d.length > 3 ? /^[0-9a-f]{10}$/ : /^[a-z]{2}\/[0-9a-f-]{36}-[0-9a-f]{64}\.pdf$/i); n++; } assert.ok(n > 3000); });
test('모든 브랜드가 한글 이름을 가진다', () => assert.deepEqual(D.brands.filter(b => !b[1]).map(b => b[0]), []));
test('일반차/트럭 토글: 가린 자료는 반드시 건수로 알려 준다', () => {
  const n = r => r.guides.length + r.cars.length;
  for (const o of [...D.brands.map((_, i) => ({ brand: i })), ...['볼보', '포터', '버스', '벤츠', '스카니아', '싼타페'].map(q => ({ q }))]) for (const big of [false, true]) {
    const all = search(IX, o), r = byKind(all, big); assert.equal(n(r) + r.other, n(r.swapped ? { guides: all.guides.filter(x => x.big !== big), cars: all.cars.filter(x => x.big !== big) } : all), JSON.stringify(o)); assert.equal(n(r) > 0, n(all) > 0, JSON.stringify(o)); if (r.swapped) assert.equal(n(r), n(all)); }
  assert.ok(byKind(search(IX, { q: '포터' }), true).swapped); assert.ok(byKind(search(IX, { q: '볼보' }), false).other > 0);
});
test('용어집은 정확히 같은 문구만 바꾼다', () => {
  const L = s => [[{ s, x: 0, y: 0, w: 1, h: 1 }]];
  assert.equal(match(L('Airbag'), DICT)[0].ko, '에어백'); assert.equal(match(L('① Disconnect the negative(-) terminal'), DICT)[0].ko, '음극(−) 단자를 분리한다');
  for (const s of ['Do not disconnect the negative(-) terminal', 'No airbag', 'Airbag 2', 'Not battery', 'Never use water to extinguish the fire']) assert.equal(match(L(s), DICT).length, 0, s);
  assert.notEqual(DICT.get(key('OK')), DICT.get(key('Not OK'))); assert.notEqual(DICT.get(key('Disconnect the positive(+) terminal')), DICT.get(key('Disconnect the negative(-) terminal')));
});
test('문장이 여러 줄이나 여러 칸으로 나뉘면 일부만 바꾸지 않는다', () => {
  const at = (s, x, y) => ({ str: s, transform: [10, 0, 0, 10, x, y], width: s.length * 5, height: 10 });
  const ko = items => match(toBlocks(toLines(items)), DICT).map(h => h.ko);
  assert.deepEqual(ko([at('Do not', 50, 100), at('disconnect the negative(-) terminal', 50, 88)]), []);
  assert.deepEqual(ko([at('Disconnect the negative(-) terminal', 50, 100), at('only after 10 minutes', 50, 88)]), []);
  assert.deepEqual(ko([at('Never', 20, 100), at('Disconnect the negative(-) terminal', 54, 100)]), []);
  assert.deepEqual(ko([at('Disconnect the', 50, 100), at('negative(-) terminal', 50, 88)]), ['음극(−) 단자를 분리한다']);
  assert.deepEqual(ko([at('6.', 50, 100), at('In case of fire', 90, 100)]), ['6. 화재 시']);
});
test('용어집에서 같은 원문이 서로 다른 한글로 두 번 정의되지 않았다', () => {
  const t = fs.readFileSync(new URL('../lib/glossary.js', import.meta.url), 'utf8').split('const T = `')[1].split('`;')[0], m = new Map();
  for (const l of t.split('\n')) { const [ko, ...s] = l.split('|').map(x => x.trim()); for (const x of s) { const k = key(x); assert.ok(!m.has(k) || m.get(k) === ko, `${x}: ${m.get(k)} / ${ko}`); m.set(k, ko); } }
  assert.equal(SECTIONS.length, 10);
});
