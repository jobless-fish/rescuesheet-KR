// 구조 시트 뷰어. 저장소에 담아 둔 쪽 이미지를 바로 띄우고, 글자 위치(t.json)로 용어집과 정확히 일치하는 문구 위에만 한글을 겹친다.
// 사본이 없는 문서(두꺼운 대응 가이드)만 PDF를 받아 같은 자리에 그린다.
import { toBlocks, match, key } from './blocks.js';
import { DICT, SECTIONS, SECTIONS_KO } from './glossary.js';

const at = p => new URL(p, import.meta.url).href;
let run = 0, task = null, ro = null, lib = null;
export function close() { run++; ro?.disconnect(); task?.destroy(); task = null; }

const dir = s => `sheets/${s.id}/`;
export const files = s => [...(s.jumps ? [] : [dir(s) + 't.json']), ...Array.from({ length: s.n }, (_, i) => `${dir(s)}${i + 1}.webp`)];

// 한 번 받은 파일은 기기에 남겨 통신이 끊겨도 열린다.
async function load(url, tell) {
  let box = null; try { box = await caches.open('sheets-v2'); } catch { /* 저장소를 쓸 수 없는 환경 */ }
  const hit = await box?.match(url); if (hit) return hit.arrayBuffer();
  const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status);
  const total = +r.headers.get('content-length') || 0, parts = []; let n = 0;
  for (const rd = r.body.getReader(); ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; tell(n, total); }
  const blob = new Blob(parts, { type: 'application/pdf' }); try { await box?.put(url, new Response(blob)); } catch { /* 저장 공간 부족 */ }
  return blob.arrayBuffer();
}

export async function show(el, o) {
  close(); const me = ++run, live = () => me === run;
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const korean = o.lang === 'KO', P = [], jumps = new Map(); let on = o.store.get('ko', true), zoom = 1, hits = 0, words = 0;
  const seg = o.docs.length > 1 ? `<div class="docs">${o.docs.map(d => `<a href="#${d.h}"${d.h === o.h ? ' aria-current="page"' : ''}>${d.n}<small>${esc(d.s)}</small></a>`).join('')}</div>` : '';
  el.innerHTML = `<div class="vbar"><div class="wrap"><button type="button" id="vback" aria-label="목록으로"><svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg></button><b>${esc(o.title)}</b>
      <button type="button" id="vko" aria-pressed="${on}"${korean ? ' hidden' : ''}>한글</button><button type="button" id="vlg">기호표</button><button type="button" id="vout" aria-label="축소">－</button><button type="button" id="vin" aria-label="확대">＋</button></div>
    <div class="jump" id="vjump" hidden></div></div>
    <div class="wrap"><div class="car">${o.head}<span class="tx"><b>${esc(o.title)}</b><small>${esc(o.sub)}</small></span>${o.badge}</div>${seg}<p id="msg" role="status" hidden></p></div>
    <div class="vrow"><div id="pages" class="${on ? '' : 'koff'}"></div><aside class="vside">${o.legendHtml()}</aside></div><p class="src wrap">자료 출처: ${o.from} · ${o.date} · 원저작자는 차량 제조사</p>`;
  delete el.dataset.shown; delete el.dataset.ready;
  const $ = i => el.querySelector('#' + i), pages = $('pages'), msg = $('msg');
  const say = h => { msg.hidden = !h; msg.innerHTML = h || ''; };
  const fail = e => { console.error(e); say(`<b>시트를 열지 못했습니다.</b> ${navigator.onLine ? '잠시 뒤 다시 눌러 주세요.' : '통신이 끊겨 있고, 이 시트는 기기에 저장된 적이 없습니다.'} <button type="button" id="vre">다시 열기</button>`); $('vre').onclick = () => show(el, o); };
  $('vback').onclick = o.back; $('vlg').onclick = o.openLegend;
  $('vko').onclick = () => { on = !on; o.store.set('ko', on); $('vko').setAttribute('aria-pressed', on); pages.classList.toggle('koff', !on); };
  const z = d => { zoom = Math.min(4, Math.max(1, zoom + d)); pages.style.setProperty('--z', zoom); fit(); };
  $('vin').onclick = () => z(.5); $('vout').onclick = () => z(-.5);
  pages.addEventListener('click', e => e.target.closest('.tr')?.classList.toggle('off'));
  const add = ratio => { const d = document.createElement('div'); d.className = 'page'; d.style.aspectRatio = `1/${ratio}`; pages.append(d); const p = { d, busy: 0, stale: 1 }; P.push(p); return p; };

  // 쪽마다 { w: 원본 너비(pt), h, L: 글자 줄 }을 받아 한글 자리와 장 바로가기를 찾는다.
  function read(p, i, { w, h, turned, L }) {
    p.w = w; words += L.length; if (turned) return;
    const blocks = toBlocks(L);
    for (const b of blocks) for (const l of b) { const k = key(l.s); if (l.s.length < 70) SECTIONS.forEach(([n, c, re], s) => { if (re.test(k) && !jumps.has(s)) jumps.set(s, { n, c, i, y: (h - l.y - l.h) / h }); }); }
    p.marks = match(blocks, DICT).map(m => {
      const L = m.lines, x = Math.min(...L.map(l => l.x)), r = Math.max(...L.map(l => l.x + l.w)), top = Math.max(...L.map(l => l.y + l.h * .86)), bot = Math.min(...L.map(l => l.y - l.h * .27));
      return { ko: (m.lead ? m.lead + ' ' : '') + m.ko, src: m.src, x, y: h - top, w: r - x, h: top - bot, f: L[0].h };
    });
    hits += p.marks.length;
  }
  // 원문이 있던 자리만 덮는다. 자리가 모자라면 바탕색만 있는 빈 공간으로만 넓히고, 그래도 모자라면 글자를 줄인다.
  function overlay(p) {
    p.d.querySelectorAll('.tr').forEach(e => e.remove()); if (!p.marks?.length || !p.pic) return;
    let cv = p.pic; // 시트 이미지(img) 또는 PDF를 그린 화면(canvas)
    if (cv.tagName === 'IMG') { const im = cv; cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight; cv.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0); }
    const g = cv.getContext('2d', { willReadFrequently: true }), s = p.d.clientWidth / p.w, c = cv.width / p.w, fr = document.createDocumentFragment(), boxes = [];
    for (const m of p.marks) {
      const X = Math.max(0, Math.floor(m.x * c) - 1), Y = Math.max(0, Math.floor(m.y * c)), W = Math.ceil(m.w * c) + 2, H = Math.ceil(m.h * c);
      const EX = Math.min(Math.ceil(Math.max(m.f * 7, m.w * .5) * c), cv.width - X - W), EY = Math.min(Math.ceil(m.f * 1.3 * c), cv.height - Y - H);
      let bg = [255, 255, 255], ex = 0, ey = 0, t0 = 0, b0 = H;
      try {
        const IW = W + Math.max(0, EX), IH = H + Math.max(0, EY), px = g.getImageData(X, Y, IW, IH).data;
        const q = g.getImageData(Math.max(0, X - 2), Math.min(cv.height - 1, Y + (H >> 1)), 1, 1).data; if (q[3]) bg = q;
        const same = (x, y) => { const i = (y * IW + x) * 4; return Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]) < 30; };
        // 표나 상자의 테두리 선이 글자 칸에 걸쳐 있으면 선은 남긴다.
        const rule = y => { let n = 0; for (let x = 0; x < W; x++) if (!same(x, y)) n++; return n > W * .8; }, fs = m.f * c;
        for (let y = Math.max(0, Math.floor(H - fs * .4)); y < H; y++) if (rule(y)) { b0 = y; break; }
        for (let y = 0; y < fs * .25; y++) if (rule(y)) t0 = y + 1;
        right: for (let x = W; x < IW; x++) { for (let y = t0; y < b0; y++) if (!same(x, y)) break right; ex = x - W + 1; }
        ex = Math.max(0, ex - Math.ceil(2 * c));
        down: for (let y = H; y < IH; y++) { for (let x = 0; x < W + ex; x++) if (!same(x, y)) break down; ey = y - H + 1; }
        ey = b0 < H ? b0 - H : Math.max(0, ey - Math.ceil(c));
      } catch { /* 기본 흰색 */ }
      const lum = (bg[0] * 299 + bg[1] * 587 + bg[2] * 114) / 1000, e = document.createElement('span'), k = s / c;
      e.className = 'tr'; e.textContent = m.ko; e.title = m.src; e.lang = 'ko';
      e.style.cssText = `left:${X / cv.width * 100}%;top:${Y / cv.height * 100}%;width:${(W + ex) * k}px;background-image:linear-gradient(rgb(${bg[0]},${bg[1]},${bg[2]}) 0 0);background-size:${W * k}px ${(b0 - t0) * k}px;background-position:0 ${t0 * k}px;min-height:${b0 * k}px;font-size:${m.f * s * .96}px;${lum < 120 ? 'color:#fff' : ''}`;
      boxes.push([e, (W + ex) * k, (H + ey) * k, m.f * s]); fr.append(e);
    }
    p.d.append(fr);
    for (const [e, w, h, f0] of boxes) for (let f = f0 * .96; f > f0 * .5 && (e.offsetHeight > h + 1 || e.scrollWidth > w + 1);) e.style.fontSize = (f *= .94) + 'px';
  }
  let render = null; // PDF로 여는 문서에서만 쓴다.
  function draw(p) {
    if (p.busy || !p.stale) return; p.stale = 0;
    if (!render) { if (p.pic) return overlay(p); p.busy = 1;
      const im = new Image(); im.alt = `${P.indexOf(p) + 1}쪽`; im.decoding = 'async'; if (P.indexOf(p) < 2) im.fetchPriority = 'high';
      im.onload = () => { p.busy = 0; p.d.style.aspectRatio = `${im.naturalWidth}/${im.naturalHeight}`; p.pic = im; if (live()) { el.dataset.shown = 1; overlay(p); } };
      im.onerror = () => { p.busy = 0; im.remove(); if (live() && !p.bad) { p.bad = 1; fail(new Error('이미지 없음 ' + im.src)); } };
      im.src = `${dir(o)}${P.indexOf(p) + 1}.webp`; p.d.prepend(im); return; }
    p.busy = 1; render(p).then(cv => { if (!live()) return; p.pic?.remove(); p.d.prepend(p.pic = cv); el.dataset.shown = 1; overlay(p); }).catch(e => live() && console.error(e)).finally(() => { p.busy = 0; if (live() && p.stale) requestAnimationFrame(tick); });
  }
  // 화면 가까이 있는 쪽만 그리고, 멀어진 쪽은 지워 메모리를 아낀다.
  function paint() { for (const p of P) { const r = p.d.getBoundingClientRect(); if (r.top < innerHeight * 2.5 && r.bottom > -innerHeight) draw(p);
    else if (!p.busy && p.pic && (r.bottom < -innerHeight * 6 || r.top > innerHeight * 7)) { p.d.replaceChildren(); p.pic = null; p.stale = 1; } } }
  function fit() { for (const p of P) p.stale = 1; paint(); }
  const tick = () => { if (live()) paint(); else removeEventListener('scroll', tick); };
  function go(s) { const t = jumps.get(s), r = P[t.i].d.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + t.y * r.height - el.querySelector('.vbar').offsetHeight - 6, behavior: 'instant' }); paint(); }
  function bar() {
    if (jumps.size < 2) return; const j = $('vjump'); j.hidden = false;
    j.innerHTML = [...jumps].sort((a, b) => a[0] - b[0]).map(([s, { n, c }]) => `<button type="button" data-s="${s}" style="background:${c}${c === '#1414ff' ? ';color:#fff' : ''}">${n}</button>`).join('');
    j.onclick = e => { const b = e.target.closest('button'); if (b) go(+b.dataset.s); };
  }
  addEventListener('scroll', tick, { passive: true });
  let lastW = 0; ro = new ResizeObserver(() => { const w = pages.clientWidth; if (Math.abs(w - lastW) > 2) { lastW = w; fit(); } }); ro.observe(pages);

  if (o.id) {
    const T = o.jumps ? null : fetch(dir(o) + 't.json').then(r => r.ok ? r.json() : null).catch(() => null);
    for (let i = 0; i < o.n; i++) add(o.ratio || 1.4142);
    if (o.jumps) { if (o.end) jumps.set(0, { n: SECTIONS_KO[0][0], c: SECTIONS_KO[0][1], i: o.start - 1, y: 0 }); for (const [s, pg] of o.jumps) jumps.set(s, { n: SECTIONS_KO[s][0], c: SECTIONS_KO[s][1], i: pg - 1, y: 0 }); }
    bar(); if (o.end) go(0); else paint(); o.done();
    const t = await T; if (!live()) return;
    if (t) { t.forEach(([w, h, turned, L], i) => P[i] && read(P[i], i, { w, h, turned, L: L.map(([x, y, w, h, s]) => ({ x, y, w, h, s })) })); bar(); for (const p of P) if (p.pic) overlay(p); }
  } else {
    if (o.framed) return say('<b>이 가이드는 미리보기에 담지 못했습니다.</b> 앱 주소에서는 이 자리에서 바로 열립니다.');
    try {
      say('가이드를 불러오는 중입니다…');
      const [data, m, { toLines }] = await Promise.all([load(o.url, (n, t) => { if (live()) msg.textContent = `가이드를 내려받는 중입니다… ${(n / 1048576).toFixed(1)}MB${t ? ` / ${(t / 1048576).toFixed(1)}MB` : ''}`; }), lib ??= import('../vendor/pdf.min.mjs'), import('./blocks.js')]);
      if (!live()) return; m.GlobalWorkerOptions.workerSrc = at('../vendor/pdf.worker.min.mjs');
      task = m.getDocument({ data: new Uint8Array(data), standardFontDataUrl: at('../vendor/standard_fonts/'), cMapUrl: at('../vendor/cmaps/'), cMapPacked: true, isEvalSupported: false });
      const doc = await task.promise; if (!live()) return; say(''); o.done();
      render = async p => {
        const pg = p.pg ??= await doc.getPage(P.indexOf(p) + 1), v = pg.getViewport({ scale: 1 }); p.w = v.width; p.d.style.aspectRatio = `${v.width}/${v.height}`;
        const vp = pg.getViewport({ scale: Math.min(p.d.clientWidth * Math.min(devicePixelRatio || 1, 2.5), 3200) / v.width }), cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
        await pg.render({ canvasContext: cv.getContext('2d', { willReadFrequently: true }), viewport: vp }).promise; return cv;
      };
      const v1 = (await doc.getPage(1)).getViewport({ scale: 1 }); for (let i = 0; i < doc.numPages; i++) add(v1.height / v1.width); paint();
      for (let i = 0; i < Math.min(doc.numPages, 60); i++) {
        const pg = await doc.getPage(i + 1), [x0, y0, x1, y1] = pg.view, L = toLines((await pg.getTextContent()).items).map(l => ({ ...l, x: l.x - x0, y: l.y - y0 })); if (!live()) return;
        read(P[i], i, { w: x1 - x0, h: y1 - y0, turned: pg.rotate, L }); if (P[i].pic) overlay(P[i]);
      }
      bar();
    } catch (e) { if (!live()) return; lib = null; return fail(e); }
  }
  if (!korean && (words < 25 || !hits)) say('이 시트는 글자가 그림으로 되어 있어 한글을 겹쳐 표시할 수 없습니다. <b>기호표</b>와 함께 보세요.');
  el.dataset.ready = `${hits}/${words}`;
}
