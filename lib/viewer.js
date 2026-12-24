// 구조 시트 뷰어. 보관해 둔 쪽 이미지를 바로 띄우고, 외국어 글자가 있던 자리는 배경색으로 지운 뒤 한글을 새로 쓴다.
// 지울 칸과 새 글자는 scripts/korean.py가 미리 계산해 ko.json에 담아 둔다.
import { EU, KO } from './sections.js';

let run = 0, ro = null;
export function close() { run++; ro?.disconnect(); }
export const GUIDES = 'https://raw.githubusercontent.com/jobless-fish/rescuesheet-KR/guides/pages/'; // 대응 가이드 보관본
const dir = s => `${s.guide ? GUIDES : 'sheets/'}${s.id}/`;
export const files = s => [...(s.plain ? [] : [dir(s) + 'ko.json']), ...Array.from({ length: s.n }, (_, i) => `${dir(s)}${i + 1}.webp`)];
// 한글 화면에서 원문을 덮는 조각 그림
export const pieces = (s, K) => K.p.flatMap((p, i) => p && p[4] ? [`${dir(s)}p${i + 1}.webp`] : []);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// 한 쪽의 지울 칸, 조각 그림, 새 글자를 SVG 한 장으로 만든다. 확대해도 글자가 흐려지지 않는다.
function layer([w, h, R, T, pic], base, n) {
  return `<svg class="ko" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" lang="ko">${R.map(([x, y, a, b, c]) => `<rect x="${x}" y="${y}" width="${a}" height="${b}" fill="#${c}"/>`).join('')}`
    + (pic ? `<image href="${base}p${n}.webp" x="${pic[0]}" y="${pic[1]}" width="${pic[2]}" height="${pic[3]}" preserveAspectRatio="none" crossorigin="anonymous"/>` : '')
    + T.map(([f, c, b, al, ang, L, rim]) => `<g font-size="${f}" fill="#${c}"${b ? ` font-weight="${b > 1 ? 600 : 700}"` : ''}${al ? ` text-anchor="${al > 1 ? 'end' : 'middle'}"` : ''}${rim ? ` stroke="#${rim}" stroke-width="${(f * .2).toFixed(1)}" stroke-linejoin="round" paint-order="stroke"` : ''}>${L.map(([x, y, t]) => `<text x="${x}" y="${y}"${ang ? ` transform="rotate(${ang} ${x} ${y})"` : ''}>${esc(t)}</text>`).join('')}</g>`).join('') + '</svg>';
}

export async function show(el, o) {
  close(); const me = ++run, live = () => me === run, base = dir(o), P = [], jumps = new Map(), NAMES = o.jumps ? KO : EU;
  let on = o.store.get('ko', true), zoom = 1, doc = null;
  const seg = o.docs.length > 1 ? `<div class="docs" style="--n:${o.docs.length === 3 ? 3 : 2}">${o.docs.map(d => `<a href="#${d.h}"${d.h === o.h ? ' aria-current="page"' : ''}>${d.n}<small>${esc(d.s)}</small></a>`).join('')}</div>` : '';
  el.innerHTML = `<div class="vbar"><div class="wrap"><button type="button" id="vback" aria-label="목록으로"><svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg></button><b>${esc(o.title)}</b>
      <button type="button" id="vlg" aria-label="기호표" title="기호표"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.6a2.5 2.5 0 1 1 3.8 2.1c-.9.5-1.3 1-1.3 2M12 16.7v.1"/></svg></button><button type="button" id="vko" hidden></button><button type="button" id="vout" aria-label="축소">－</button><button type="button" id="vin" aria-label="확대">＋</button></div>
    <div class="jump" id="vjump" hidden></div></div>
    <div class="wrap"><div class="car">${o.head}<span class="tx"><b>${esc(o.title)}</b><small>${esc(o.sub)}</small></span>${o.badge}<button type="button" id="vfav" aria-label="즐겨찾기" aria-pressed="${o.fav.on}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.8 2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/></svg></button></div>${seg}<p id="msg" role="status" hidden></p></div>
    <div class="vrow"><div id="pages"></div><aside class="vside">${o.legendHtml()}</aside></div><p class="src wrap">자료 출처: ${o.from} · ${o.date} · 원저작자는 차량 제조사${o.plain ? '' : ' · 한글은 이 앱이 옮긴 것으로 제조사 공식 번역이 아님'}</p>`;
  delete el.dataset.shown; delete el.dataset.ready;
  const $ = i => el.querySelector('#' + i), pages = $('pages'), msg = $('msg');
  const say = h => { msg.hidden = !h; msg.innerHTML = h || ''; };
  const fail = e => { console.error(e); say(`<b>시트를 열지 못했습니다.</b> ${navigator.onLine ? '잠시 뒤 다시 눌러 주세요.' : '통신이 끊겨 있고, 이 시트는 기기에 저장된 적이 없습니다.'} <button type="button" id="vre">다시 열기</button>`); $('vre').onclick = () => show(el, o); };
  $('vback').onclick = o.back; $('vlg').onclick = o.legend;
  $('vfav').onclick = () => { o.fav.on = o.fav.flip(); $('vfav').setAttribute('aria-pressed', o.fav.on); };
  const lang = () => { $('vko').textContent = on ? '원문 보기' : '한글 보기'; pages.classList.toggle('koff', !on); };
  $('vko').onclick = () => { on = !on; o.store.set('ko', on); lang(); }; lang();
  // 화면의 (x, y)에 있는 시트의 자리를 기억했다가, 크기를 바꾼 뒤 그 자리가 다시 (x, y)에 오게 옮긴다.
  const at = (x, y) => { let b, m = Infinity; for (const { d } of P) { const r = d.getBoundingClientRect(), k = Math.max(r.top - y, y - r.bottom, 0); if (k < m) { m = k; b = { d, u: (x - r.left) / r.width, v: (y - r.top) / r.height }; } } return b; };
  const size = (z, a, x, y) => { zoom = z; pages.style.setProperty('--z', z); const r = a.d.getBoundingClientRect(); pages.scrollLeft += r.left + a.u * r.width - x; scrollBy({ top: r.top + a.v * r.height - y, behavior: 'instant' }); paint(); };
  const fit = z => Math.min(5, Math.max(1, z)), step = d => { if (!P.length) return; const r = pages.getBoundingClientRect(), x = r.left + r.width / 2, y = innerHeight / 2; size(fit(zoom + d), at(x, y), x, y); };
  $('vin').onclick = () => step(.5); $('vout').onclick = () => step(-.5);
  // 두 손가락으로 벌리면 시트만 커진다. 움직이는 동안은 그려 둔 그림을 그대로 늘려 빠르게 따라가고, 손을 떼면 그 크기로 다시 그린다.
  let g = null;
  const two = ([a, b]) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1 });
  el.ontouchstart = e => {
    if (e.touches.length !== 2 || g || !P.length) return; e.preventDefault();
    const t = two(e.touches), r = pages.getBoundingClientRect(), l = pages.scrollLeft;
    g = { ...t, a: at(t.x, t.y), s: 1, d: t.d, left: r.left, top: r.top + scrollY, w: r.width, h: r.height, fx: t.x - r.left + l, fy: t.y - r.top, doc: document.documentElement.scrollHeight };
    pages.classList.add('pinch'); pages.style.transform = `translate(${-l}px,0)`;
  };
  el.ontouchmove = e => {
    if (!g || e.touches.length < 2) return; if (e.cancelable) e.preventDefault();
    const t = two(e.touches), s = g.s = fit(zoom * t.d / g.d) / zoom; g.x = t.x; g.y = t.y;
    // 손을 뗐을 때 화면이 튀지 않도록, 스크롤로 갈 수 있는 데까지만 움직인다.
    const x = Math.min(0, Math.max(g.w * (1 - s * zoom), t.x - g.left - s * g.fx)), y = Math.min(scrollY, Math.max(scrollY + innerHeight - g.doc - (s - 1) * g.h, t.y - (g.top - scrollY) - s * g.fy));
    pages.style.transform = `translate(${x}px,${y}px) scale(${s})`; paint();
  };
  el.ontouchend = el.ontouchcancel = e => { if (!g || e.touches.length > 1) return; const { a, s, x, y } = g; g = null; pages.classList.remove('pinch'); pages.style.transform = ''; size(zoom * s, a, x, y); };
  if (o.url) try { // 사본을 두지 않기로 한 문서만 원본 서버의 PDF를 그린다
    say('원본 서버에서 불러오는 중입니다…'); const m = await import('../vendor/pdf.min.mjs'); m.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;
    const at = p => new URL('../vendor/' + p, import.meta.url).href; doc = await m.getDocument({ url: o.url, standardFontDataUrl: at('standard_fonts/'), cMapUrl: at('cmaps/'), cMapPacked: true, isEvalSupported: false }).promise; if (!live()) return; o.n = doc.numPages; say('');
  } catch (e) { return live() && fail(e); }
  for (let i = 0; i < o.n; i++) { const d = document.createElement('div'); d.className = 'page'; d.style.aspectRatio = `1/${o.ratio || 1.4142}`; pages.append(d); P.push({ d, n: i + 1 }); }

  // 조각 그림이 있는 쪽은 그림까지 받은 뒤에 겹친다. 먼저 겹치면 아직 지워지지 않은 원문 위에 한글이 얹혀 보인다.
  const over = p => {
    const put = () => { if (live() && p.pic && !p.d.querySelector('svg')) p.d.insertAdjacentHTML('beforeend', layer(p.ko, base, p.n)); };
    if (!p.pic || !p.ko) return; if (!p.ko[4]) return put();
    const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = put; im.src = `${base}p${p.n}.webp`;
    im.onerror = () => { p.ko = null; if (live()) say('일부 쪽은 한글 자료를 받지 못해 원문으로 보여 줍니다.'); }; // 원문을 덮지 못하면 글자가 겹치므로 원문만 보인다
  };
  function draw(p) {
    if (p.pic || p.busy) return; p.busy = 1;
    if (doc) return void doc.getPage(p.n).then(async g => {
      const v = g.getViewport({ scale: 1500 / g.getViewport({ scale: 1 }).width }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; p.d.style.aspectRatio = `${v.width}/${v.height}`;
      await g.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; if (live()) { p.d.prepend(p.pic = c); el.dataset.shown = 1; }
    }).catch(fail).finally(() => { p.busy = 0; });
    const im = new Image(); im.alt = `${p.n}쪽`; im.decoding = 'async'; if (o.guide) im.crossOrigin = 'anonymous'; if (p.n < 3) im.fetchPriority = 'high';
    im.onload = () => { const was = p.d.offsetHeight; p.busy = 0; p.d.style.aspectRatio = `${im.naturalWidth}/${im.naturalHeight}`; p.pic = im; if (live()) { el.dataset.shown = 1; over(p); if (aim !== null && p.d.offsetHeight !== was) go(aim); } };
    im.onerror = () => { p.busy = 0; im.remove(); if (live() && !p.bad) { p.bad = 1; fail(new Error('이미지 없음 ' + im.src)); } };
    im.src = `${base}${p.n}.webp`; p.d.prepend(im);
  }
  // 화면 가까이 있는 쪽만 그리고, 멀어진 쪽은 지워 메모리를 아낀다.
  function paint() { for (const p of P) { const r = p.d.getBoundingClientRect(); if (r.top < innerHeight * 2.5 && r.bottom > -innerHeight) draw(p);
    else if (p.pic && (r.bottom < -innerHeight * 6 || r.top > innerHeight * 7)) { p.d.replaceChildren(); p.pic = null; } } }
  const tick = () => { if (live()) paint(); else removeEventListener('scroll', tick); };
  // 단추로 간 자리(aim)는, 쪽 크기가 뒤늦게 정해져 밀리면 다시 맞춘다. 손을 대면 그만둔다.
  let aim = null; el.onpointerdown = el.onwheel = () => { aim = null; };
  function go(s) { aim = s; const [i, y] = jumps.get(s), r = P[i].d.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + y * r.height - el.querySelector('.vbar').offsetHeight - 6, behavior: 'instant' }); paint(); }
  function bar() {
    if (jumps.size < 2) return; const j = $('vjump'); j.hidden = false;
    j.innerHTML = [...jumps.keys()].sort((a, b) => a - b).map(s => `<button type="button" data-s="${s}">${NAMES[s]}</button>`).join('');
    j.onclick = e => { const b = e.target.closest('button'); if (b) go(+b.dataset.s); };
  }
  addEventListener('scroll', tick, { passive: true });
  ro = new ResizeObserver(() => paint()); ro.observe(pages);
  if (o.jumps) { if (o.end) jumps.set(0, [o.start - 1, 0]); for (const [s, pg] of o.jumps) jumps.set(s, [pg - 1, 0]); }
  else if (o.marks) for (const [s, pg, y = 0] of o.marks) jumps.set(s, [pg - 1, y]);
  bar(); if (o.end) go(0); else paint();
  if (o.plain) { if (o.guide && o.id) say('이 가이드는 아직 한글로 옮기지 않아 원문으로 보여 줍니다. 위쪽의 물음표를 누르면 <b>기호표</b>가 나옵니다.'); return void (el.dataset.ready = 1); }
  const t = await fetch(base + 'ko.json').then(r => r.ok ? r.json() : null).catch(() => null); if (!live()) return;
  if (t) {
    if (!o.jumps && !o.marks) for (const [s, pg, y] of t.j) jumps.set(s, [pg - 1, y]);
    t.p.forEach((k, i) => { if (P[i]) { P[i].ko = k; over(P[i]); } }); $('vko').hidden = !t.p.some(Boolean); if (!o.jumps && !o.marks) bar();
  } else say(navigator.onLine ? '한글 자료를 불러오지 못해 원문으로 보여 줍니다.' : '통신이 끊겨 원문으로 보여 줍니다.');
  if (t?.x) say('이 자료는 글자가 그림으로 되어 있어 일부가 원문으로 남아 있습니다. 위쪽의 물음표를 누르면 <b>기호표</b>가 나옵니다.');
  el.dataset.ready = 1;
}
