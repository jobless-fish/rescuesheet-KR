// 스토어 없이 홈 화면에 앱으로 설치하기. 설치해서 열면 주소창이 없다.
// 안드로이드의 Chrome 계열은 브라우저의 설치 창을 바로 띄우고, 그럴 수 없는 아이폰 등에서는 순서를 보여 준다.
const UA = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), ANDROID = /Android/.test(UA);
const INNER = /KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|\bLine\/|; wv\)/i.test(UA); // 다른 앱 안에서 열린 화면. 여기서는 설치할 수 없다.
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const SHARE = svg('M12 14.5V3.5M8 7l4-3.8L16 7M8 10.5H5.5v10h13v-10H16'), PLUS = svg('M6 3.5h12A2.5 2.5 0 0 1 20.5 6v12a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18V6A2.5 2.5 0 0 1 6 3.5zM12 8v8M8 12h8'), DOTS = '<svg class="dots" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.1M12 12h.1M19 12h.1"/></svg>', DOWN = svg('m6 9.5 6 6 6-6'), MORE = '<svg class="dots" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v.1M12 12v.1M12 19v.1"/></svg>', CHECK = svg('m5 12.5 4.5 4.5L19 7.5');
let store, ready = null, changed = () => {};

export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

export function setup(s, onChange) {
  store = s; changed = onChange; if (installed()) store.set('app', 1);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ready = e; if (store.get('app', 0)) { store.set('app', 0); changed(); } }); // 설치돼 있으면 오지 않는다. 왔다면 지운 것이다.
  addEventListener('appinstalled', () => { ready = null; store.set('app', 1); changed(); });
}

// 첫 화면 맨 위의 안내. 휴대전화와 태블릿의 브라우저에서만 나오고, 닫으면 다시 나오지 않는다(설정에서는 언제든 할 수 있다).
export const card = () => !(IOS || ANDROID) || window.top !== window.self || installed() || store.get('app', 0) || store.get('noapp', 0) ? ''
  : `<div class="getapp"><img src="icons/icon-192.png" alt="" width="44" height="44"><span><b>앱으로 설치하기</b><small>주소창 없이 넓게 보기</small></span><button type="button" class="yes">설치</button><button type="button" class="no" aria-label="설치 안내 닫기">${svg('M6 6l12 12M18 6 6 18')}</button></div>`;
export const dismiss = () => { store.set('noapp', 1); changed(); };

function steps() {
  const inner = INNER ? '<p><b>지금은 다른 앱 안에서 열린 화면이라 설치할 수 없습니다.</b> 그 앱의 메뉴에서 다른 브라우저로 열기를 고른 뒤 아래 순서대로 하세요.</p>' : '';
  if (IOS) return `${inner}<ol><li>${DOTS}<span>주소창 옆의 <b>점 세 개</b> 단추를 누릅니다. 없으면 다음 순서부터 하세요.</span></li><li>${SHARE}<span><b>공유</b>를 누릅니다.</span></li><li>${DOWN}<span><b>더 보기</b>를 누릅니다. 없으면 목록을 아래로 내립니다.</span></li><li>${PLUS}<span><b>홈 화면에 추가</b>를 누릅니다.</span></li><li>${CHECK}<span><b>추가</b>를 누릅니다. 웹 앱으로 열기 스위치가 보이면 켜 둡니다.</span></li></ol>
    <p>설치한 뒤에는 홈 화면의 새 아이콘으로 여세요. Safari에서 저장한 시트와 즐겨찾기는 앱으로 옮겨지지 않으니, 설치한 앱에서 다시 저장해 주세요.</p>`;
  if (ANDROID) return `${inner}<ol><li>${MORE}<span>브라우저의 <b>메뉴</b> 단추를 누릅니다. Chrome은 오른쪽 위, 삼성 인터넷은 오른쪽 아래에 있습니다.</span></li><li>${PLUS}<span><b>홈 화면에 추가</b> 또는 <b>앱 설치</b>를 누릅니다. 삼성 인터넷은 현재 페이지 추가 안에 있습니다.</span></li><li>${CHECK}<span><b>설치</b>를 누릅니다. 바로가기 만들기는 고르지 마세요.</span></li></ol><p>아이콘에 크롬 표시가 붙었다면 앱이 아니라 바로가기로 들어간 것입니다. 지우고 다시 설치하면 대개 없어집니다.</p><p>이미 설치했다면 홈 화면이나 앱 목록에서 구조시트를 찾아 여세요.</p>`;
  return `<ol><li>${PLUS}<span>Chrome이나 Edge로 열고, 주소창 오른쪽의 <b>설치</b> 단추를 누릅니다.</span></li><li>${CHECK}<span>뜨는 창에서 <b>설치</b>를 누릅니다.</span></li></ol>`;
}

export async function start() {
  if (ready) { const e = ready; ready = null; try { await e.prompt(); return; } catch (x) { console.error(x); } } // 설치 창은 한 번만 띄울 수 있다. 취소하면 브라우저가 다시 알려 준다.
  const d = document.createElement('dialog'); d.className = 'how'; d.setAttribute('aria-label', '앱으로 설치하기');
  d.innerHTML = `<div class="dbar"><b>앱으로 설치하기</b><button type="button">닫기</button></div><div class="doc">${steps()}</div>`;
  d.onclick = e => { if (e.target === d || e.target.closest('.dbar button')) d.close(); }; d.onclose = () => d.remove();
  document.body.append(d); d.showModal();
}
