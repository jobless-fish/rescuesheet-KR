// 앱의 의견 보내기를 받아 구글 드라이브에 '이름-날짜.txt'로 저장하고 디스코드로 알린다. 운영자 구글 계정의 앱스 스크립트(script.google.com)에 붙여 넣어 쓴다.
// 디스코드 웹훅 주소는 여기에 적지 않는다. 앱스 스크립트의 프로젝트 설정 > 스크립트 속성에 DISCORD라는 이름으로 넣는다. 주소가 없거나 디스코드가 받지 않으면 운영자 이메일로 알린다.
const FOLDER = '구조시트 의견', APP = 'https://jobless-fish.github.io/rescuesheet-KR/';
const NAME = 20, TEXT = 3000, DAY = 200; // 이름과 내용의 글자 수, 하루에 받는 글 수

// 처음 한 번 직접 실행한다. 권한을 허락하면 폴더를 만들고 시험 알림을 보낸다.
function setup() {
  const f = folder_();
  console.log('폴더: ' + f.getUrl() + '\n알림: ' + tell_('의견 받기 준비가 끝났습니다', '앞으로 들어오는 의견은 이 폴더에 저장됩니다.', f.getUrl()));
}

function doGet() { return ContentService.createTextOutput('구조시트 의견 받기가 켜져 있습니다.'); }

function doPost(e) {
  let r;
  try { r = take_(JSON.parse(e.postData.contents)); } catch (x) { console.error(x); r = { ok: false, why: 'error' }; }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

// 보이지 않는 글자와 글 방향을 바꾸는 글자를 뺀다. 파일 이름과 알림을 다른 것처럼 꾸미는 데 쓰일 수 있다.
const clean_ = s => String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ');
const line_ = (s, n) => Array.from(clean_(s).replace(/\s+/g, ' ').trim()).slice(0, n).join('').trim();

function take_(d) {
  const name = line_(line_(d.name, 200).replace(/[\\/:*?"<>|]/g, ' ').replace(/^[.\s]+/, ''), NAME), text = clean_(d.text).trim();
  if (!name || !text) return { ok: false, why: 'empty' };
  if (text.length > TEXT) return { ok: false, why: 'long' };
  const now = new Date(), day = Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd'), where = line_(d.where, 200), screen = line_(d.screen, 80), link = /^#[\w\/%.,~-]*$/.test(where) ? APP + where : where;
  const cache = CacheService.getScriptCache(), key = 'g' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, name + '\n' + text, Utilities.Charset.UTF_8));
  const P = PropertiesService.getScriptProperties(), lock = LockService.getScriptLock();
  let file, title;
  lock.waitLock(20000);
  try {
    if (cache.get(key)) return { ok: true }; // 통신이 끊겨 같은 글을 다시 보낸 것
    const [on, n] = (P.getProperty('COUNT') || '').split(' '), c = on === day ? +n : 0;
    if (c >= DAY) return { ok: false, why: 'full' };
    const f = folder_(); title = `${name}-${day}`;
    for (let i = 2; f.getFilesByName(title + '.txt').hasNext(); i++) title = `${name}-${day} (${i})`;
    file = f.createFile(title + '.txt', `이름: ${name}\n받은 때: ${Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd HH:mm')}\n보던 화면: ${screen ? screen + ' ' : ''}${link}\n앱 버전: ${line_(d.version, 40)}\n\n${text}\n`, 'text/plain');
    P.setProperty('COUNT', day + ' ' + (c + 1)); cache.put(key, '1', 21600);
  } finally { lock.releaseLock(); }
  try { tell_(title + '.txt', text, file.getUrl(), screen, link); } catch (x) { console.error(x); } // 글은 이미 저장됐으므로 보낸 사람에게는 성공으로 알린다
  return { ok: true };
}

function folder_() {
  const P = PropertiesService.getScriptProperties(), id = P.getProperty('FOLDER');
  if (id) try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (x) { console.warn(x); }
  const f = DriveApp.createFolder(FOLDER); P.setProperty('FOLDER', f.getId()); return f;
}

function tell_(title, text, url, screen, link) {
  const hook = PropertiesService.getScriptProperties().getProperty('DISCORD'), cut = text.length > 1500 ? text.slice(0, 1500) + '…\n(나머지는 파일에 있습니다)' : text;
  if (hook) {
    const body = JSON.stringify({ allowed_mentions: { parse: [] }, embeds: [{ title: title.slice(0, 200), url, color: 0xf9df4b, description: cut.replace(/[\\\[\]`*~|]/g, '\\$&'), fields: link ? [{ name: '보던 화면', value: ((screen ? screen.replace(/[\\\[\]`*~|]/g, '\\$&') + '\n' : '') + link).slice(0, 1000) }] : [] }] });
    for (let i = 0; i < 3; i++) {
      if (i) Utilities.sleep(1500 * i);
      try { const r = UrlFetchApp.fetch(hook.trim(), { method: 'post', contentType: 'application/json', payload: body, muteHttpExceptions: true }), c = r.getResponseCode(); if (c < 300) return '디스코드'; console.warn('디스코드 ' + c + ' ' + r.getContentText().slice(0, 200)); if (c < 500 && c !== 429) break; } catch (x) { console.warn('디스코드에 닿지 못함'); }
    }
  }
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), '[구조시트 의견] ' + title, `${cut}\n\n${link ? '보던 화면: ' + (screen ? screen + ' ' : '') + link + '\n' : ''}파일: ${url}`);
  return '이메일';
}
