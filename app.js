import { prepare, search } from './lib/search.js';
import { icon, diamond, PT, LEGEND } from './lib/icons.js';

const $ = i => document.getElementById(i);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('rs.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('rs.' + k, JSON.stringify(v)); } catch { /* 저장이 막힌 환경 */ } } };
const framed = window.top !== window.self; // 다른 페이지 안에 끼워진 미리보기
const LANG = { EN: '영어', DE: '독일어', FR: '프랑스어', ES: '스페인어', KO: '한국어' };
const lang = l => LANG[l] ?? '기타 언어';
const st = { q: '', pt: '', brand: -1, big: false, max: 40 };
let D, IX, scrollY0 = 0, inApp = false;

export const legendHtml = () => '<div class="lg">' + LEGEND.map(([t, l]) => `<h2>${t}</h2><ul>` + l.map(([i, n, d]) => `<li>${icon(i)}<span><b>${n}</b>${d ? `<small>${d}</small>` : ''}</span></li>`).join('') + '</ul>').join('')
  + '<p class="tip">ISO 17840 기호를 단순화해 그렸습니다. 2015년 전후의 옛 시트는 모양과 색이 조금 다를 수 있습니다.</p></div>';
export function openLegend() {
  const d = $('legend');
  d.innerHTML = `<div class="dbar"><b>그림기호표</b><button type="button" id="closeLg">닫기</button></div>${legendHtml()}`;
  $('closeLg').onclick = () => d.close();
  d.onclick = e => { if (e.target === d) d.close(); };
  d.showModal();
}

const years = (a, b) => b && b < 9999 ? (a === b ? `${a}년식` : `${a}~${b}년식`) : a ? `${a}년식부터` : '';
const guideYear = y => { if (!y.includes('~')) return y; const [a, b] = y.split('~'); return a ? years(+a, +b || 0) : `${b}년식까지`; };
const ym = n => `${n / 100 | 0}.${String(n % 100).padStart(2, '0')}`;
const bname = i => D.brands[i][1] || D.brands[i][0];
const logo = i => { const f = i >= 0 && D.brands[i][3]; return f ? `<img class="logo" src="img/logo/${f}" alt="" loading="lazy"><img class="logo dk" src="img/logo/${f.replace('.', '-d.')}" alt="" loading="lazy">` : ''; };
const photo = (h, b) => h ? `<img src="img/car/${h}.webp" alt="" loading="lazy">` : `<span class="nopic">${logo(b)}</span>`;
const brandOf = g => D.brands.findIndex(b => g[0].split('·')[0] === (b[1] || b[0]) || b[2].split(' ').includes(g[0]));

// 목록의 차 한 대를 카드에 필요한 값으로 정리한다. docs: [주소, 이름표, 언어·날짜]
const carItem = c => {
  const L = [...c[9].map((d, i) => [`sheet-${c[0]}-s${i}`, '구조 시트' + (i ? ' ' + (i + 1) : ''), d]), ...c[10].map((d, i) => [`sheet-${c[0]}-g${i}`, '대응 가이드' + (i ? ' ' + (i + 1) : ''), d])];
  return { b: c[1], pic: c[15], pt: c[8], name: c[3] || c[2], en: c[3] ? c[2] : '', yr: years(c[4], c[5]), body: c[6] + (c[7] > 1 ? ` ${c[7]}도어` : ''), note: c[13], docs: L.map(([h, n, d]) => ({ h, n, d, s: `${lang(d[0])} · ${ym(d[2])}` })) };
};
const guideItem = g => ({ ko: 1, b: brandOf(g), bn: g[0], pic: g[7], pt: g[3], name: g[1], en: g[2], yr: guideYear(g[4]), body: '', note: '',
  docs: g[6].flatMap(it => it[5].map((f, k) => ({ h: `guide-${it[4]}-${k}`, n: f[4] || f[1] < 5 ? '구조 시트' : '구조 매뉴얼', d: f, it, s: `${it[3] ? lang(it[3]) + ' · ' : ''}${it[2].slice(0, 7).replace('-', '.')}` }))).map((x, i) => i ? { ...x, n: x.n + ' ' + (i + 1) } : x) });
// 파일이 있는 자료를 앞에 둔다.
const ready = L => [...L].sort((a, b) => !a.docs.length - !b.docs.length);
const itemName = x => `${x.bn || bname(x.b)} ${x.name}`;

const card = x => { const d = x.docs[0], inner = `<span class="ph">${photo(x.pic, x.b)}${diamond(x.pt)}</span><b>${esc(x.name)}</b><small>${esc([x.yr, x.ko ? x.en : x.body].filter(Boolean).join(' · '))}</small>${x.ko && d ? (d.it[3] === 'KO' ? '<em>한국어 시트</em>' : `<small>${d.it[3] ? lang(d.it[3]) + ' ' : ''}원문</small>`) : ''}${x.note ? `<i>${esc(x.note)}</i>` : ''}`;
  return d ? `<a class="card" href="#${d.h}">${inner}</a>` : `<div class="card off">${inner}<i>파일 준비 중</i></div>`; };
const row = x => { const d = x.docs[0], inner = `<span class="ph">${photo(x.pic, x.b)}</span><span class="tx"><b>${esc(itemName(x))}</b><small>${esc([x.yr, x.body, x.en].filter(Boolean).join(' · '))}</small><small class="p">${PT[x.pt]}${x.note ? ` · <i>${esc(x.note)}</i>` : ''}${d ? ` · ${x.ko ? (d.it[3] === 'KO' ? '<em>한국어</em>' : `${d.it[3] ? lang(d.it[3]) + ' ' : ''}원문`) : lang(d.d[0])}` : ' · <i>파일 준비 중</i>'}</small></span>${diamond(x.pt)}`;
  return d ? `<a class="row" href="#${d.h}">${inner}</a>` : `<div class="row off">${inner}</div>`; };

const KR = ['Hyundai', 'Kia', 'Genesis', 'SsangYong', 'Renault', 'Chevrolet'];
// 국내 도로에서 자주 보이는 수입 브랜드를 먼저 놓는다.
const IM = ['BMW', 'Mercedes-Benz', 'Tesla', 'Audi', 'Volkswagen', 'Volvo', 'Lexus', 'Toyota', 'Porsche', 'MINI', 'Land Rover', 'BYD', 'Polestar', 'Honda', 'Jeep', 'Ford', 'Peugeot', 'Jaguar'];
function home() {
  const has = new Set(IX.cars.filter(r => r.big === st.big).map(r => r.b));
  const all = D.brands.map((b, i) => ({ i, en: b[0] })).filter(b => has.has(b.i));
  const tile = b => `<a class="make" href="#brand-${b.i}">${logo(b.i)}<b>${esc(bname(b.i))}</b></a>`;
  const grid = (t, L) => L.length ? `<h2>${t}</h2><div class="makes">${L.map(tile).join('')}</div>` : '';
  const pick = K => K.map(k => all.find(b => b.en === k)).filter(Boolean), rest = all.filter(b => !KR.includes(b.en) && !IM.includes(b.en)).sort((a, b) => bname(a.i).localeCompare(bname(b.i), 'ko'));
  const recent = store.get('recent', []).filter(r => r.h && !r.big === !st.big).slice(0, 4);
  const late = recent.length ? `<h2>최근 본 시트</h2><div class="rows">${recent.map(r => `<a class="row" href="#${esc(r.h)}"><span class="ph">${photo(r.pic, r.b)}</span><span class="tx"><b>${esc(r.t)}</b><small>${esc(r.s)}</small></span>${diamond(r.pt)}</a>`).join('')}</div>` : '';
  if (st.big) { const g = ready(search(IX, { big: true }).guides.map(r => guideItem(r.c))); return late + `<h2>트럭·버스 <small>국내 공식 자료</small></h2><div class="rows">${g.map(row).join('')}</div>` + grid('유럽 구조 시트', [...pick(KR), ...pick(IM), ...rest]); }
  return late + grid('국산', pick(KR)) + grid('수입', pick(IM)) + grid('그 밖의 브랜드', rest);
}
function brandPage(r) {
  const G = ready(r.guides.map(x => guideItem(x.c))), M = new Map();
  for (const x of r.cars) { const k = x.c[14]; if (!M.has(k)) M.set(k, []); M.get(k).push(carItem(x.c)); }
  const first = L => Math.max(...L.map(x => +x.yr.slice(0, 4) || 0));
  return (G.length ? `<h2>국내 구조 시트 <small>공식 자료 ${G.length}대</small></h2><div class="cards">${G.map(card).join('')}</div>` : '') + none(r)
    + [...M].sort((a, b) => a[0].localeCompare(b[0], 'ko', { numeric: true }) || first(b[1]) - first(a[1])).map(([k, L]) => `<h2>${esc(k)}</h2><div class="cards">${L.map(card).join('')}</div>`).join('')
    + (M.size ? '<p class="src">차종별 시트는 유럽 판매 사양 기준입니다.</p>' : '');
}
const none = r => r.none.length ? `<div class="none"><b>자료를 찾지 못한 차종</b><ul>${r.none.map(({ c: [b, n] }) => `<li>${esc(b)} ${esc(n)}</li>`).join('')}</ul><p>비슷한 이름의 다른 차종 시트로 대신하지 마세요. 배터리·에어백 위치가 다릅니다.</p></div>` : '';

function render() {
  const typed = st.q.trim(), out = $('out'), r = search(IX, typed ? { q: st.q, pt: st.pt } : { brand: st.brand, pt: st.pt, big: st.brand >= 0 ? null : st.big || null });
  document.body.classList.toggle('sub', !typed && st.brand >= 0);
  const chips = `<div class="chips" role="group" aria-label="동력원">${[['', '전체'], ['E', '전기'], ['H', '하이브리드'], ['F', '수소'], ['G', '휘발유·경유'], ['L', 'LPG·CNG']].map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="${st.pt === k}">${n}</button>`).join('')}</div>`;
  if (!typed && st.brand >= 0) {
    out.innerHTML = `<div class="title"><a href="#home" aria-label="브랜드 목록으로"><svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg></a><h1>${esc(bname(st.brand))}</h1><button type="button" id="keep"${framed || !('caches' in window) ? ' hidden' : ''}>기기에 저장</button></div>${chips}<p id="keepMsg" role="status" hidden></p>${brandPage(r)}`;
    $('keep').onclick = () => keep(r);
  } else if (!typed && !st.pt) out.innerHTML = home();
  else {
    const g = ready(r.guides.slice(0, st.max).map(x => guideItem(x.c))), c = r.cars.slice(0, st.max).map(x => carItem(x.c)), rest = r.cars.length + r.guides.length - g.length - c.length;
    out.innerHTML = chips + (g.length ? `<h2>국내 구조 시트 <small>공식 자료 ${r.guides.length}대</small></h2><div class="rows">${g.map(row).join('')}</div>` : '') + none(r)
      + (c.length ? `<h2>유럽 구조 시트 <small>${r.cars.length}종 · 유럽 사양 기준</small></h2><div class="rows">${c.map(row).join('')}</div>` : '')
      + (!g.length && !c.length && !r.none.length ? '<p class="empty"><b>찾는 차가 없습니다.</b><br>이름을 줄여 보거나(예: 싼타페), 초성(ㅅㅌㅍ)이나 영문(santa fe)으로 찾아보세요.</p>' : '')
      + (rest > 0 ? `<button type="button" id="more">${rest}건 더 보기</button>` : '');
    if ($('more')) $('more').onclick = () => { st.max += 80; render(); };
  }
}

// 브랜드의 시트를 미리 받아 두면 통신이 없는 곳에서도 열린다.
async function keep(r) {
  const { files } = await import('./lib/viewer.js'), U = new Set(); let kb = 0; const seen = new Set();
  for (const x of [...r.guides.map(x => guideItem(x.c)), ...r.cars.map(x => carItem(x.c))]) for (const { d, h } of x.docs) { if (!h.startsWith('guide-') && h.includes('-g')) continue; const s = spec(h); if (!s || !s.id || seen.has(s.id)) continue; seen.add(s.id); kb += s.kb; files(s).forEach(u => U.add(u)); if (x.pic) U.add(`img/car/${x.pic}.webp`); }
  const m = $('keepMsg'), b = $('keep'), mb = Math.round(kb / 1000); m.hidden = false;
  m.innerHTML = `시트 ${seen.size}건, 약 ${mb}MB를 이 기기에 저장합니다. <button type="button" id="keepGo">저장 시작</button>`;
  $('keepGo').onclick = async () => {
    b.disabled = true; const c = await caches.open('sheets-v2'), L = [...U]; let i = 0, ok = 0, bad = 0; navigator.storage?.persist?.().catch(() => {});
    await Promise.all(Array.from({ length: 6 }, async () => { while (i < L.length) { const u = L[i++]; try { if (!await c.match(u)) { const q = await fetch(u); if (!q.ok) throw 0; await c.put(u, q); } ok++; } catch { bad++; } if ((ok + bad) % 10 === 0) m.textContent = `저장 중 ${Math.round((ok + bad) / L.length * 100)}%`; } }));
    m.textContent = bad ? `${bad}개 파일을 저장하지 못했습니다. 저장 공간과 통신을 확인하고 다시 눌러 주세요.` : `저장했습니다. ${bname(st.brand)} 시트 ${seen.size}건은 통신이 끊겨도 열립니다.`; b.disabled = false;
  };
}

// 주소(#sheet-…, #guide-…)를 뷰어가 쓸 값으로 바꾼다.
function spec(h) {
  const m = /^sheet-(\d+)-([sg])(\d)$/.exec(h), k = /^guide-(\w+)-(\d)$/.exec(h);
  if (m) {
    const c = D.cars.find(c => c[0] === +m[1]), d = c?.[m[2] === 's' ? 9 : 10][+m[3]]; if (!d) return null;
    const x = carItem(c); return { h, x, lang: d[0], date: ym(d[2]), from: 'Euro RESCUE', ...(d[3] ? { id: d[1], n: d[3], kb: d[4], ratio: d[5] } : { url: D.base + d[1] }) };
  }
  if (k) {
    const g = D.guides.find(g => g[6].some(i => i[4] === k[1])), it = g?.[6].find(i => i[4] === k[1]), f = it?.[5][+k[2]]; if (!f) return null;
    return { h, x: guideItem(g), lang: it[3], date: it[2].slice(0, 7).replace('-', '.'), from: it[0] === 'K' ? '자동차리콜센터' : '한국소방산업기술원', id: f[0], n: f[1], kb: f[2], ratio: f[3], start: f[4] ? f[4] : 1, end: f[5] || 0, jumps: f[6] || [] };
  }
  return null;
}
async function route(e) {
  if (e) inApp = true;
  const h = location.hash.slice(1), s = spec(h);
  if (s) {
    if ($('view').hidden) scrollY0 = scrollY;
    for (const e of [$('top'), $('list'), $('foot')]) e.hidden = true;
    $('view').hidden = false; scrollTo(0, 0);
    const { x } = s, { show } = await import('./lib/viewer.js');
    return show($('view'), { ...s, title: itemName(x), sub: [x.yr, x.ko ? x.en : x.body, PT[x.pt]].filter(Boolean).join(' · '), framed, store, openLegend, legendHtml,
      head: `<span class="ph">${photo(x.pic, x.b)}</span>${logo(x.b)}`, badge: diamond(x.pt), docs: x.docs,
      back: () => { if (inApp && !framed) history.back(); else location.hash = st.brand >= 0 ? `brand-${st.brand}` : 'list'; },
      done: () => store.set('recent', [{ h, t: itemName(x), s: [x.yr, s.lang ? lang(s.lang) : '', PT[x.pt]].filter(Boolean).join(' · '), pic: x.pic, b: x.b, pt: x.pt, big: st.big ? 1 : 0 }, ...store.get('recent', []).filter(r => r.h !== h)].slice(0, 12)) });
  }
  const was = !$('view').hidden;
  if (was) (await import('./lib/viewer.js')).close();
  for (const e of [$('top'), $('list'), $('foot')]) e.hidden = false;
  $('view').hidden = true; $('view').innerHTML = '';
  const b = /^brand-(\d+)$/.exec(h), nb = b && D.brands[+b[1]] ? +b[1] : -1;
  if (h === 'home' && !was) { st.q = $('q').value = ''; st.pt = ''; }
  const moved = nb !== st.brand; if (moved) { st.brand = nb; st.max = 40; st.pt = ''; if (nb >= 0) st.q = $('q').value = ''; }
  render(); scrollTo(0, was || !moved ? scrollY0 : nb >= 0 ? (homeY = scrollY, 0) : homeY);
}
let homeY = 0;
const kind = () => { for (const b of $('kind').children) b.setAttribute('aria-pressed', !!b.dataset.k === st.big); };

async function boot() {
  const r = await fetch('data/index.json'); if (!r.ok) throw new Error(r.status);
  D = await r.json(); IX = prepare(D); kind();
  $('foot').innerHTML = `<p>자료 기준일 ${esc(D.date)} · 유럽 구조 시트 ${D.cars.length.toLocaleString()}종, 국내 구조 시트·매뉴얼 ${D.guides.length}대</p><p>자료 제공: Euro NCAP Euro RESCUE, 자동차리콜센터(한국교통안전공단) 「소방대원 안전구조 매뉴얼」. 시트의 원저작자는 각 차량 제조사입니다. 이 도구는 위 기관·제조사와 관계없는 비상업 비공식 도구입니다.</p><p>자료 요청·정정: 자동차안전연구원 031-369-0282, firerecall@kotsa.or.kr</p>`;
  let t; $('q').addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { st.q = $('q').value; st.max = 40; render(); if (scrollY > 200) scrollTo(0, 0); }, 60); });
  $('form').addEventListener('submit', e => { e.preventDefault(); clearTimeout(t); st.q = $('q').value; render(); $('q').blur(); });
  $('out').addEventListener('click', e => { const b = e.target.closest('.chips button'); if (b) { st.pt = b.dataset.k; st.max = 40; render(); } });
  $('kind').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.big = !!b.dataset.k; kind(); st.q = $('q').value = ''; if (location.hash.startsWith('#brand')) location.hash = 'home'; else { render(); scrollTo(0, 0); } });
  $('legendBtn').onclick = openLegend;
  addEventListener('hashchange', route);
  st.q = $('q').value; await route();
  if (!store.get('ack', 0)) { const d = $('ask');
    d.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7l-4 3v-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM12 7.5v4.5M12 15v.1"/></svg><h2 id="askT">사용 전 확인</h2><p>구조 시트의 원저작자는 차량 제조사입니다. 유럽 시트는 유럽 판매 사양 기준이라 국내 차량과 배터리·에어백 위치가 다를 수 있습니다. 현장 지휘관의 판단과 소방청 표준작전절차가 우선합니다.</p><button type="button" id="ack">확인했습니다</button>';
    $('ack').onclick = () => { store.set('ack', 1); d.close(); }; d.showModal(); }
}
boot().catch(e => { $('out').innerHTML = '<p class="empty"><b>차량 목록을 불러오지 못했습니다.</b><br>통신 상태를 확인하고 새로 고침해 주세요.</p>'; console.error(e); });
if (!framed && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
