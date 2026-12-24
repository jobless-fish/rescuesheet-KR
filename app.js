import { prepare, search, byKind } from './lib/search.js';
import { icon, diamond, PT, LEGEND } from './lib/icons.js';
import { openSettings } from './lib/settings.js';
import * as app from './lib/install.js';

const $ = i => document.getElementById(i);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('rs.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('rs.' + k, JSON.stringify(v)); } catch { /* 저장이 막힌 환경 */ } } };
const framed = window.top !== window.self; // 다른 페이지 안에 끼워진 미리보기
const LANG = { EN: '영어', DE: '독일어', FR: '프랑스어', ES: '스페인어', KO: '한국어' };
const lang = l => LANG[l] ?? '기타 언어';
try { localStorage.removeItem('rs.recent'); } catch { /* 예전에 쓰던 '최근 본 시트' 기록 */ }
const st = { q: '', pt: '', brand: -1, big: false, max: 40, fav: false }; // fav: 즐겨찾기 화면
let D, IX, saving = false, kept = Promise.resolve(null); // kept: 저장한 시트를 관리하는 lib/saved.js

export const legendHtml = () => `<div class="lg"><h2>동력원 — 차 사진 옆 마름모</h2><ul>${Object.keys(PT).map(p => `<li>${diamond(p)}<span><b>${PT[p]}</b></span></li>`).join('')}</ul>` + LEGEND.map(([t, l]) => `<h2>${t}</h2><ul>` + l.map(([i, n, d]) => `<li>${icon(i)}<span><b>${n}</b>${d ? `<small>${d}</small>` : ''}</span></li>`).join('') + '</ul>').join('')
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

// 목록의 차 한 대를 카드에 필요한 값으로 정리한다. docs: [주소, 이름표, 언어·날짜]. 같은 시트의 두 판을 함께 담은 차는 날짜 대신 판을 적는다.
const carItem = c => {
  const L = [...c[9].map((d, i) => [`sheet-${c[0]}-s${i}`, '구조 시트' + (i ? ' ' + (i + 1) : ''), d]), ...c[10].map((d, i) => [`sheet-${c[0]}-g${i}`, '대응 가이드' + (i ? ' ' + (i + 1) : ''), d])];
  return { b: c[1], pic: c[15], pt: c[8], name: c[3] || c[2], en: c[3] ? c[2] : '', yr: years(c[4], c[5]), body: c[6] + (c[7] > 1 ? ` ${c[7]}도어` : ''), note: c[13], docs: L.map(([h, n, d]) => ({ h, n, d, s: `${lang(d[0])} · ${d[8] || ym(d[2])}` })) };
};
const guideItem = g => ({ ko: 1, b: brandOf(g), bn: g[0], pic: g[7], pt: g[3], name: g[1], en: g[2], yr: guideYear(g[4]), body: '', note: '',
  docs: g[6].flatMap(it => it[5].map((f, k) => ({ h: `guide-${it[4]}-${k}`, n: f[4] || f[1] < 5 ? '구조 시트' : '구조 매뉴얼', d: f, it, s: `${it[3] ? lang(it[3]) + ' · ' : ''}${it[2].slice(0, 7).replace('-', '.')}` }))).map((x, i) => i ? { ...x, n: x.n + ' ' + (i + 1) } : x) });
// 파일이 있는 자료를 앞에 둔다.
const ready = L => [...L].sort((a, b) => !a.docs.length - !b.docs.length);
const itemName = x => `${x.bn || bname(x.b)} ${x.name}`;

// 원문이 한국어인 자료, 한글로 옮긴 자료, 아직 원문인 자료를 나누어 적는다.
const tongue = ({ h, d, it }) => { const l = it ? it[3] : d[0]; return l === 'KO' ? '<em>한국어</em>' : (it ? d[7] : /-g/.test(h) ? d[6] : d.length > 3) ? '한글 번역' : `${l ? lang(l) + ' ' : ''}원문`; };
const row = x => { const d = x.docs[0], inner = `<span class="ph">${photo(x.pic, x.b)}</span><span class="tx"><b>${esc(x.title || itemName(x))}</b><small>${esc([x.yr, x.body, x.en].filter(Boolean).join(' · '))}</small><small class="p">${PT[x.pt]}${x.note ? ` · <i>${esc(x.note)}</i>` : ''}${d ? ` · ${tongue(d)}` : ' · <i>파일 준비 중</i>'}</small></span>${diamond(x.pt)}`;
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
  if (st.big) { const g = ready(search(IX, { big: true }).guides.map(r => guideItem(r.c))); return `<h2>트럭·버스 <small>국내 공식 자료</small></h2><div class="rows">${g.map(row).join('')}</div>` + grid('해외 구조 시트', [...pick(KR), ...pick(IM), ...rest]); }
  return app.card() + grid('국산', pick(KR)) + grid('수입', pick(IM)) + grid('그 밖의 브랜드', rest) + app.again();
}
function brandPage(r) {
  const G = ready(r.guides.map(x => guideItem(x.c))), M = new Map();
  for (const x of r.cars) { const k = x.c[14]; if (!M.has(k)) M.set(k, []); M.get(k).push(carItem(x.c)); }
  const list = L => `<div class="rows">${L.map(x => row({ ...x, title: x.name, en: x.ko ? x.en : '' })).join('')}</div>`; // 브랜드 안이라 브랜드와 영문 이름은 뺀다
  const first = L => Math.max(...L.map(x => +x.yr.slice(0, 4) || 0));
  return (G.length ? `<h2>국내 구조 시트 <small>공식 자료 ${G.length}대</small></h2>${list(G)}` : '') + none(r)
    + [...M].sort((a, b) => a[0].localeCompare(b[0], 'ko', { numeric: true }) || first(b[1]) - first(a[1])).map(([k, L]) => `<h2>${esc(k)}</h2>${list(L)}`).join('')
    + (M.size ? '<p class="src">차종별 시트는 유럽 판매 사양 기준입니다.</p>' : '');
}
const none = r => r.none.length ? `<div class="none"><b>자료를 찾지 못한 차종</b><ul>${r.none.map(({ c: [b, n] }) => `<li>${esc(b)} ${esc(n)}</li>`).join('')}</ul><p>비슷한 이름의 다른 차종 시트로 대신하지 마세요. 배터리·에어백 위치가 다릅니다.</p></div>` : '';

// 즐겨찾기는 차마다 이 기기에만 적어 둔다. 나중에 넣은 차가 앞에 온다. 적는 값은 자료 주소에서 문서 번호를 뺀 것(sheet-414, guide-K2834)이다.
const marks = x => x.docs.map(d => d.h.replace(/-[sg]?\d$/, '')), favs = () => { const L = store.get('fav', []); return Array.isArray(L) ? L.map(k => String(k).replace(/^sheet-(\d+)$/, (k, n) => D.moved[n] ? 'sheet-' + D.moved[n] : k)) : []; };
const isFav = x => favs().some(k => marks(x).includes(k));
const flip = x => { const m = marks(x); store.set('fav', isFav(x) ? favs().filter(k => !m.includes(k)) : [m[0], ...favs()]); return isFav(x); };
function favList() {
  const at = new Map(favs().map((k, i) => [k, i])), has = f => r => { const x = f(r.c), k = marks(x).find(k => at.has(k)); return k ? [{ ...r, x, at: at.get(k) }] : []; };
  return { guides: at.size ? IX.guides.flatMap(has(guideItem)) : [], cars: at.size ? IX.cars.flatMap(has(carItem)) : [] };
}
function favPage(all) {
  const r = byKind(all, st.big), L = [...r.guides, ...r.cars].sort((a, b) => a.at - b.at);
  if (!L.length) return '<h2>즐겨찾기</h2><p class="empty"><b>아직 즐겨찾기한 차가 없습니다.</b><br>시트를 열고 차 이름 옆의 별을 누르면 여기에 모입니다.</p>';
  const can = !framed && docsOf(all).size; // 저장할 사본이 있을 때만 저장 단추를 둔다
  return `<div class="title tab"><h1>즐겨찾기</h1><button type="button" id="keep"${can ? '' : ' hidden'}>기기에 저장</button></div><p id="keepMsg" role="status" hidden></p>${otherKind(r)}<div class="rows">${L.map(r => row(r.x)).join('')}</div>`
    + (can ? '<p class="src">기기에 저장을 눌러 두면 통신이 끊겨도 열립니다.</p>' : '');
}

const KIND = big => big ? '트럭·버스' : '일반차';
const otherKind = r => r.swapped ? `<p class="other">${KIND(st.big)} 자료가 없어 ${KIND(!st.big)} 자료를 보여 드립니다.</p>` : r.other ? `<button type="button" class="other">${KIND(!st.big)} 자료도 ${r.other}건 있습니다<b>보기</b></button>` : '';

function render() {
  const typed = st.q.trim(), out = $('out'), all = search(IX, typed ? { q: st.q, pt: st.pt } : { brand: st.brand, pt: st.pt, big: st.brand >= 0 ? null : st.big || null }), r = byKind(all, st.big), chipX = out.querySelector('.chips')?.scrollLeft || 0;
  document.body.classList.toggle('sub', !typed && st.brand >= 0);
  const chips = `<div class="chips" role="group" aria-label="동력원">${[['', '전체'], ['E', '전기'], ['H', '하이브리드'], ['F', '수소'], ['G', '휘발유·경유'], ['L', 'LPG·CNG']].map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="${st.pt === k}">${n}</button>`).join('')}</div>`;
  if (!typed && st.brand >= 0) {
    out.innerHTML = `<div class="stick"><div class="title"><button type="button" id="tback" aria-label="뒤로"><svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg></button><h1>${esc(bname(st.brand))}</h1><button type="button" id="keep"${framed ? ' hidden' : ''}>기기에 저장</button></div>${chips}<p id="keepMsg" role="status" hidden></p></div>${otherKind(r)}${brandPage(r)}`;
    $('tback').onclick = up; $('keep').onclick = () => keep(all); page = all; mark();
  } else if (!typed && st.fav) { const all = favList(); out.innerHTML = favPage(all); if ($('keep')) { $('keep').onclick = () => keep(all); page = all; mark(); } }
  else if (!typed && !st.pt) out.innerHTML = home();
  else {
    const g = ready(r.guides.slice(0, st.max).map(x => guideItem(x.c))), c = r.cars.slice(0, st.max).map(x => carItem(x.c)), rest = r.cars.length + r.guides.length - g.length - c.length;
    out.innerHTML = chips + otherKind(r) + (g.length ? `<h2>국내 구조 시트 <small>공식 자료 ${r.guides.length}대</small></h2><div class="rows">${g.map(row).join('')}</div>` : '') + none(r)
      + (c.length ? `<h2>해외 구조 시트 <small>${r.cars.length}종 · 해외 사양 기준</small></h2><div class="rows">${c.map(row).join('')}</div>` : '')
      + (!g.length && !c.length && !r.none.length ? '<p class="empty"><b>찾는 차가 없습니다.</b><br>이름을 줄여 보거나(예: 싼타페), 초성(ㅅㅌㅍ)이나 영문(santa fe)으로 찾아보세요.</p>' : '')
      + (rest > 0 ? `<button type="button" id="more">${rest}건 더 보기</button>` : '');
    if ($('more')) $('more').onclick = () => { st.max += 80; render(); };
  }
  const c = out.querySelector('.chips'); if (c) c.scrollLeft = chipX;
}

// 브랜드의 시트를 미리 받아 두면 통신이 없는 곳에서도 열린다.
// 앱 화면까지 기기에 저장되는 브라우저인지 확인한다. 다른 앱 안에서 열린 브라우저는 시트를 받아도 통신이 끊기면 앱 자체가 열리지 않는다.
async function offlineReady() {
  if (!('caches' in window) || !('serviceWorker' in navigator)) return 'no';
  try { const r = await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 10000))]); if (r?.active && await caches.match('data/index.json')) return 'yes'; return await navigator.serviceWorker.getRegistration() ? 'wait' : 'no'; } catch { return 'no'; }
}
async function keep(r) {
  const say = $('keepMsg'), who = st.fav ? '즐겨찾기한' : bname(st.brand); $('keep').disabled = true; say.hidden = false; say.textContent = '저장할 수 있는지 확인하는 중입니다…';
  const can = await offlineReady(); if (!say.isConnected) return; $('keep').disabled = false;
  if (can === 'wait') { say.textContent = '앱을 기기에 담는 중입니다. 잠시 뒤 다시 눌러 주세요.'; return; }
  if (can === 'no') { say.innerHTML = '<b>이 화면에서는 저장할 수 없습니다.</b> 통신이 끊기면 열리지 않습니다. Safari나 Chrome에서 이 주소를 열어 저장해 주세요.'; return; }
  const K = await kept; if (!say.isConnected) return; if (!K) { say.textContent = '저장할 준비를 하지 못했습니다. 새로 고침해 주세요.'; return; }
  const M = docsOf(r), L = [...M.values()].filter(x => !K.fresh(x.s.id)), b = $('keep');
  if (!L.length) { say.textContent = `이미 저장되어 있고 모두 최신 자료입니다. 시트 ${M.size}건은 통신이 끊겨도 열립니다.`; return; }
  say.innerHTML = `시트 ${L.length}건, 약 ${Math.max(1, Math.round(L.reduce((n, x) => n + x.s.kb, 0) / 1000))}MB를 이 기기에 저장합니다. <button type="button" id="keepGo">저장 시작</button>`;
  $('keepGo').onclick = async () => {
    if (saving) { say.textContent = '다른 시트를 받는 중입니다. 잠시 뒤 다시 눌러 주세요.'; return; }
    b.disabled = saving = true; navigator.storage?.persist?.().catch(() => {}); say.textContent = '저장 중입니다…';
    const bad = await K.take(L.map(x => x.s), (i, n) => { say.textContent = `저장 중 ${i}/${n}건`; }, [...new Set(L.map(x => x.pic).filter(Boolean))].map(p => `img/car/${p}.webp`));
    b.disabled = saving = false; say.textContent = bad ? `${bad}건을 저장하지 못했습니다. 저장 공간과 통신을 확인하고 다시 눌러 주세요.` : `저장했습니다. ${who} 시트 ${M.size}건은 통신이 끊겨도 열립니다.`; mark(); if (!bad) setTimeout(() => { say.hidden = true; }, 8000);
  };
}
// 저장할 수 있는 시트. 두꺼운 유럽 대응 가이드는 뺀다.
function docsOf(r) {
  const M = new Map();
  for (const x of [...r.guides.map(x => guideItem(x.c)), ...r.cars.map(x => carItem(x.c))]) for (const { h } of x.docs) { if (/^sheet-.*-g/.test(h)) continue; const s = spec(h); if (s?.id && !M.has(s.id)) M.set(s.id, { s, pic: x.pic }); }
  return M;
}
// 브랜드와 즐겨찾기 화면의 저장 단추에 지금 상태를 적는다.
let page = null;
async function mark() {
  const b = $('keep'), K = await kept; if (!b?.isConnected || !K || !page) return;
  const L = [...docsOf(page).keys()], left = L.filter(id => !K.fresh(id)).length; b.textContent = !L.length || !L.some(K.known) ? '기기에 저장' : left ? `${left}건 더 저장` : '저장됨';
}
// 저장한 뒤에 자료가 바뀐 시트를 새로 받는다. 받지 못했거나 양이 많으면 화면에 알리고 누르게 한다.
let bar;
function tell(h) {
  if (!bar) { bar = document.createElement('p'); bar.id = 'fresh'; bar.setAttribute('role', 'status'); $('list').prepend(bar); }
  bar.hidden = !h; bar.innerHTML = h; const b = bar.querySelector('button'); if (b) b.onclick = () => renew(true);
}
async function renew(force) {
  const K = await kept; if (!K || saving) return; const L = K.stale(); if (!L.length) return tell('');
  const mb = Math.round(K.weight(L));
  if (!force && (navigator.connection?.saveData || mb > 10)) return tell(`<b>저장한 시트 ${L.length}건의 자료가 바뀌었습니다.</b> 새로 받을 때까지는 저장해 둔 예전 자료로 열립니다.${mb ? ` 약 ${mb}MB` : ''} <button type="button">새로 받기</button>`);
  saving = true; if (navigator.onLine) tell(`저장한 시트 ${L.length}건을 새 자료로 바꾸는 중입니다…`);
  const bad = await K.take(L); saving = false; mark(); outdated();
  tell(bad ? `<b>저장한 시트 ${bad}건의 새 자료를 아직 받지 못했습니다.</b> 그때까지는 저장해 둔 예전 자료로 열립니다. <button type="button">다시 받기</button>` : `저장한 시트 ${L.length}건을 새 자료로 바꿨습니다.`);
  if (!bad) setTimeout(() => { if (!saving) tell(''); }, 8000);
}
// 보고 있는 시트가 예전 자료면 시트 위에 적는다.
async function outdated() {
  const K = await kept, s = spec(hash()), old = $('old'); if (!K || !s?.id || s.guide) return;
  if (K.known(s.id) && !K.fresh(s.id)) { if (!old) $('view').querySelector('.car')?.insertAdjacentHTML('beforebegin', '<p id="old">저장해 둔 예전 자료로 보여 줍니다. 통신이 되면 새 자료로 바뀝니다.</p>'); }
  else if (old) { old.innerHTML = '새 자료를 받았습니다. <button type="button">새로 열기</button>'; old.firstElementChild.onclick = () => route(); }
}

// 주소(#sheet-…, #guide-…)를 뷰어가 쓸 값으로 바꾼다.
function spec(h) {
  const m = /^sheet-(\d+)-([sg])(\d)$/.exec(h), k = /^guide-(\w+)-(\d)$/.exec(h);
  if (m) {
    const n = D.moved[m[1]] ?? m[1], c = D.cars.find(c => c[0] === +n), d = c?.[m[2] === 's' ? 9 : 10][+m[3]]; if (!d) return null;
    const x = carItem(c); return { h: `sheet-${n}-${m[2]}${m[3]}`, x, lang: d[0], date: ym(d[2]), from: d[7] === 1 ? '제조사 배포본' : d[7] || 'Euro RESCUE', guide: m[2] === 'g', ...(d[3] ? { id: d[1], n: d[3], kb: d[4], ratio: d[5], plain: m[2] === 'g' && !d[6], marks: m[2] === 'g' && D.jumps?.[d[1]] } : { url: D.base + d[1], n: 0, plain: 1 }) };
  }
  if (k) {
    const g = D.guides.find(g => g[6].some(i => i[4] === k[1])), it = g?.[6].find(i => i[4] === k[1]), f = it?.[5][+k[2]]; if (!f) return null;
    return { h, x: guideItem(g), lang: it[3], date: it[2].slice(0, 7).replace('-', '.'), from: it[0] === 'K' ? '자동차리콜센터' : '한국소방산업기술원', id: f[0], n: f[1], kb: f[2], ratio: f[3], start: f[4] ? f[4] : 1, end: f[5] || 0, jumps: f[6] || [], plain: !f[7] };
  }
  return null;
}

// 지나온 화면마다 스크롤 위치와 검색어를 기억한다. 몇 번째 화면인지는 history.state.i에 적어 두어, 기기의 뒤로 가기로 움직여도 맞는다.
const trail = []; let cur = 0, swap = false;
const hash = () => location.hash.slice(1), isDoc = h => /^(sheet|guide)-/.test(h);
history.scrollRestoration = 'manual';
function go(h, replace) { if (h === hash()) return; if (replace) { swap = true; location.replace('#' + h); } else location.hash = h; }
function track(h) {
  const i = history.state?.i;
  if (i === undefined) { if (trail.length && !swap) cur++; trail.length = cur; trail[cur] = { h, y: 0 }; history.replaceState({ i: cur }, ''); }
  else { cur = i; if (trail[cur]?.h !== h) trail[cur] = { h, y: 0 }; }
  swap = false;
}
// 바로 전 메뉴로 간다. 링크로 시트를 바로 연 경우처럼 전 메뉴가 없으면 그 차의 브랜드 목록으로 간다.
function up() {
  const { h } = trail[cur], prev = trail[cur - 1];
  if (prev && !isDoc(prev.h) && !framed) return history.back();
  const b = isDoc(h) ? spec(h)?.x.b : -1; go(b >= 0 ? `brand-${b}` : 'home', true);
}
function dock() {
  const h = hash(), list = !isDoc(h) && st.brand < 0 && !st.q.trim(), home = list && !st.fav;
  $('dHome').toggleAttribute('aria-current', home); $('dFav').toggleAttribute('aria-current', list && st.fav); topBtn();
}
// 전체의 20% 넘게 내려가면 맨 위 단추를 띄운다. 조금만 넘치는 짧은 화면에서는 띄우지 않는다.
function topBtn() { const max = document.documentElement.scrollHeight - innerHeight; $('dTop').classList.toggle('on', max > innerHeight / 2 && scrollY >= max * .2); }
async function route(e) {
  if (e && trail[cur]) trail[cur].y = scrollY;
  const h = hash(), s = spec(h); track(h); const me = trail[cur];
  if (s) {
    for (const e of [$('top'), $('list'), $('foot')]) e.hidden = true;
    $('view').hidden = false; scrollTo(0, 0); dock();
    const { x } = s, { show } = await import('./lib/viewer.js'); if (trail[cur] !== me) return;
    const done = show($('view'), { ...s, title: itemName(x), sub: [x.yr, x.ko ? x.en : x.body, PT[x.pt]].filter(Boolean).join(' · '), framed, store, legendHtml,
      head: `<span class="ph">${photo(x.pic, x.b)}</span>${logo(x.b)}`, badge: diamond(x.pt), fav: { on: isFav(x), flip: () => flip(x) }, docs: x.docs, back: up }); outdated(); return done;
  }
  if (!$('view').hidden) { (await import('./lib/viewer.js')).close(); if (trail[cur] !== me) return; }
  for (const e of [$('top'), $('list'), $('foot')]) e.hidden = false;
  $('view').hidden = true; $('view').innerHTML = '';
  const typed = h === 'search', b = /^brand-(\d+)$/.exec(h), nb = typed ? st.brand : b && D.brands[+b[1]] ? +b[1] : -1;
  if (!typed && (nb < 0 || nb !== st.brand)) { st.pt = ''; st.max = 40; }
  if (!typed) st.fav = h === 'fav';
  st.brand = nb; st.q = $('q').value = typed ? me.q || '' : '';
  render(); scrollTo(0, me.y); dock(); settle();
}
let newer = false;
function settle() { if (newer && D && !saving && !st.big && ['', 'home'].includes(hash()) && !$('q').value && scrollY < 40 && !document.querySelector('dialog[open]')) { newer = false; location.reload(); } }
// 검색을 시작하면 화면 하나로 쳐서, 뒤로 가면 검색하기 전 화면이 나온다.
function typing() {
  st.q = $('q').value; st.max = 40;
  if (st.q.trim() && hash() !== 'search') { trail[cur].y = scrollY; trail.length = ++cur; trail[cur] = { h: 'search', y: 0 }; history.pushState({ i: cur }, '', '#search'); }
  if (hash() === 'search') trail[cur].q = st.q;
  render(); scrollTo(0, 0); dock();
}
function setKind(big) {
  if (big === st.big) return; st.big = big; $('kind').setAttribute('aria-checked', big); st.max = 40;
  if (!D) return; render(); scrollTo(0, 0); dock();
}

// 의견에 함께 보낼 화면 이름. 시트를 보던 중이면 차 이름, 자료 종류, 쪽 번호를 적는다.
function seeing() {
  const v = $('view'); if (v.hidden) return D.brands[st.brand]?.[0] || '';
  const i = [...v.querySelectorAll('.page')].findIndex(d => d.getBoundingClientRect().bottom > innerHeight / 2);
  return [v.querySelector('.vbar b')?.textContent, v.querySelector('.docs a[aria-current]')?.firstChild.textContent, i < 0 ? '' : `${i + 1}쪽`].filter(Boolean).join(' ');
}

// 화면을 밀거나 뒤로 가기를 눌렀을 때 설정·기호표 창이 열려 있으면, 뒤의 화면은 그대로 두고 창만 닫는다. 창이 열린 동안 기록을 하나 넣어 두는 방식이다. 안드로이드의 새 브라우저(CloseWatcher가 있는 것)는 이미 이렇게 한다.
function backCloses() {
  let held = false; const open = () => [...document.querySelectorAll('dialog[open]:not(#ask)')].pop(), hold = () => { held = true; history.pushState({ ...history.state }, ''); };
  new MutationObserver(() => { if (open()) { if (!held) hold(); } else if (held) { held = false; history.back(); } }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  addEventListener('popstate', () => { if (!held) return; held = false; const d = open(); if (!d) return; if (d.dispatchEvent(new Event('cancel', { cancelable: true }))) d.close(); else hold(); });
}

async function boot() {
  // 아이폰의 Safari는 확대를 막는 설정을 따르지 않을 때가 있어 한 번 더 막는다.
  if (navigator.maxTouchPoints > 1) for (const n of ['gesturestart', 'gesturechange']) addEventListener(n, e => e.preventDefault(), { passive: false });
  // 손가락으로 꾹 누르면 뜨는 링크·그림 메뉴는 앱에서는 쓸 일이 없다. 시트, 글을 적는 칸, 바깥 링크와 마우스 오른쪽 단추는 그대로 둔다.
  let by = ''; addEventListener('pointerdown', e => { by = e.pointerType; }, true); addEventListener('touchstart', () => {}, { passive: true }); // 뒤의 것이 있어야 아이폰에서 누른 단추가 흐려진다
  addEventListener('contextmenu', e => { if (/touch|pen/.test(by) && !e.target.closest('#pages,input,textarea,a[target]')) e.preventDefault(); });
  app.setup(store, () => { if (D && ['', 'home'].includes(hash())) { const y = scrollY; render(); scrollTo(0, y); } });
  const r = await fetch('data/index.json'); if (!r.ok) throw new Error(r.status);
  D = { moved: {}, ...await r.json() }; IX = prepare(D);
  $('foot').innerHTML = `<p>자료 기준일 ${esc(D.date)} · 해외 구조 시트 ${D.cars.length.toLocaleString()}종, 국내 구조 시트·매뉴얼 ${D.guides.length}대</p><p>자료 제공: Euro NCAP Euro RESCUE, ANCAP(호주·뉴질랜드), 자동차리콜센터(한국교통안전공단) 「소방대원 안전구조 매뉴얼」. 시트의 원저작자는 각 차량 제조사입니다. 이 도구는 위 기관·제조사와 관계없는 비상업 비공식 도구입니다.</p>`;
  let t; $('q').addEventListener('input', () => { clearTimeout(t); t = setTimeout(typing, 60); });
  $('form').addEventListener('submit', e => { e.preventDefault(); clearTimeout(t); typing(); $('q').blur(); });
  $('out').addEventListener('click', e => { const g = e.target.closest('.getapp button, .again'); if (g) return g.className !== 'no' ? app.start() : app.dismiss();
    const b = e.target.closest('.chips button'); if (b) { st.pt = b.dataset.k; st.max = 40; render(); scrollTo(0, Math.min(scrollY, st.q.trim() ? 0 : $('list').offsetTop)); } else if (e.target.closest('button.other')) setKind(!st.big); });
  // 누르면 반대쪽으로, 밀면 민 쪽으로 넘어간다.
  let x0 = null, slid = false; const K = $('kind');
  K.addEventListener('pointerdown', e => { x0 = e.clientX; slid = false; });
  K.addEventListener('pointerup', e => { const d = e.clientX - x0; if (x0 !== null && Math.abs(d) > 14) { slid = true; setKind(d > 0); } x0 = null; });
  K.addEventListener('click', () => { if (slid) slid = false; else setKind(!st.big); });
  // 시트 안에서 구조 시트와 대응 가이드를 오가는 것은 같은 화면으로 친다. 뒤로 가면 바로 목록이 나온다.
  $('view').addEventListener('click', e => { const a = e.target.closest('.docs a'); if (a) { e.preventDefault(); go(a.hash.slice(1), true); } });
  $('dLegend').onclick = openLegend; $('dSet').onclick = () => openSettings({ store, date: D.date, source: $('foot').innerHTML, busy: () => saving, stale: async () => (await kept)?.stale().length || 0, forget: async () => { await (await kept)?.forget(); tell(''); mark(); }, where: '#' + (hash() || 'home'), screen: seeing() }); $('dTop').onclick = () => scrollTo(0, 0);
  $('dHome').onclick = () => { if ($('dHome').hasAttribute('aria-current')) scrollTo(0, 0); else go('home'); };
  $('dFav').onclick = () => { if ($('dFav').hasAttribute('aria-current')) scrollTo(0, 0); else go('fav'); };
  addEventListener('scroll', topBtn, { passive: true });
  addEventListener('hashchange', route); if (!framed && !(/Android/.test(navigator.userAgent) && 'CloseWatcher' in window)) backCloses();
  await route();
  if ('caches' in window && !framed) { kept = import('./lib/saved.js').then(async m => { await m.load(D); return m; }).catch(e => { console.error(e); return null; }); mark(); outdated(); renew(); addEventListener('online', () => renew()); }
  if (!store.get('ack', 0)) { const d = $('ask');
    d.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7l-4 3v-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM12 7.5v4.5M12 15v.1"/></svg><h2 id="askT">사용 전 확인</h2><p>구조 시트의 원저작자는 차량 제조사입니다. 해외 시트는 유럽·북미·호주 판매 사양 기준이라 국내 차량과 배터리·에어백 위치가 다를 수 있습니다. 현장 지휘관의 판단과 소방청 표준작전절차가 우선입니다.</p><button type="button" id="ack">확인했습니다</button>';
    $('ack').onclick = () => { store.set('ack', 1); d.close(); }; d.showModal(); }
}
boot().catch(e => { $('out').innerHTML = '<p class="empty"><b>차량 목록을 불러오지 못했습니다.</b><br>통신 상태를 확인하고 새로 고침해 주세요.</p>'; console.error(e); });

// 새 버전을 받으면 앱이 스스로 바뀐다. 홈 화면의 앱은 닫지 않고 되돌아오는 일이 많아서, 그냥 두면 옛 버전이 며칠씩 남는다.
// 보던 시트, 적던 검색어와 의견이 사라지지 않도록 첫 화면 맨 위에 가만히 있을 때만 새로 연다. 아니면 그렇게 될 때까지 미룬다.
if (!framed && 'serviceWorker' in navigator) {
  const sw = navigator.serviceWorker; let old = !!sw.controller, asked = Date.now();
  sw.addEventListener('controllerchange', () => { if (old) { newer = true; settle(); } old = true; }); // 처음 온 기기에서는 이미 새것이다
  sw.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { settle(); if (document.visibilityState === 'visible' && Date.now() - asked > 60000) { asked = Date.now(); r.update().catch(() => {}); } })).catch(() => {});
  addEventListener('close', settle, true);
}
