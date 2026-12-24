// 스토어 없이 홈 화면에 앱으로 설치하기. 설치해서 열면 주소창이 없다.
// 안드로이드의 Chrome 계열은 브라우저의 설치 창을 바로 띄우고, 그럴 수 없는 아이폰 등에서는 순서를 보여 준다.
const UA = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), ANDROID = /Android/.test(UA);
const INNER = /KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|\bLine\/|; wv\)/i.test(UA); // 다른 앱 안에서 열린 화면. 여기서는 설치할 수 없다.
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const SHARE = svg('M12 14.5V3.5M8 7l4-3.8L16 7M8 10.5H5.5v10h13v-10H16'), PLUS = svg('M6 3.5h12A2.5 2.5 0 0 1 20.5 6v12a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18V6A2.5 2.5 0 0 1 6 3.5zM12 8v8M8 12h8'), DOTS = '<svg class="dots" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.1M12 12h.1M19 12h.1"/></svg>', DOWN = svg('m6 9.5 6 6 6-6'), MORE = '<svg class="dots" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v.1M12 12v.1M12 19v.1"/></svg>', CHECK = svg('m5 12.5 4.5 4.5L19 7.5'), CROSS = svg('M6 6l12 12M18 6 6 18');
const CHROME = ANDROID && !INNER && /Chrome\//.test(UA) && !/SamsungBrowser|EdgA|OPR|Whale/.test(UA) && 'getInstalledRelatedApps' in navigator;
const TOCHROME = `<a class="go" href="intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end">Chrome으로 열기</a>`;
let store, ready = null, changed = () => {}, wake = () => {}, short = false; // short: 정식 앱이 아니라 바로가기로 열린 화면

export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const mark = v => { if (!!store.get('app', 0) !== v) { store.set('app', v ? 1 : 0); changed(); } }, wait = ms => new Promise(r => setTimeout(r, ms));
// 정식 앱으로 설치됐는지 Chrome에 묻는다. manifest의 related_applications에 적은 자기 자신을 찾는 방식이고, 바로가기는 세지 않는다. 물을 수 없는 브라우저에서는 null.
async function real() { if (!CHROME) return null; try { return (await navigator.getInstalledRelatedApps()).length > 0; } catch { return null; } }

export function setup(s, onChange) {
  store = s; changed = onChange;
  real().then(v => { if (v === null) { if (installed()) mark(true); } else { short = installed() && !v; mark(v); if (short) changed(); } });
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ready = e; mark(false); wake(); }); // 설치돼 있으면 오지 않는다. 왔다면 지운 것이다.
  addEventListener('appinstalled', () => { ready = null; if (!CHROME) mark(true); }); // Chrome은 설치가 끝나기 전에도 이 신호를 보내므로 믿지 않고 follow에서 확인한다
}
// 첫 화면 맨 아래의 작은 단추. 위의 안내를 닫았거나 위의 안내가 나오지 않는 컴퓨터에서도 설치할 길을 남긴다. 바로가기로 열린 화면에서는 정식 앱으로 바꾸는 길을 보여 준다.
export const again = () => card() || window.top !== window.self || (installed() ? !short : store.get('app', 0)) ? '' : '<button type="button" class="again">앱으로 설치하기</button>';

// 첫 화면 맨 위의 안내. 휴대전화와 태블릿의 브라우저에서만 나오고, 닫으면 다시 나오지 않는다.
export const card = () => !(IOS || ANDROID) || window.top !== window.self || installed() || store.get('app', 0) || store.get('noapp', 0) ? ''
  : `<div class="getapp"><img src="icons/icon-192.png" alt="" width="44" height="44"><span><b>앱으로 설치하기</b><small>주소창 없이 넓게 보기</small></span><button type="button" class="yes">설치</button><button type="button" class="no" aria-label="설치 안내 닫기">${svg('M6 6l12 12M18 6 6 18')}</button></div>`;
export const dismiss = () => { store.set('noapp', 1); changed(); };

function steps() {
  const inner = !INNER ? '' : ANDROID ? `<p><b>지금은 다른 앱 안에서 열린 화면이라 설치할 수 없습니다.</b> Chrome으로 연 뒤 첫 화면의 설치를 누르세요.</p>${TOCHROME}<p>열리지 않으면 그 앱의 메뉴에서 다른 브라우저로 열기를 고르세요.</p>` : '<p><b>지금은 다른 앱 안에서 열린 화면이라 설치할 수 없습니다.</b> 그 앱의 메뉴에서 다른 브라우저로 열기를 고른 뒤 아래 순서대로 하세요.</p>';
  if (IOS) return `${inner}<ol><li>${DOTS}<span>주소창 옆의 <b>점 세 개</b> 단추를 누릅니다. 없으면 다음 순서부터 하세요.</span></li><li>${SHARE}<span><b>공유</b>를 누릅니다.</span></li><li>${DOWN}<span><b>더 보기</b>를 누릅니다. 없으면 목록을 아래로 내립니다.</span></li><li>${PLUS}<span><b>홈 화면에 추가</b>를 누릅니다.</span></li><li>${CHECK}<span><b>추가</b>를 누릅니다. 웹 앱으로 열기 스위치가 보이면 켜 둡니다.</span></li></ol>
    <p>설치한 뒤에는 홈 화면의 새 아이콘으로 여세요. Safari에서 저장한 시트와 즐겨찾기는 앱으로 옮겨지지 않으니, 설치한 앱에서 다시 저장해 주세요.</p>`;
  if (ANDROID) return `${inner}<ol><li>${MORE}<span>브라우저의 <b>메뉴</b> 단추를 누릅니다. Chrome은 오른쪽 위, 삼성 인터넷은 오른쪽 아래에 있습니다.</span></li><li>${PLUS}<span><b>홈 화면에 추가</b> 또는 <b>앱 설치</b>를 누릅니다. 삼성 인터넷은 현재 페이지 추가 안에 있습니다.</span></li><li>${CHECK}<span><b>설치</b>를 누릅니다. 바로가기 만들기는 고르지 마세요.</span></li></ol><p>아이콘에 크롬 표시가 붙었다면 앱이 아니라 바로가기로 들어간 것입니다. 지우고 다시 설치하면 대개 없어집니다.</p><p>이미 설치했다면 홈 화면이나 앱 목록에서 구조시트를 찾아 여세요.</p>`;
  return `<ol><li>${PLUS}<span>Chrome이나 Edge로 열고, 주소창 오른쪽의 <b>설치</b> 단추를 누릅니다.</span></li><li>${CHECK}<span>뜨는 창에서 <b>설치</b>를 누릅니다.</span></li></ol>`;
}

function box(h) {
  document.querySelector('dialog.how')?.close();
  const d = document.createElement('dialog'), put = h => { d.querySelector('.doc').innerHTML = h; }; d.className = 'how'; d.setAttribute('aria-label', '앱으로 설치하기');
  d.innerHTML = '<div class="dbar"><b>앱으로 설치하기</b><button type="button">닫기</button></div><div class="doc" role="status"></div>'; put(h);
  d.onclick = e => { if (e.target === d || e.target.closest('.dbar button')) d.close(); else if (e.target.closest('button.go')) start(); }; d.onclose = () => d.remove();
  document.body.append(d); d.showModal(); return { d, put };
}
const AGAIN = `<ol><li>${CROSS}<span>홈 화면에서 크롬 표시가 붙은 구조시트 아이콘을 지웁니다.</span></li><li>${CHECK}<span><b>Play 스토어</b>에 로그인되어 있는지 보고, Chrome을 업데이트합니다.</span></li><li>${PLUS}<span>Chrome에서 이 사이트를 열고 <b>설치</b>를 다시 누릅니다.</span></li></ol><p>Play 스토어를 쓸 수 없는 기기에서는 바로가기로만 넣을 수 있습니다. 바로가기로 열어도 기능은 같습니다.</p>`;

// 누른 자리에서 설치 창을 띄운다. 아직 준비되지 않았으면 잠깐 기다리고, 끝내 오지 않을 때만 순서를 보여 준다.
export async function start() {
  if (short) return box(`<p><b>지금은 바로가기로 열려 있습니다.</b> 정식 앱으로 바꾸려면 이렇게 하세요.</p>${AGAIN}${TOCHROME}`);
  if (!ready && ANDROID && !INNER) { const { d } = box('<p>설치 창을 준비하고 있습니다…</p>'); await Promise.race([new Promise(r => { wake = r; }), wait(3000)]); if (!d.open) return; d.close(); }
  if (ready) {
    const e = ready; ready = null; // 설치 창은 한 번만 띄울 수 있다. 취소하면 브라우저가 새 신호를 다시 보낸다.
    try { document.querySelector('dialog.how')?.close(); const r = await e.prompt(); if (r?.outcome === 'accepted') follow(); return; } catch (x) { console.error(x); ready ??= e; }
  }
  if (await real()) return box('<p><b>이미 설치되어 있습니다.</b> 홈 화면이나 앱 목록에서 구조시트를 찾아 여세요.</p>');
  const { d, put } = box(steps()); if (ANDROID && !INNER) { const go = () => { if (d.open) put('<p>설치 창이 준비됐습니다.</p><button type="button" class="go">설치</button>'); }; if (ready) go(); else wake = go; }
}
// 설치가 정식으로 끝났는지 지켜본다. 실패하면 Chrome은 알리지 않고 바로가기를 대신 넣는다.
async function follow() {
  if (!CHROME) return; const { d, put } = box('<p><b>설치하는 중입니다.</b> 1분쯤 걸릴 수 있습니다. 창을 닫고 계속 쓰셔도 됩니다.</p>'), end = Date.now() + 90000;
  for (;;) {
    const v = await real(); if (v) { mark(true); if (d.open) put('<p><b>설치했습니다.</b> 홈 화면이나 앱 목록에서 구조시트를 찾아 여세요.</p>'); return; }
    if (v === null || Date.now() > end) { if (d.open) put(`<p><b>정식 앱으로 설치된 것을 확인하지 못했습니다.</b> 홈 화면의 아이콘에 크롬 표시가 붙었다면 바로가기로 들어간 것입니다.</p>${AGAIN}`); return; }
    await wait(2000);
  }
}
