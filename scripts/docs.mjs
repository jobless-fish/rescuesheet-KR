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
const foot = s => /(idno|versionno|versiondate)/.test(s) || /page\d(of|\/)?\d/.test(s);
for (const [f, r] of Object.entries(JSON.parse(fs.readFileSync(kr))).sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }))) {
  const m = /^([A-Za-z]\d+)_\d+\.pdf$/.exec(f); if (!r.id || !m) { console.log('건너뜀', f, r.error || ''); continue; }
  if (hold.includes(m[1])) { stat.보류++; continue; }
  const T = [], raw = [];
  try {
    const d = await pdf.getDocument({ data: new Uint8Array(fs.readFileSync(`${dir}/${f}`)), verbosity: 0, useSystemFonts: true, standardFontDataUrl: at('vendor/standard_fonts/').pathname, cMapUrl: at('vendor/cmaps/').pathname, cMapPacked: true }).promise;
    for (let i = 1; i <= Math.min(d.numPages, 120); i++) { const p = await d.getPage(i); const L = toLines((await p.getTextContent()).items); T.push(L.map(l => [key(l.s), l.s.length])); raw.push(L.map(l => l.s.trim().toLowerCase()).join('\n').slice(0, 1500)); p.cleanup(); } await d.destroy();
  } catch (e) { console.log('글자를 못 읽음', f, e.message.slice(0, 60)); }
  // 매뉴얼 앞쪽에 들어 있는 4쪽 안팎의 구조 시트가 시작하고 끝나는 쪽
  let start = 1, end = 0; const all = T.map(L => L.map(l => l[0]).join(''));
  for (let i = 0; i < Math.min(all.length, 14); i++) {
    const g = /page(\d)(of|\/)?(\d)/.exec(all[i]) || (/(idno|versionno|versiondate)/.test(all[i]) ? [0, '1'] : null);
    if (g && +g[1] >= 1 && i - +g[1] + 1 >= 0) { end = i; while (end + 1 < all.length && foot(all[end + 1])) end++; start = i - +g[1] + 2; end++; if (end - start < 2 || end - start > 7 || start > 8) { start = 1; end = 0; } break; }
  }
  // 장 제목이 처음 나오는 쪽. 차례처럼 제목이 여럿 모인 쪽은 건너뛴다.
  const J = new Map(), pages = T.map(L => new Set(L.flatMap(([k, n]) => n < 60 ? SECTIONS_KO.flatMap(([, , re], s) => s && re.test(k) ? [s] : []) : [])));
  pages.forEach((S, i) => { if (i + 1 > end && S.size < (i < 3 ? 2 : 4) && !/목차|차례|^contents$|^index$|·····/m.test(raw[i])) for (const s of S) if (!J.has(s)) J.set(s, i + 1); });
  const jumps = [...J].sort((a, b) => a[0] - b[0]);
  (out[m[1]] ??= []).push([r.id, r.n, Math.round(r.size / 1000), ratio(r.r[0]), end ? start : 0, end, jumps, tongue(raw.join(''))]);
  stat.전체++; if (end) stat.시트++; if (jumps.length > 1) stat.바로가기++;
}
save('sources/manuals.json', out); console.log('국내 매뉴얼', Object.keys(out).length, stat);
