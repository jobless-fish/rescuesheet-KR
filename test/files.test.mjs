// 목록이 가리키는 시트·사진·로고 파일이 실제로 있는지, 보류한 자료가 섞이지 않았는지 확인한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const at = p => new URL('../' + p, import.meta.url), D = JSON.parse(fs.readFileSync(at('data/index.json')));
const hold = fs.readFileSync(at('sources/hold.txt'), 'utf8').split('\n').filter(l => l[0] !== '#').flatMap(l => l.split(/\s+/)).filter(Boolean);
const sheets = D.cars.flatMap(c => c[9]), copies = sheets.filter(d => d.length > 3), manuals = D.guides.flatMap(g => g[6].flatMap(i => i[5]));
const whole = (id, n) => { for (let i = 1; i <= n; i++) { const s = fs.statSync(at(`sheets/${id}/${i}.webp`), { throwIfNoEntry: false }); assert.ok(s?.size > 500, `${id} ${i}쪽 없음`); } };

test('유럽 시트: 쪽 이미지와 글자 위치가 모두 있다', () => { for (const [, id, , n] of copies) { whole(id, n); assert.equal(JSON.parse(fs.readFileSync(at(`sheets/${id}/t.json`))).length, n, id); } });
test('유럽 시트: 보류한 자료 말고는 전부 사본이 있다', () => { const left = sheets.filter(d => d.length < 4).map(d => d[1]); assert.ok(left.every(p => hold.some(h => p.startsWith(h))), left.join()); });
test('국내 매뉴얼: 쪽 이미지가 모두 있고 시작 쪽이 범위 안이다', () => { assert.ok(manuals.length > 50); for (const [id, n, , , a, b, J] of manuals) { whole(id, n); assert.ok(a >= 0 && a <= n && b <= n && a <= Math.max(b, a)); assert.ok(J.every(([, p]) => p >= 1 && p <= n)); } });
test('보류한 국내 자료는 목록에 파일이 없다', () => { for (const g of D.guides) for (const i of g[6]) if (hold.includes(i[4])) assert.equal(i[5].length, 0, i[4]); });
test('로고와 차 사진이 모두 있다', () => { for (const b of D.brands) { assert.ok(b[3], b[0]); fs.accessSync(at('img/logo/' + b[3])); } for (const h of [...D.cars.map(c => c[15]), ...D.guides.map(g => g[7])]) if (h) fs.accessSync(at(`img/car/${h}.webp`)); });
test('같은 자리에 어두운 화면용 로고도 있다', () => { for (const b of D.brands) fs.accessSync(at('img/logo/' + b[3].replace('.', '-d.'))); });
test('국내 자료의 언어 표시: 영문 자료를 한국어로 적지 않는다', () => { for (const g of D.guides) for (const i of g[6]) if (i[5].length) { assert.ok(['KO', 'EN'].includes(i[3]), i[4]); if (/영문|_EN\b/.test(i[1])) assert.equal(i[3], 'EN', i[1]); if (/국문|한글/.test(i[1])) assert.equal(i[3], 'KO', i[1]); } });
test('장 바로가기: 구조 시트 뒤에 있고, 화재·침수를 빼면 장 순서와 쪽 순서가 같다', () => { for (const [id, , , , , end, J] of manuals) { assert.ok(J.every(([, p]) => p > end), id); const L = J.filter(([s]) => s !== 6 && s !== 7).map(([, p]) => p); assert.deepEqual(L, [...L].sort((a, b) => a - b), id); } });
