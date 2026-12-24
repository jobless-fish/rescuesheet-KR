// 목록이 가리키는 시트·사진·로고 파일이 실제로 있는지, 보류한 자료가 섞이지 않았는지 확인한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { revs } from '../scripts/rev.mjs';
const at = p => new URL('../' + p, import.meta.url), D = JSON.parse(fs.readFileSync(at('data/index.json')));
const hold = fs.readFileSync(at('sources/hold.txt'), 'utf8').split('\n').filter(l => l[0] !== '#').flatMap(l => l.split(/\s+/)).filter(Boolean);
const sheets = D.cars.flatMap(c => c[9]), copies = sheets.filter(d => d.length > 3), manuals = D.guides.flatMap(g => g[6].flatMap(i => i[5]));
const whole = (id, n) => { for (let i = 1; i <= n; i++) { const s = fs.statSync(at(`sheets/${id}/${i}.webp`), { throwIfNoEntry: false }); assert.ok(s?.size > 500, `${id} ${i}쪽 없음`); } };

test('유럽 시트: 쪽 이미지와 한글 자료가 모두 있고, 한글 자료가 가리키는 조각 그림도 있다', () => { for (const [, id, , n] of copies) { whole(id, n); const K = JSON.parse(fs.readFileSync(at(`sheets/${id}/ko.json`))); assert.equal(K.p.length, n, id);
  K.p.forEach((p, i) => { if (p) { assert.equal(p.length, 5, id); if (p[4]) fs.accessSync(at(`sheets/${id}/p${i + 1}.webp`)); for (const [f, c, , , , L] of p[3]) { assert.ok(f > 0 && /^[0-9a-f]{6}$/.test(c) && L.length, id); } } }); for (const [s, pg, y] of K.j) assert.ok(s < 10 && pg >= 1 && pg <= n && y >= 0 && y <= 1, id); } });
test('대응 가이드: 모두 보관본을 가리킨다', () => { const G = D.cars.flatMap(c => c[10]); assert.ok(G.length > 1200); assert.deepEqual(G.filter(d => d.length < 4), []); });
test('글꼴에 한글 자료의 모든 글자가 들어 있다', () => { const have = new Set(fs.readFileSync(at('font/chars.txt'), 'utf8')), miss = new Set(); for (const [, id] of copies) for (const p of JSON.parse(fs.readFileSync(at(`sheets/${id}/ko.json`))).p) if (p) for (const t of p[3]) for (const l of t[5]) for (const c of l[2]) if (!have.has(c)) miss.add(c); assert.deepEqual([...miss], []); });
test('유럽 시트: 보류한 자료 말고는 전부 사본이 있다', () => { const left = sheets.filter(d => d.length < 4).map(d => d[1]); assert.ok(left.every(p => hold.some(h => p.startsWith(h))), left.join()); });
test('국내 매뉴얼: 쪽 이미지가 모두 있고 시작 쪽이 범위 안이다', () => { assert.ok(manuals.length > 50); for (const [id, n, , , a, b, J] of manuals) { whole(id, n); assert.ok(a >= 0 && a <= n && b <= n && a <= Math.max(b, a)); assert.ok(J.every(([, p]) => p >= 1 && p <= n)); } });
test('보류한 국내 자료는 목록에 파일이 없다', () => { for (const g of D.guides) for (const i of g[6]) if (hold.includes(i[4])) assert.equal(i[5].length, 0, i[4]); });
test('로고와 차 사진이 모두 있다', () => { for (const b of D.brands) { assert.ok(b[3], b[0]); fs.accessSync(at('img/logo/' + b[3])); } for (const h of [...D.cars.map(c => c[15]), ...D.guides.map(g => g[7])]) if (h) fs.accessSync(at(`img/car/${h}.webp`)); });
test('같은 자리에 어두운 화면용 로고도 있다', () => { for (const b of D.brands) fs.accessSync(at('img/logo/' + b[3].replace('.', '-d.'))); });
test('국내 자료의 언어 표시: 영문 자료를 한국어로 적지 않는다', () => { for (const g of D.guides) for (const i of g[6]) if (i[5].length) { assert.ok(['KO', 'EN'].includes(i[3]), i[4]); if (/영문|_EN\b/.test(i[1])) assert.equal(i[3], 'EN', i[1]); if (/국문|한글/.test(i[1])) assert.equal(i[3], 'KO', i[1]); } });
test('장 바로가기: 구조 시트 뒤에 있고, 화재·침수를 빼면 장 순서와 쪽 순서가 같다', () => { for (const [id, , , , , end, J] of manuals) { assert.ok(J.every(([, p]) => p > end), id); const L = J.filter(([s]) => s !== 6 && s !== 7).map(([, p]) => p); assert.deepEqual(L, [...L].sort((a, b) => a - b), id); } });
test('대응 가이드의 장 단추: 장 순서와 쪽 순서가 같고, 목차 한 쪽에 몰려 있지 않다', () => { const N = new Map(D.cars.flatMap(c => c[10]).map(d => [d[1], d[3]]));
  for (const [id, J] of Object.entries(D.jumps)) { assert.ok(N.has(id), id); const p = J.map(j => j[1]); assert.ok(p.every(x => x > 2 && x <= N.get(id)), id); assert.deepEqual(p, [...p].sort((a, b) => a - b), id); assert.ok(N.get(id) < 13 || new Set(p).size > J.length / 2 && p.filter(x => x === p[0]).length < 3, id); }
  const togg = D.cars.flatMap(c => c[1] !== undefined && /T10F/.test(c.join()) ? c[10] : [])[0]; assert.deepEqual(D.jumps[togg[1]].map(j => j[1]), [4, 6, 10, 14, 21, 27, 29, 30, 32, 33]); });
test('시트 판 번호가 지금 파일과 맞는다(다르면 node scripts/rev.mjs)', () => { const a = JSON.parse(fs.readFileSync(at('data/rev.json'))), b = revs(); assert.deepEqual(Object.keys(b).filter(k => a[k] !== b[k]), []); assert.equal(Object.keys(a).length, Object.keys(b).length); });
test('기기에 담을 앱 파일이 모두 있고, 앱이 쓰는 모듈이 빠지지 않았다', () => { const sw = fs.readFileSync(at('sw.js'), 'utf8'), F = [...sw.match(/const FILES = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]); new Function(sw); // 문법 오류가 있으면 업데이트가 통째로 막힌다
  for (const f of F) if (f !== './') fs.accessSync(at(f));
  const seen = new Set(), go = f => { if (seen.has(f)) return; seen.add(f); assert.ok(F.includes(f), f); for (const m of fs.readFileSync(at(f), 'utf8').matchAll(/(?:from |import\()'(\.[^']+\.js)'/g)) go(new URL(m[1], 'x://x/' + f).pathname.slice(1)); }; go('app.js'); assert.ok(seen.size > 6); for (const f of sw.match(/const FIXED = \{([^}]*)\}/)[1].matchAll(/'([^']+)': \d/g)) fs.accessSync(at(f[1])); });

test('한글 자료에 장 제목이 있으면 목차에도 그 장이 있다', () => {
  const { rules, hidden } = JSON.parse(fs.readFileSync(at('sources/chapters.json'))), R = rules.map(r => new RegExp(`^(?:${r})$`)), miss = [];
  const chapter = t => { const m = /^\s*0?(\d\d?)\s*(?:장\s|[.)]|\s)\s*(\D.*)$/.exec(t); if (!m || t.length > 60) return -1; const s = m[2].replace(/\(계속\)|[\s⏎/·,()~–-]+/g, '').replace(/\.+$/, ''), i = R.findIndex(r => r.test(s)); return +m[1] === i + 1 || i > 2 && +m[1] === i ? i : -1; };
  assert.deepEqual(['7. 물에 잠긴 경우', '6. 침수 시', '5. 액체 / 고체 / 기체 에너지 저장장치', '3.직접 위험 제거 / 안전 규정', '1. 차량 화재', '6 화재 시 … 32', '2. 바퀴 고정', '3. 직접 위험을 제거한다: 시동 끄기'].map(chapter), [6, 6, 4, 2, -1, -1, -1, -1]);
  for (const [, id] of [...copies, ...manuals]) { let K; try { K = JSON.parse(fs.readFileSync(at(`sheets/${id}/ko.json`))); } catch { continue; } if (K.p.length > 8) continue; // 두꺼운 매뉴얼은 차례와 참조가 섞여 있어 뺀다
    const J = new Set(K.j.map(x => x[0])); for (const p of K.p) for (const b of (p && p[3]) || []) { const c = b[4] ? -1 : chapter(b[5].map(l => l[2]).join(' ')); if (c >= 0 && !J.has(c) && !hidden[id]?.includes(c)) miss.push(`${id} ${c + 1}장`); } }
  assert.deepEqual(miss, [], '`python3 scripts/chapters.py sheets`와 `node scripts/rev.mjs`를 돌리세요');
});
