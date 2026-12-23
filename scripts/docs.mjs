// render.py 기록을 sources/docs.json(유럽 시트)과 sources/manuals.json(국내 매뉴얼)으로 정리한다.
// 사용법: node scripts/docs.mjs <유럽 시트 기록.json> [<매뉴얼 기록.json> <매뉴얼 PDF 폴더>]
// 매뉴얼 파일 이름: <자료 번호>_<첨부 순서>.pdf (예: K2834_0.pdf, h17_0.pdf). 번호는 sources/guides.txt와 같다.
import fs from 'node:fs';
import { toLines, key } from '../lib/blocks.js';
import { SECTIONS_KO } from '../lib/glossary.js';
const root = new URL('../', import.meta.url), at = p => new URL(p, root), [eu, kr, dir] = process.argv.slice(2);
const save = (f, o) => fs.writeFileSync(at(f), '{\n' + Object.entries(o).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n');
const hold = fs.readFileSync(at('sources/hold.txt'), 'utf8').split('\n').filter(l => l[0] !== '#').flatMap(l => l.split(/\s+/)).filter(Boolean);
const ratio = r => Math.round(r * 100) / 100;

const docs = {};
for (const [f, r] of Object.entries(JSON.parse(fs.readFileSync(eu)))) if (r.id && !hold.some(h => f.replace('_', '/').startsWith(h))) docs[f.replace('_', '/')] = [r.id, r.n, Math.round(r.size / 1000), ratio(r.r[0])];
save('sources/docs.json', docs); console.log('유럽 시트', Object.keys(docs).length);
if (!kr) process.exit();

console.warn = () => {}; const log = console.log; console.log = () => {};
const pdf = await import('../vendor/pdf.min.mjs'); console.log = log;
pdf.GlobalWorkerOptions.workerSrc = at('vendor/pdf.worker.min.mjs').href;
const out = {}, stat = { 보류: 0, 시트: 0, 바로가기: 0, 전체: 0 };
// 본문 글자로 언어를 가린다. 제목에 적힌 언어가 틀리거나 없는 자료가 있다.
const tongue = t => { const k = (t.match(/[가-힣]/g) || []).length, e = (t.match(/[a-z]/g) || []).length; return k + e < 400 ? '' : k > e * .4 ? 'KO' : 'EN'; };
const foot = s => /(idno|versionno|versiondate)/.test(s) || /page\d(of|\/)?\d|\dof\d/.test(s);
for (const [f, r] of Object.entries(JSON.parse(fs.readFileSync(kr))).sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }))) {
  const m = /^([A-Za-z]\d+)_\d+\.pdf$/.exec(f); if (!r.id || !m) { console.log('건너뜀', f, r.error || ''); continue; }
  if (hold.includes(m[1])) { stat.보류++; continue; }
  const T = [], raw = [];
  try {
    const d = await pdf.getDocument({ data: new Uint8Array(fs.readFileSync(`${dir}/${f}`)), verbosity: 0, useSystemFonts: true, standardFontDataUrl: at('vendor/standard_fonts/').pathname, cMapUrl: at('vendor/cmaps/').pathname, cMapPacked: true }).promise;
    for (let i = 1; i <= Math.min(d.numPages, 120); i++) { const p = await d.getPage(i); const L = toLines((await p.getTextContent()).items); T.push(L.map(l => [key(l.s).replace(/^0(?=[1-9])/, ''), /[.,]$|(니다|시오|세요)$/.test(l.s.trim()) ? 99 : l.s.length])); raw.push(L.map(l => l.s.trim().toLowerCase()).join('\n').slice(0, 1500)); p.cleanup(); } await d.destroy();
  } catch (e) { console.log('글자를 못 읽음', f, e.message.slice(0, 60)); }
  // 매뉴얼 앞쪽에 들어 있는 4쪽 안팎의 구조 시트가 시작하고 끝나는 쪽
  let start = 1, end = 0; const all = T.map(L => L.map(l => l[0]).join(''));
  for (let i = 0; i < Math.min(all.length, 14); i++) {
    const g = /page(\d)(of|\/)?(\d)/.exec(all[i]) || (T[i].some(l => /^1of\d$/.test(l[0])) ? [0, '1'] : null) || (/(idno|versionno|versiondate)/.test(all[i]) ? [0, '1'] : null);
    if (g && +g[1] >= 1 && i - +g[1] + 1 >= 0) { end = i; while (end + 1 < all.length && foot(all[end + 1])) end++; start = i - +g[1] + 2; end++; if (end - start < 2 || end - start > 7 || start > 8) { start = 1; end = 0; } break; }
  }
  // 번호가 붙은 장 제목("4. 구조 작업")이 있는 쪽. 앞쪽에서 6·7장이 한 쪽에 모여 있으면 4쪽짜리 구조 시트의 마지막 쪽이다.
  const num = T.map(L => new Set(L.flatMap(([k, n]) => n < 40 ? SECTIONS_KO.flatMap(([, , re], s) => s && k.startsWith(String(s)) && re.test(k) ? [s] : []) : [])));
  const last = num.findIndex((S, i) => i > 2 && i < 10 && S.has(6) && S.has(7) && num[i - 2].has(1) && (num[i - 1].has(4) || num[i - 1].has(5)));
  if (last > 0) { start = last - 2; end = last + 1; }
  // 버스 매뉴얼: "긴급대응요약서"로 시작해 "소개/식별" 앞에서 끝난다.
  if (!end) { const a = T.findIndex((L, i) => i < 8 && L.some(([k]) => /^0?긴급대응요약서/.test(k)) && !/목 ?차/.test(raw[i])), b = T.findIndex((L, i) => i > a && L.some(([k]) => k === '소개식별')); if (a >= 0 && b > a && b - a < 11) { start = a + 1; end = b; } }
  // 장이 시작하는 쪽. 번호 붙은 제목을 먼저 쓰고, 없을 때만 번호 없는 제목을 쓴다. 표지와 차례, 제목이 여럿 모인 쪽은 건너뛴다.
  const J = new Map(), any = T.map(L => new Set(L.flatMap(([k, n]) => n < 40 ? SECTIONS_KO.flatMap(([, , re], s) => s && re.test(k) ? [s] : []) : [])));
  const use = i => i + 1 > end && (i || T.length < 7) && any[i].size < (i < 3 ? 2 : 4) && !/목 ?차|차 ?례|^contents$|^index$|·····/m.test(raw[i]) && !(i < 4 && raw[i].split('\n').filter(l => /^\d{1,2}$/.test(l)).length > 5);
  // 번호 붙은 제목은 네 장 넘게 있을 때만 믿는다. 여러 차종을 묶은 두꺼운 책은 장이 되풀이되므로 바로가기를 두지 않는다.
  const firm = new Set(num.flatMap((S, i) => use(i) ? [...S] : [])).size > 3;
  // 앞 장보다 앞쪽에서 찾은 제목은 잘못 읽은 것으로 보고 뒤에서 다시 찾는다. 없으면 두지 않는다. 화재·침수는 책마다 순서가 달라 서로 비교하지 않는다.
  const find = (P, s, from) => P.findIndex((S, i) => i + 1 >= from && use(i) && S.has(s) && (s === 10 || !any[i].has(10))) + 1;
  if (T.length <= 60) for (let s = 1; s < SECTIONS_KO.length; s++) {
    const from = Math.max(1, ...[...J].filter(([t]) => t < s && t !== 6 && t !== 7).map(([, p]) => p)), at = firm && find(num, s, from) || find(any, s, from);
    if (at) J.set(s, at);
  }
  const jumps = [...J].sort((a, b) => a[0] - b[0]);
  (out[m[1]] ??= []).push([r.id, r.n, Math.round(r.size / 1000), ratio(r.r[0]), end ? start : 0, end, jumps, tongue(raw.join(''))]);
  stat.전체++; if (end) stat.시트++; if (jumps.length > 1) stat.바로가기++;
}
save('sources/manuals.json', out); console.log('국내 매뉴얼', Object.keys(out).length, stat);
