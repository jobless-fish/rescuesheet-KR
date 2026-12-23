// PDF의 글자 위치를 뽑아 시트 이미지 옆에 t.json으로 둔다. 화면에서 이 위치에 한글을 겹친다.
// 사용법: node scripts/text.mjs <PDF 폴더> <시트 폴더> <render.py 기록 파일> [나눌 수] [순번]
import fs from 'node:fs';
import { toLines } from '../lib/blocks.js';
console.warn = () => {}; const log = console.log; console.log = () => {};
const pdf = await import('../vendor/pdf.min.mjs'); console.log = log;
const root = new URL('../', import.meta.url), at = p => new URL(p, root);
pdf.GlobalWorkerOptions.workerSrc = at('vendor/pdf.worker.min.mjs').href;
const [src, out, list, of = 1, nth = 0] = process.argv.slice(2), R = JSON.parse(fs.readFileSync(list)); let ok = 0, bad = [];
const J = Object.entries(R).filter(([, r]) => r.id).filter((_, i) => i % of === +nth);
for (const [f, r] of J) {
  const to = `${out}/${r.id}/t.json`; if (fs.existsSync(to)) { ok++; continue; }
  try {
    const d = await pdf.getDocument({ data: new Uint8Array(fs.readFileSync(`${src}/${f}`)), verbosity: 0, useSystemFonts: true, standardFontDataUrl: at('vendor/standard_fonts/').pathname, cMapUrl: at('vendor/cmaps/').pathname, cMapPacked: true }).promise, P = [];
    for (let i = 1; i <= d.numPages; i++) {
      const p = await d.getPage(i), [x0, y0, x1, y1] = p.view, n = v => Math.round(v * 10) / 10;
      const L = toLines((await p.getTextContent()).items).map(l => [n(l.x - x0), n(l.y - y0), n(l.w), n(l.h), l.s.trim()]);
      P.push([n(x1 - x0), n(y1 - y0), p.rotate ? 1 : 0, L]); p.cleanup();
    }
    await d.destroy(); fs.writeFileSync(to, JSON.stringify(P)); ok++;
  } catch (e) { bad.push([f, String(e.message).slice(0, 80)]); }
}
console.log(`글자 위치 ${ok}/${J.length} · 실패 ${bad.length}`, bad.slice(0, 5));
