// data/index.json 생성기.  사용법: node scripts/build-data.mjs [미리 받은 폴더]
// 폴더를 주지 않으면 Euro Rescue 공개 목록을 한 번 내려받는다(원본 웹앱 첫 접속과 같은 요청 2건).
// 시트 이미지와 사진은 저장소에 담긴 사본(sheets/, img/)을 쓴다. 원본 주소와 사본의 짝은 sources/docs.json에 있다.
import fs from 'node:fs/promises';
const root = new URL('..', import.meta.url), cache = process.argv[2];
const read = p => fs.readFile(new URL(p, root), 'utf8');

async function pull(coll, query) {
  if (cache) return JSON.parse(await fs.readFile(`${cache}/${coll}.json`, 'utf8')).Documents;
  const r = await fetch(`https://api.rescue.euroncap.com/euro-rescue/${coll}`, {
    method: 'POST', body: JSON.stringify({ query, parameters: [] }),
    headers: { 'content-type': 'application/query+json', 'x-ms-documentdb-isquery': 'True', 'x-ms-max-item-count': '-1',
      'x-ms-documentdb-query-enablecrosspartition': 'True', 'x-ms-version': '2018-12-31', 'x-ms-date': new Date().toUTCString().toLowerCase() } });
  if (!r.ok) throw new Error(`${coll}: HTTP ${r.status}`);
  return (await r.json()).Documents;
}
const list = async p => new Set(await fs.readdir(new URL(p, root)).catch(() => []));
// 원본 경로 → [사본 이름, 쪽수, 용량KB, 첫 쪽 세로/가로 비율]. 매뉴얼은 자료 번호 → [[사본 이름, 쪽수, KB, 비율, 시트 첫 쪽, 끝 쪽, [[장, 쪽], …]], …]
// 대응 가이드의 쪽 이미지는 guides 가지의 pages/에 있고, 짝은 sources/guide-docs.json에 있다.
// 가이드의 장 단추가 갈 곳: 사본 이름 → [[장, 쪽, 쪽 안의 높이(없으면 맨 위)], …]. 목차 쪽이 아니라 그 장이 시작하는 쪽이다. 국내 매뉴얼은 여기 적힌 것만 바꾼다.
const jumps = JSON.parse(await read('sources/jumps.json'));
const copies = { ...JSON.parse(await read('sources/docs.json')), ...JSON.parse(await read('sources/guide-docs.json')) }, manuals = JSON.parse(await read('sources/manuals.json'));
const logos = await list('img/logo/'), pics = await list('img/car/'), miss = new Set();
const models = await pull('models', 'SELECT * FROM models');
if (models.length < 700) throw new Error(`모델이 ${models.length}개뿐입니다. 목록이 잘린 것 같아 중단합니다.`);

const sec = {}; let cur;
for (const l of (await read('sources/names.txt')).split('\n')) {
  if (!l.trim() || l[0] === '#') continue;
  const h = /^\[(.+)\]$/.exec(l); if (h) { cur = sec[h[1]] = []; continue; }
  cur.push(l.split(/ \| ?/).map(s => s.trim()));
}
const brandKo = new Map(sec['브랜드'].map(([e, k, a = '']) => [e, [k, a]]));
const words = sec['낱말'].map(([e, k, a = '']) => [e, k, a]).sort((a, b) => b[0].length - a[0].length);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordRe = words.map(([e, k, a]) => [new RegExp(`(?<![\\p{L}\\p{N}])${esc(e)}(?![\\p{L}\\p{N}])`, 'giu'), k, a]);
// 국내명 규칙의 정규식에는 | 가 들어 있으므로 앞에서부터가 아니라 괄호를 고려해 다시 읽는다.
const kr = (await read('sources/names.txt')).split('[국내명]')[1].split('[자료 없음]')[0].split('\n').filter(l => l.trim() && l[0] !== '#')
  .map(l => { const m = /^(.+?) \| (.+) \| (\*|\d{4}) \| (.+?)(?: \| (.*))?$/.exec(l); if (!m) throw new Error('국내명 줄 오류: ' + l); return { b: m[1], re: new RegExp(m[2]), y: m[3], ko: m[4], al: m[5] || '', n: 0 }; });

const BODY = { SUV: 'SUV', Hatchback: '해치백', Sedan: '세단', Stationwagon: '왜건', MPV: 'MPV', 'Coupé': '쿠페', Van: '밴', Cabrio: '오픈카', Truck: '트럭', 'Pick-up': '픽업', Bus: '버스', Roadster: '로드스터' };
const PT = { 'Gasoline/Diesel': 'G', Electric: 'E', Hybrid: 'H', CNG: 'C', LPG: 'L', LNG: 'N', FCEV: 'F' };
const LANG = ['EN', 'DE', 'FR', 'ES', 'IT', 'NL'];
const NOTE = [[/^(TUCSON|Tucson)/, 2020], [/^Sportage/, 2020]];
// 원본 서버의 파일을 읽을 수 없는 문서. 다음 순서의 언어판을 쓴다
const BROKEN = ['en/d5f1d6a8-760d-43ac-b5f7-0212adf5de2e', // 테슬라 모델 Y 2025 영어 가이드(파일이 깨져 있음)
  'en/07434770-1ad4-4ba2-960f-464144c91a55']; // 현대 아이오닉 5 N 영어 시트(암호로 잠겨 안내 쪽만 나옴)
const base = 'https://api.rescue.euroncap.com/euro-rescue/rescue-documents/';

// 유럽 목록에 없거나 유럽 목록보다 새 판인 시트(sources/own.json). add는 차를 더하고, more는 이미 있는 차에 문서를 더하고, swap은 그 차의 옛 문서(old, 원본 경로의 앞부분)를 새 판으로 바꾼다.
// 유럽 목록에 다른 판이 새로 올라오면 old와 경로가 달라 그대로 남으므로, 둘을 견주어 own.json에서 지우면 된다.
const own = JSON.parse(await read('sources/own.json')), OWN = new Map();
const mine = o => { const p = 'own/' + o.doc[0]; copies[p] = o.doc; OWN.set(o.doc[0], o.src || 1); return { type: o.guide ? 'Rescue Guide' : 'Rescue Sheet', language: o.lang, url: base + p, timestamp: Date.UTC(o.ym / 100 | 0, o.ym % 100 - 1, 15) / 1000 }; };
for (const o of own.add) {
  let m = models.find(m => m.make_name === o.make && m.name.trim() === o.model); if (!m) models.push(m = { make_name: o.make, name: o.model, variants: [] });
  m.variants.push({ id: o.id, name: o.name, body_type: o.body, doors: o.doors, powertrain: o.pt, build_year_from: String(o.from), build_year_until: o.until, picture_url: `${o.pic}.webp`, note: o.note, documents: [mine(o)] });
}
for (const o of own.more) { const v = models.flatMap(m => m.variants).find(v => +v.id === o.car); if (!v) throw new Error('own.json: 없는 차 번호 ' + o.car); v.documents.push(mine(o)); } // guide가 1이면 대응 가이드
for (const o of own.swap) {
  const v = models.flatMap(m => m.variants).find(v => +v.id === o.car); if (!v) throw new Error('own.json: 없는 차 번호 ' + o.car);
  const n = v.documents.length; v.documents = v.documents.filter(k => !k.url.startsWith(base + o.old)); if (v.documents.length === n) console.warn('own.json: 바꿀 옛 판이 없음', o.car, o.old); v.documents.push(mine(o));
}
// 유럽 목록의 동력원·연식·사진이 시트와 다른 차(fix)를 바로잡고, 같은 차를 둘로 나누어 올린 것(join)을 하나로 합친다. doc·docs는 근거로 삼은 시트의 원본 경로 앞부분이고, 그 시트가 바뀌면 다시 살피라고 알린다.
const variant = id => { const m = models.find(m => m.variants.some(v => +v.id === id)); if (!m) throw new Error('own.json: 없는 차 번호 ' + id); return [m.variants.find(v => +v.id === id), m]; };
for (const o of own.fix) {
  const [v] = variant(o.car);
  if (!v.documents.some(k => k.url.startsWith(base + o.doc))) console.warn('own.json: 고친 근거로 삼은 시트가 바뀜', o.car, o.doc);
  for (const [k, f] of [['pt', 'powertrain'], ['from', 'build_year_from'], ['until', 'build_year_until']]) if (k in o) {
    if (String(v[f]) === String(o[k])) console.warn('own.json: 유럽 목록이 이미 고쳐짐(fix에서 그 값을 지워도 됨)', o.car, k);
    v[f] = String(o[k]);
  }
  if ('pic' in o) v.picture_url = o.pic && `${o.pic}.webp`;
  if (o.note) v.note = o.note;
  for (const [p, t] of o.label || []) { const k = v.documents.find(k => k.url.startsWith(base + p)); if (k) k.edition = t; else console.warn('own.json: 이름표를 붙일 문서가 없음', o.car, p); }
}
const moved = {}; // 합쳐서 없어진 차 번호 → 남은 차 번호. 예전 주소와 즐겨찾기가 끊기지 않게 앱이 쓴다
for (const o of own.join) {
  const [v] = variant(o.car), [w, m] = variant(o.from);
  v.documents.push(...w.documents); m.variants = m.variants.filter(x => x !== w); moved[o.from] = o.car;
  const L = v.documents.filter(k => k.type === 'Rescue Sheet' && k.language === o.lang), hit = o.docs.map(([p]) => L.find(k => k.url.startsWith(base + p)));
  if (hit.includes(undefined) || hit.length !== L.length) console.warn('own.json: 합친 차의 시트가 바뀌어 판 표시를 붙이지 않음', o.car); else hit.forEach((k, i) => { k.rank = i; k.edition = o.docs[i][1]; });
}

// 언어는 영어 → 독일어 → 프랑스어 → 스페인어 순으로 있는 것 하나. 같은 언어 문서가 여럿이면 최신순으로 모두 담는다. 합친 차(join)는 own.json에 적은 판 순서를 따른다.
function pick(docs, type) {
  const d = docs.filter(k => k.type === type && !BROKEN.some(b => k.url.includes(b)));
  const lang = LANG.find(l => d.some(k => k.language === l)) ?? d[0]?.language;
  const seen = new Set();
  return d.filter(k => k.language === lang).sort((a, b) => a.rank - b.rank || b.timestamp - a.timestamp)
    .filter(k => !seen.has(k.url) && seen.add(k.url)).map(k => {
      if (!k.url.startsWith(base)) throw new Error('예상 밖 문서 주소: ' + k.url);
      const p = k.url.slice(base.length), c = copies[p]; if (!c) miss.add(p); // 사본이 없으면 원본 경로를 남겨 원본 서버에서 바로 읽는다
      const ym = +new Date(k.timestamp * 1000).toISOString().slice(0, 7).replace('-', '');
      return c ? [lang, c[0], ym, ...c.slice(1), ...(k.edition ? [...[0, 0].slice(c.length - 4), k.edition] : OWN.has(c[0]) ? [...[0].slice(c.length - 4), OWN.get(c[0])] : [])] : [lang, p, ym];
    });
}
// 차종 묶음 제목. 한글 낱말로 바꿀 수 있으면 바꾼다.
const modelKo = m => { let t = m.name.trim(); for (const [re, k] of wordRe) t = t.replace(re, () => k); return t; };
const picOf = v => { const h = v.picture_url && /([0-9a-f]{8})[0-9a-f-]*\.\w+$/i.exec(v.picture_url)?.[1].toLowerCase(); return h && pics.has(h + '.webp') ? h : ''; };
const brands = [...new Set(models.filter(m => m.variants.length).map(m => m.make_name))].sort((a, b) => a.localeCompare(b));
const V = [];
for (const m of models) for (const v of m.variants) {
  const en = v.name.trim(), alias = new Set();
  if (!(v.body_type in BODY) || !(v.powertrain in PT)) throw new Error(`새 분류값: ${v.body_type} / ${v.powertrain}`);
  let ko = en, sold = 0, note = v.note || '';
  for (const [re, k, a] of wordRe) ko = ko.replace(re, () => { if (a) alias.add(a); return k; });
  const r = kr.find(r => r.b === m.make_name && r.re.test(en) && (r.y === '*' || r.y === v.build_year_from));
  if (r) { r.n++; if (r.al) alias.add(r.al); if (r.ko === '-') note = '국내 미판매'; else { ko = r.ko; sold = 1; } }
  if (['Hyundai', 'Kia'].includes(m.make_name) && NOTE.some(([re, y]) => re.test(en) && +v.build_year_from === y || re.test(en) && +v.build_year_from === y + 1)) note = '유럽형은 국내형보다 차체가 짧음';
  const mn = m.name.trim(); if (!en.toLowerCase().includes(mn.toLowerCase())) alias.add(mn);
  V.push([+v.id, brands.indexOf(m.make_name), en, ko === en ? '' : ko, +v.build_year_from, +(v.build_year_until || 0), BODY[v.body_type], +v.doors, PT[v.powertrain],
    pick(v.documents, 'Rescue Sheet'), pick(v.documents, 'Rescue Guide'), [...alias].join(' '), sold, note, modelKo(m), picOf(v)]);
}
const unused = kr.filter(r => !r.n); if (unused.length) console.warn('쓰이지 않은 국내명 규칙:', unused.map(r => r.b + ' ' + r.re.source + ' ' + r.y).join(', '));
const noKo = brands.filter(b => !brandKo.has(b)); if (noKo.length) console.warn('한글 이름이 없는 브랜드:', noKo.join(', '));

const src = new Map();
for (const x of JSON.parse(await read('sources/kotsa.json'))) src.set(String(x.id), ['K', x.title, x.date, 'K' + x.id]);
for (const x of JSON.parse(await read('sources/kfi.json'))) src.set(x.no, [x.no[0], x.title, x.date.replaceAll('.', '-'), x.no]);
const guides = (await read('sources/guides.txt')).split('\n').filter(l => l.trim() && l[0] !== '#').map(l => {
  const [b, name, code, pt, year, alias, ids] = l.split('|').map(s => s.trim());
  const items = ids.split(/\s+/).map(i => { if (!src.has(i)) throw new Error('없는 자료 번호 ' + i); const s = src.get(i); src.delete(i); return s; });
  return [b, name, code, pt, year, alias, items.map(([s, t, d, id]) => [s, t, d, /영문|_EN\b/.test(t) && !/국문|한글/.test(t) ? 'EN' : /국문|한글|번역/.test(t) || s !== 'K' || /^(현대|기아|제네시스|공통)/.test(b) ? 'KO' : '', id])];
}).filter(g => !/누리집/.test(g[1])); // 파일 없이 제조사 누리집 주소만 알려 주는 항목은 뺀다
if (src.size) throw new Error('정리표에서 빠진 자료: ' + [...src.keys()]);
const none = sec['자료 없음'].map(([b, n, a = '', y = 0]) => [b, n, a, +y]); // y: 이 연식부터 해당

// 국내 매뉴얼에 붙일 차 사진: 같은 브랜드에서 세대 코드가 같은 차, 동력까지 같으면 우선.
const shot = ([b, name, code, pt, years]) => {
  const T = V.filter(v => v[15] && b.split('·').some(x => (brandKo.get(brands[v[1]])?.[0] || '').startsWith(x))), c1 = code.split(' ')[0], y = +years.slice(0, 4) || 0;
  const hit = f => T.filter(f).sort((x, y) => (y[8] === pt) - (x[8] === pt) || y[4] - x[4])[0]?.[15];
  // 세대 코드가 없으면 이름·동력이 같고 출시 연도가 1년 안쪽인 차만 쓴다. 다른 세대 사진이 붙으면 현장에서 헷갈린다.
  const n = s => s.replace(/\s|하이브리드|전기차|일렉트릭/g, '').toLowerCase(), same = T.filter(v => v[8] === pt && n(v[3] || v[2]) === n(name));
  return code && hit(v => v[3].includes(`(${code})`)) || c1 && hit(v => v[3].includes(`(${c1})`)) || same.filter(v => y ? Math.abs(v[4] - y) < 2 : same.every(w => w[4] === v[4]))[0]?.[15] || '';
};
for (const g of guides) { g.push(shot(g)); for (const it of g[6]) { it[5] = manuals[it[4]] || []; it[3] = /국문|한글|번역/.test(it[1]) ? 'KO' : it[5][0]?.[7] || it[3] || 'KO'; for (const f of it[5]) { if (jumps[f[0]]) { f[6] = jumps[f[0]]; delete jumps[f[0]]; } f.splice(7, 1, +!!(await fs.stat(new URL(`sheets/${f[0]}/ko.json`, root)).catch(() => 0))); } } g[6].sort((a, b) => !a[5].length - !b[5].length || (a[3] !== 'KO') - (b[3] !== 'KO')); }
if (miss.size) console.warn(`사본이 없는 문서 ${miss.size}건`);
const out = { date: process.env.DATA_DATE || new Date().toLocaleDateString('sv', { timeZone: 'Asia/Seoul' }), base,
  brands: brands.map(b => { const f = b.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-'); return [b, ...(brandKo.get(b) ?? [b, '']), ['svg', 'webp'].map(e => `${f}.${e}`).find(x => logos.has(x)) || '']; }), cars: V, guides, none, moved, jumps };
await fs.writeFile(new URL('data/index.json', root), JSON.stringify(out));
console.log(`브랜드 ${brands.length} · 차종 ${V.length} · 시트 있음 ${V.filter(v => v[9].length).length} · 사진 ${V.filter(v => v[15]).length} · 국내 자료 ${guides.length}대 · 자료 없음 안내 ${none.length}`);
