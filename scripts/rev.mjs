// 시트마다 판 번호를 매겨 data/rev.json에 적는다. 앱은 저장할 때의 번호와 견주어, 바뀐 시트만 새로 받는다.
// "쪽 그림.한글 자료" 꼴이다. 쪽 그림은 양이 많아(900MB) 내용 대신 파일 크기로 가린다.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const dir = new URL('../sheets/', import.meta.url), cut = h => h.digest('hex').slice(0, 5);
export function revs() {
  const out = {};
  for (const id of fs.readdirSync(dir).sort()) {
    const page = createHash('sha1'), ko = createHash('sha1');
    for (const f of fs.readdirSync(new URL(id + '/', dir)).sort()) {
      const u = new URL(`${id}/${f}`, dir);
      if (/^\d+\.webp$/.test(f)) page.update(`${f}:${fs.statSync(u).size};`); else ko.update(f).update(fs.readFileSync(u));
    }
    out[id] = `${cut(page)}.${cut(ko)}`;
  }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const r = revs(); fs.writeFileSync(new URL('../data/rev.json', import.meta.url), JSON.stringify(r)); console.log(`시트 판 번호 ${Object.keys(r).length}건`); }
