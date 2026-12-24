// 설정 창. 화면 밝기, 기기에 저장된 시트, 앱 정보와 안내 글을 담는다.
const $ = i => document.getElementById(i);
const KEEP = 'sheets-v2', SHEET = /\/(?:sheets|guides\/pages)\/([^/]+)\//; // 시트와 대응 가이드의 쪽 그림. 로고와 차 사진은 세지도 지우지도 않는다.
const ISSUE = 'https://github.com/jobless-fish/rescuesheet-KR/issues/new';
const SEND = 'https://script.google.com/macros/s/AKfycbwnRTcTiAGD8cBv3Ny76SAqE3WShPVPArhiTNfjuCplHT-TUEmH1IjZHL7W39qRvgDg/exec'; // 의견을 받는 앱스 스크립트(scripts/feedback.gs)의 웹 앱 주소. 비우면 GitHub 게시판으로 안내한다.
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = { close: svg('M6 6l12 12M18 6 6 18'), manual: svg('M12 6.5c-1.5-1.3-3.5-2-6-2H3v13.5h3.5c2.3 0 4.2.6 5.5 2 1.3-1.4 3.2-2 5.5-2H21V4.5h-3c-2.5 0-4.5.7-6 2zM12 6.5V20'),
  feedback: svg('M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7l-4 3v-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM12 7.5v4.5M12 15v.1'), about: svg('M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 11v5.5M12 7.5v.1'), next: svg('m9 5 7 7-7 7'), back: svg('m15 5-7 7 7 7'), clip: svg('m20 11.5-8.2 8.2a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8') };

const MAX = 5, LIMIT = 10e6; // 의견에 붙일 수 있는 파일 수와 크기의 합. scripts/feedback.gs의 값과 같아야 한다

const PAGES = {
  about: ['앱 정보', async o => `${o.source}<p>앱 버전 ${await version()}</p><p>글꼴은 프리텐다드(SIL Open Font License 1.1), PDF 표시는 PDF.js(Apache-2.0)를 씁니다.</p>`],
  manual: ['사용 설명서', () => `
    <h3>차 찾기</h3><ul><li>첫 화면에서 브랜드 로고를 누르거나, 검색창에 차 이름을 적습니다.</li><li>초성(ㅅㅌㅍ), 연식(싼타페 2019), 등급 숫자(520d)로도 찾을 수 있습니다.</li><li>트럭과 버스는 검색창 옆의 트럭 그림을 누르면 나옵니다.</li></ul>
    <h3>시트 보기</h3><ul><li>위쪽의 번호가 붙은 단추를 누르면 고전압 차단, 구조 같은 항목으로 바로 갑니다.</li><li>한글로 옮긴 시트는 원문 보기를 누르면 원본 그대로 보입니다. 뜻이 헷갈리면 원문을 확인하세요.</li><li>시트를 두 손가락으로 벌리면 시트만 커집니다. 마우스를 쓰는 컴퓨터에서는 위쪽의 더하기와 빼기 단추를 누릅니다.</li><li>시트를 연 화면 위쪽의 물음표를 누르면 기호표가 나옵니다. 차 사진 옆에 있는 마름모(동력원)의 뜻도 거기에 있습니다.</li><li>차 이름 옆의 별을 누르면 즐겨찾기에 모이고, 화면 아래의 별을 누르면 모아 볼 수 있습니다. 통신이 안 되는 곳에서도 쓰려면 즐겨찾기 화면에서 기기에 저장을 눌러 두세요.</li></ul>
    <h3>통신이 안 되는 곳에 대비하기</h3><ul><li>통신이 될 때 브랜드 화면에서 기기에 저장을 눌러 두면, 그 브랜드의 시트가 통신 없이도 열립니다.</li><li>저장한 뒤 자료가 바뀌면 앱을 열 때 새 자료로 바꿉니다. 받지 못했으면 화면에 알리고, 그때까지는 저장해 둔 자료로 열립니다.</li><li>아이폰은 홈 화면에 추가한 앱에서 저장해 주세요. Safari에 저장한 것은 한동안 열지 않으면 아이폰이 지울 수 있습니다.</li><li>카카오톡처럼 다른 앱 안에서 열린 화면에서는 저장되지 않을 수 있습니다. Safari나 Chrome에서 열어 주세요.</li><li>출동 전에 비행기 모드로 바꿔 시트가 열리는지 확인해 두면 확실합니다.</li></ul>
    <h3>앱으로 설치하기</h3><ul><li>스토어를 거치지 않고 홈 화면에 앱으로 설치할 수 있습니다. 설치해서 열면 주소창이 없어 시트가 더 넓게 보입니다.</li><li>첫 화면 위의 설치를 누르면 안드로이드는 설치 창이 바로 뜨고, 아이폰은 설치 순서가 나옵니다. 그 안내를 닫았다면 첫 화면 맨 아래의 앱으로 설치하기를 누르세요.</li><li>고친 내용은 앱을 다시 열면 자동으로 바뀌므로 새로 받지 않아도 됩니다.</li></ul>`],
  feedback: ['의견 보내기', async o => {
    if (!SEND) return `<h3>앱에 대한 의견, 번역 오류</h3><p>GitHub 게시판에 남겨 주세요. 로그인이 필요하고, 적은 글은 누구나 볼 수 있습니다. 이름이나 연락처, 현장 정보는 적지 마세요.</p>
    <p><a class="go" target="_blank" rel="noopener" href="${ISSUE}?body=${encodeURIComponent(`\n\n---\n보던 화면: ${o.where}\n앱 버전: ${await version()}`)}">GitHub에서 의견 쓰기</a></p>`;
    return `<p>번역 오류, 잘못된 시트, 고칠 점을 적어 주세요. 로그인 없이 보낼 수 있고, 적은 글은 운영자만 봅니다.</p>
    <form id="fb"><label for="fbName">이름</label><input id="fbName" maxlength="20" required autocomplete="off" placeholder="별명도 괜찮습니다">
    <label for="fbText">내용</label><textarea id="fbText" rows="5" maxlength="3000" required></textarea>
    <button type="button" id="fbAdd">${ICON.clip}<span>사진이나 PDF 첨부</span><small>${MAX}개, ${LIMIT / 1e6}MB까지</small></button><input type="file" id="fbFile" accept="image/*,application/pdf,.pdf" multiple hidden aria-label="첨부할 파일"><ul id="fbList"></ul><p id="fbNote" role="status"></p>
    <p class="hint">보던 화면과 앱 버전이 함께 전달됩니다. 연락처, 사고 장소, 환자 정보를 적거나 번호판, 얼굴, 사고 현장이 나온 사진을 올리지 마세요.</p>
    <button id="fbGo">보내기</button><p id="fbMsg" role="status"></p></form>`;
  }],
  privacy: ['개인정보 처리방침', () => `
    <p>이 앱에는 회원 가입이 없고, ${SEND ? '의견 보내기에 직접 적거나 첨부한 것 말고는 ' : ''}이름, 연락처, 위치 같은 개인정보를 모으지 않습니다. 광고, 방문 분석 도구, 쿠키도 쓰지 않습니다.</p>
    <h3>이 기기에만 남는 것</h3><ul><li>화면 밝기, 한글과 원문 중 고른 것, 사용 전 확인을 눌렀는지</li><li>즐겨찾기한 차</li><li>열어 본 시트와 저장한 시트</li>${SEND ? '<li>의견 보내기에 적은 이름과 아직 보내지 않은 글</li>' : ''}</ul><p>검색어는 기기 밖으로 보내지 않습니다. 시트는 설정에서 지울 수 있고, 나머지는 브라우저 설정에서 이 사이트의 데이터를 지우면 없어집니다.</p>
    <h3>앱이 접속하는 곳</h3><ul><li>GitHub: 앱과 시트를 내려받습니다. GitHub는 보안을 위해 방문자의 IP 주소를 기록합니다.</li><li>Euro NCAP: 사본을 두지 않은 일부 시트를 열 때만 접속합니다.</li>${SEND ? '<li>Google: 의견을 보낼 때만 접속합니다.</li>' : ''}</ul>
    <h3>의견 보내기</h3><p>${SEND ? '적은 이름과 글, 첨부한 파일, 보던 화면, 앱 버전, 보낸 때가 운영자의 구글 드라이브에 저장되고, 운영자에게 디스코드나 이메일로 알림이 갑니다. 공개되지 않습니다. 사진은 크기를 줄이면서 찍은 위치와 기기 정보를 빼고 보내고, PDF는 고치지 않고 그대로 보냅니다.' : '의견 쓰기를 누르면 GitHub로 이동합니다. 그곳에 적은 글은 공개되며 GitHub의 개인정보 방침을 따릅니다.'}</p><p>시행일 2026년 12월 24일</p>`],
  disclaimer: ['면책 조항', o => `
    <ul><li>이 앱은 차량 제조사, Euro NCAP, 한국교통안전공단과 관계없는 비공식, 비상업 도구입니다.</li>
    <li><b>현장 지휘관의 판단과 소방청 표준작전절차가 우선입니다.</b></li>
    <li>유럽 시트는 유럽 판매 사양 기준이라 국내 차량과 배터리, 에어백 위치가 다를 수 있습니다.</li>
    <li>외국어 시트의 한글은 이 앱이 옮긴 것입니다. 제조사 공식 번역이 아니며 구조 전문가의 검수를 받지 않았습니다. 원문 보기로 함께 확인하세요.</li>
    <li>자료는 ${o.date} 기준 사본입니다. 그 뒤에 바뀐 내용은 들어 있지 않을 수 있습니다.</li>
    <li>자료의 정확성과 완전성을 보증하지 않으며, 이 앱을 사용해 생긴 결과에 책임지지 않습니다.</li>
    <li>시트의 원저작자는 각 차량 제조사입니다. 권리자가 요청하면 해당 자료를 내립니다.</li></ul>`],
};

// 기기에 담긴 앱의 버전. 서비스워커를 쓰지 못하는 브라우저에서는 알 수 없다.
async function version() { try { return (await caches.keys()).filter(k => k.startsWith('app-')).sort().pop()?.slice(4) || '확인할 수 없음'; } catch { return '확인할 수 없음'; } }

async function saved() {
  const ids = new Set(); let size = 0;
  const c = await caches.open(KEEP), [Q, A] = await Promise.all([c.keys(), c.matchAll()]); // 둘은 같은 차례로 나온다
  for (const [i, r] of A.entries()) { const m = SHEET.exec(Q[i]?.url); if (m) { ids.add(m[1]); size += +r.headers.get('content-length') || (await r.blob()).size; } }
  return { n: ids.size, mb: size < 1e6 ? '1MB 미만' : `약 ${Math.round(size / 1e6).toLocaleString()}MB` };
}
async function wipe() { const c = await caches.open(KEEP); await Promise.all((await c.keys()).filter(q => SHEET.test(q.url)).map(q => c.delete(q))); }

async function store(o) {
  const box = $('svBox'), put = h => { if (box.isConnected) box.innerHTML = h; return box.isConnected; };
  if (!('caches' in window)) return put('<p>이 브라우저에서는 시트를 저장할 수 없습니다.</p>');
  try {
    const { n, mb } = await saved();
    if (o.busy()) return put('<p>시트를 저장하는 중입니다. 끝난 뒤에 용량을 보고 지울 수 있습니다.</p>');
    if (!n) return put('<p>저장된 시트가 없습니다. 브랜드 화면에서 기기에 저장을 누르면 통신이 끊겨도 열립니다.</p>');
    const old = await o.stale(), info = `<p><b>${n.toLocaleString()}건, ${mb}</b><br>기기에 저장한 시트와 한 번 열어 본 쪽입니다.${old ? ` <b>${old}건은 새 자료를 아직 받지 못했습니다.</b>` : ''}</p>`;
    if (!put(`<div class="svrow">${info}<button type="button" id="svDel">모두 지우기</button></div>`)) return;
    $('svDel').onclick = () => {
      put('<p><b>저장된 시트를 모두 지울까요?</b><br>지우면 통신이 안 되는 곳에서 열리지 않습니다.</p><div class="two"><button type="button" id="svNo">취소</button><button type="button" id="svYes">지우기</button></div>');
      $('svNo').onclick = () => store(o); $('svNo').focus();
      $('svYes').onclick = async () => { if (o.busy()) return store(o); put('<p>지우는 중입니다…</p>'); try { await wipe(); await o.forget(); } catch (e) { console.error(e); } store(o); };
    };
  } catch (e) { console.error(e); put('<p>저장된 시트를 확인하지 못했습니다.</p>'); }
}

// 의견 쓰기. 보내지 못한 글은 기기에 남겨 두어 다시 열어도 그대로 있다.
const WHY = { long: '글이 너무 깁니다. 3,000자 안으로 줄여 주세요.', full: '오늘은 의견을 더 받을 수 없습니다. 글은 남겨 두었으니 내일 다시 보내 주세요.', empty: '이름과 내용을 적어 주세요.',
  big: `첨부는 ${MAX}개, 모두 합쳐 ${LIMIT / 1e6}MB까지입니다. 파일을 빼고 다시 보내 주세요.`, type: '사진과 PDF만 첨부할 수 있습니다.', files: '오늘은 파일을 더 받을 수 없습니다. 파일을 빼고 글만 보내 주세요.' };
let sending = false, adding = false, files = []; // 첨부는 [이름, 내용]으로 담고, 앱을 닫으면 사라진다

// 사진을 읽을 만한 크기의 JPG로 다시 그린다. 이때 찍은 위치와 기기 정보가 빠진다. 세로로 긴 화면 갈무리도 글자가 보이도록 긴 변보다 넓이로 줄인다.
async function redraw(f) {
  const u = URL.createObjectURL(f), im = new Image();
  try {
    im.src = u; await im.decode(); const w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, Math.sqrt(6e6 / (w * h)), 8000 / Math.max(w, h)), c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); if (!b) throw new Error('그림을 바꾸지 못함'); return b;
  } finally { URL.revokeObjectURL(u); }
}
async function pack(f) {
  if ((await f.slice(0, 1024).text()).includes('%PDF-')) return [f.name, f];
  if (/^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i.test(f.name)) return [f.name.replace(/\.\w+$/, '') + '.jpg', await redraw(f)];
  throw new Error('type');
}
const text64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(r.error); r.readAsDataURL(b); });
function write(o) {
  const F = $('fb'), N = $('fbName'), T = $('fbText'), M = $('fbMsg'), B = $('fbGo'), A = $('fbAdd'), I = $('fbFile'), U = $('fbList'), K = $('fbNote'), old = o.store.get('draft', {}), busy = () => {
    N.readOnly = T.readOnly = sending; B.disabled = sending || adding; A.disabled = B.disabled || files.length >= MAX; B.textContent = sending ? '보내는 중입니다…' : adding ? '파일을 준비하는 중입니다…' : '보내기';
    U.replaceChildren(...files.map((f, i) => { const li = document.createElement('li'), n = document.createElement('span'), s = document.createElement('small'), x = document.createElement('button'), z = f[1].size; n.textContent = f[0]; s.textContent = z < 1e5 ? Math.ceil(z / 1e3) + 'KB' : (z / 1e6).toFixed(1) + 'MB';
      x.type = 'button'; x.disabled = B.disabled; x.innerHTML = ICON.close; x.setAttribute('aria-label', f[0] + ' 빼기'); x.onclick = () => { files.splice(i, 1); K.textContent = M.textContent = ''; busy(); A.focus({ focusVisible: false }); }; li.append(n, s, x); return li; }));
  };
  N.value = old.name || ''; T.value = old.text || ''; busy();
  F.oninput = () => { M.textContent = ''; o.store.set('draft', { name: N.value, text: T.value }); };
  A.onclick = () => I.click();
  I.onchange = async () => {
    const pick = [...I.files]; I.value = ''; if (!pick.length || sending || adding) return;
    adding = true; K.textContent = M.textContent = ''; busy(); const bad = [];
    for (const f of pick) {
      if (files.length >= MAX) { bad.push(`${MAX}개까지만 첨부할 수 있어 나머지는 넣지 않았습니다.`); break; }
      try { const p = await pack(f); if (files.reduce((s, q) => s + q[1].size, p[1].size) > LIMIT) bad.push(`${f.name}: 모두 합쳐 ${LIMIT / 1e6}MB를 넘어 넣지 않았습니다.`); else files.push(p); }
      catch (x) { console.error(x); bad.push(`${f.name}: ${x.message === 'type' ? WHY.type : '열 수 없는 사진입니다. JPG나 PNG로 바꿔 주세요.'}`); }
    }
    adding = false; if (!F.isConnected) { if ($('fb')) write(o); return; } busy(); K.textContent = bad.join('\n'); if (bad.length) K.scrollIntoView({ block: 'nearest' });
  };
  F.onsubmit = async e => {
    e.preventDefault(); if (sending || adding) return;
    const name = N.value.trim(), text = T.value.trim(); if (!name || !text) { M.textContent = WHY.empty; return; }
    sending = true; busy(); M.textContent = '';
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 40000 + files.reduce((s, f) => s + f[1].size, 0) / 50); let r = {}; // 큰 파일은 느린 통신에서도 다 올라갈 만큼 더 기다린다
    // 글자로만 보내야 다른 주소로 보낼 때 브라우저가 미리 묻지 않는다. 앱스 스크립트는 그 물음에 답하지 못한다.
    try {
      const add = await Promise.all(files.map(async f => ({ name: f[0], data: await text64(f[1]) })));
      r = await (await fetch(SEND, { method: 'POST', credentials: 'omit', signal: stop.signal, body: JSON.stringify({ name, text, where: o.where, screen: o.screen, version: await version(), ...(add.length ? { files: add } : {}) }) })).json();
    } catch (x) { console.error(x); }
    clearTimeout(t); sending = false;
    const lost = r.ok && files.length && r.files !== files.length; if (r.ok) { o.store.set('draft', { name, text: '' }); files = []; }
    if (!F.isConnected) { if ($('fb')) write(o); return; }
    if (r.ok) { F.innerHTML = `<p class="sent" role="status" tabindex="-1"><b>의견을 보냈습니다. 고맙습니다.</b>${lost ? '<br>글은 전해졌지만 첨부한 파일은 저장되지 않았습니다.' : ''}</p>`; F.firstChild.focus(); return; }
    busy(); M.textContent = WHY[r.why] || '보내지 못했습니다. 글은 남겨 두었으니 통신이 되는 곳에서 다시 눌러 주세요.'; M.scrollIntoView({ block: 'nearest' });
  };
}

export function openSettings(o) {
  const d = $('set'); let sub = '', y = 0;
  const row = k => `<button type="button" class="mrow" data-p="${k}">${ICON[k]}<span>${PAGES[k][0]}</span>${ICON.next}</button>`, link = k => `<button type="button" class="mlink" data-p="${k}">${PAGES[k][0]}</button>`;
  const main = () => {
    const now = o.store.get('theme', '') || ''; sub = '';
    d.setAttribute('aria-label', '설정');
    d.innerHTML = `<div class="dbar slim"><b>설정</b><button type="button" id="closeSet" aria-label="닫기">${ICON.close}</button></div>
      <fieldset class="seg"><legend>화면 밝기</legend><div>${[['', '기기 설정'], ['light', '밝게'], ['dark', '어둡게']].map(([v, n]) => `<label><input type="radio" name="theme" value="${v}"${v === now ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>
      <section class="sv"><h3>기기에 저장된 시트</h3><div id="svBox" aria-live="polite"><p>확인하는 중입니다…</p></div></section>
      <div class="menu">${row('about')}${row('manual')}${row('feedback')}<div class="links">${link('privacy')}${link('disclaimer')}</div></div>`;
    $('closeSet').onclick = () => d.close(); store(o);
  };
  const open = async k => {
    y = d.scrollTop; const [t, f] = PAGES[k], h = await f(o); sub = k; d.setAttribute('aria-label', t);
    d.innerHTML = `<div class="sbar"><button type="button" id="setBack" aria-label="설정으로">${ICON.back}</button><b>${t}</b></div><div class="doc">${h}</div>`;
    d.scrollTop = 0; $('setBack').onclick = back; $('setBack').focus({ focusVisible: false }); if ($('fb')) write(o);
  };
  const back = () => { const k = sub; main(); d.scrollTop = y; d.querySelector(`[data-p=${k}]`).focus({ preventScroll: true, focusVisible: false }); };
  d.onclick = e => { if (e.target === d) return d.close(); const b = e.target.closest('[data-p]'); if (b) open(b.dataset.p); };
  d.onchange = e => { if (e.target.name !== 'theme') return; o.store.set('theme', e.target.value); window.paintTheme?.(e.target.value); };
  d.oncancel = e => { if (e.target !== d) return; if (sub) { e.preventDefault(); back(); } }; // 안내 글에서 Esc나 기기의 뒤로 가기를 누르면 설정으로 돌아간다. 파일 고르기를 그만둔 것도 이 이름으로 올라오므로 가려낸다
  main(); d.showModal(); d.scrollTop = 0;
}
