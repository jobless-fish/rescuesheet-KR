// 앱의 의견 보내기를 받아 구글 드라이브에 '이름-날짜.txt'로, 첨부한 파일은 '이름-날짜-첨부1.pdf'처럼 저장하고 디스코드로 알린다. 운영자 구글 계정의 앱스 스크립트(script.google.com)에 붙여 넣어 쓴다.
// 디스코드 웹훅 주소는 여기에 적지 않는다. 앱스 스크립트의 프로젝트 설정 > 스크립트 속성에 DISCORD라는 이름으로 넣는다. 주소가 없거나 디스코드가 받지 않으면 운영자 이메일로 알린다.
const FOLDER = '구조시트 의견', APP = 'https://jobless-fish.github.io/rescuesheet-KR/';
const NAME = 20, TEXT = 3000, DAY = 200; // 이름과 내용의 글자 수, 하루에 받는 글 수
const FILES = 5, BYTES = 10e6, DAYBYTES = 300e6; // 글마다 받는 첨부 수와 크기의 합, 하루에 받는 첨부 크기의 합(드라이브가 차는 것을 막는다)

// 처음 한 번 직접 실행한다. 권한을 허락하면 폴더를 만들고 시험 알림을 보낸다.
function setup() {
  const f = folder_();
  console.log('폴더: ' + f.getUrl() + '\n알림: ' + tell_('의견 받기 준비가 끝났습니다', '앞으로 들어오는 의견은 이 폴더에 저장됩니다.', f.getUrl()));
}

function doGet() { return ContentService.createTextOutput(`구조시트 의견 받기가 켜져 있습니다. 첨부는 ${FILES}개, ${BYTES / 1e6}MB까지 받습니다.`); }

function doPost(e) {
  let r;
  try { r = take_(JSON.parse(e.postData.contents)); } catch (x) { console.error(x); r = { ok: false, why: 'error' }; }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

// 보이지 않는 글자와 글 방향을 바꾸는 글자를 뺀다. 파일 이름과 알림을 다른 것처럼 꾸미는 데 쓰일 수 있다.
const clean_ = s => String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ');
const line_ = (s, n) => Array.from(clean_(s).replace(/\s+/g, ' ').trim()).slice(0, n).join('').trim();

// 첨부한 파일을 살핀다. 앱은 사진을 모두 JPG로 바꿔 보내므로 PDF와 JPG만 받고, 이름이 아니라 내용의 첫머리로 가린다. 받지 못하면 까닭(글자)을 돌려준다.
function files_(a) {
  if (a == null) return [];
  if (!Array.isArray(a) || a.length > FILES) return 'big';
  const out = []; let all = 0;
  for (const f of a) {
    if (!f || typeof f.data !== 'string' || !f.data) return 'type';
    all += f.data.length * .75; if (all > BYTES + 100) return 'big';
    const h = Utilities.base64Decode(f.data.slice(0, 1368)).map(n => String.fromCharCode(n & 255)).join(''), ext = h.startsWith('\xff\xd8\xff') ? 'jpg' : h.includes('%PDF-') ? 'pdf' : '';
    if (!ext) return 'type';
    out.push({ ext, name: line_(f.name, 80) || '이름 없음', data: f.data, size: Math.floor(f.data.length * .75) });
  }
  return out;
}

function take_(d) {
  const name = line_(line_(d.name, 200).replace(/[\\/:*?"<>|]/g, ' ').replace(/^[.\s]+/, ''), NAME), text = clean_(d.text).trim();
  if (!name || !text) return { ok: false, why: 'empty' };
  if (text.length > TEXT) return { ok: false, why: 'long' };
  const add = files_(d.files); if (typeof add === 'string') return { ok: false, why: add };
  const size = add.reduce((s, f) => s + f.size, 0), done = add.length ? { ok: true, files: add.length } : { ok: true };
  const now = new Date(), day = Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd'), where = line_(d.where, 200), screen = line_(d.screen, 80), link = /^#[\w\/%.,~-]*$/.test(where) ? APP + where : where;
  const cache = CacheService.getScriptCache(), key = 'g' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, [name, text, ...add.map(f => f.name + f.size + f.data.slice(-400))].join('\n'), Utilities.Charset.UTF_8));
  const P = PropertiesService.getScriptProperties(), lock = LockService.getScriptLock();
  let file, title; const kept = [];
  lock.waitLock(20000);
  try {
    if (cache.get(key)) return done; // 통신이 끊겨 같은 글을 다시 보낸 것
    const [on, n, m] = (P.getProperty('COUNT') || '').split(' '), c = on === day ? +n : 0, b = on === day ? +m || 0 : 0;
    if (c >= DAY) return { ok: false, why: 'full' };
    if (size && b + size > DAYBYTES) return { ok: false, why: 'files' };
    const f = folder_(); title = `${name}-${day}`;
    for (let i = 2; f.getFilesByName(title + '.txt').hasNext(); i++) title = `${name}-${day} (${i})`;
    try {
      add.forEach((a, i) => kept.push(f.createFile(Utilities.newBlob(Utilities.base64Decode(a.data), a.ext === 'pdf' ? 'application/pdf' : 'image/jpeg', `${title}-첨부${i + 1}.${a.ext}`))));
      file = f.createFile(title + '.txt', `이름: ${name}\n받은 때: ${Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd HH:mm')}\n보던 화면: ${screen ? screen + ' ' : ''}${link}\n앱 버전: ${line_(d.version, 40)}\n${add.map((a, i) => `첨부${i + 1}: ${a.name} (${mb_(a.size)})\n`).join('')}\n${text}\n`, 'text/plain');
    } catch (x) { kept.forEach(k => k.setTrashed(true)); throw x; } // 글 없이 첨부만 남지 않게 한다
    P.setProperty('COUNT', `${day} ${c + 1} ${b + size}`); cache.put(key, '1', 21600);
  } finally { lock.releaseLock(); }
  try { tell_(title + '.txt', text, file.getUrl(), screen, link, add.map((a, i) => [line_(a.name, 40), kept[i].getUrl(), mb_(a.size)])); } catch (x) { console.error(x); } // 글은 이미 저장됐으므로 보낸 사람에게는 성공으로 알린다
  return done;
}

const mb_ = n => n < 1e5 ? Math.ceil(n / 1e3) + 'KB' : (n / 1e6).toFixed(1) + 'MB';

function folder_() {
  const P = PropertiesService.getScriptProperties(), id = P.getProperty('FOLDER');
  if (id) try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (x) { console.warn(x); }
  const f = DriveApp.createFolder(FOLDER); P.setProperty('FOLDER', f.getId()); return f;
}

function tell_(title, text, url, screen, link, files = []) {
  const hook = PropertiesService.getScriptProperties().getProperty('DISCORD'), cut = text.length > 1500 ? text.slice(0, 1500) + '…\n(나머지는 파일에 있습니다)' : text;
  if (hook) {
    const esc = s => s.replace(/[\\\[\]`*~|]/g, '\\$&'), fields = files.length ? [{ name: `첨부 ${files.length}개`, value: files.map(([n, u, s]) => `[${esc(n)}](${u}) ${s}`).join('\n').slice(0, 1000) }] : [];
    if (link) fields.unshift({ name: '보던 화면', value: ((screen ? esc(screen) + '\n' : '') + link).slice(0, 1000) });
    const body = JSON.stringify({ allowed_mentions: { parse: [] }, embeds: [{ title: title.slice(0, 200), url, color: 0xf9df4b, description: esc(cut), fields }] });
    for (let i = 0; i < 3; i++) {
      if (i) Utilities.sleep(1500 * i);
      try { const r = UrlFetchApp.fetch(hook.trim(), { method: 'post', contentType: 'application/json', payload: body, muteHttpExceptions: true }), c = r.getResponseCode(); if (c < 300) return '디스코드'; console.warn('디스코드 ' + c + ' ' + r.getContentText().slice(0, 200)); if (c < 500 && c !== 429) break; } catch (x) { console.warn('디스코드에 닿지 못함'); }
    }
  }
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), '[구조시트 의견] ' + title, `${cut}\n\n${link ? '보던 화면: ' + (screen ? screen + ' ' : '') + link + '\n' : ''}${files.map(([n, u, s]) => `첨부: ${n} (${s}) ${u}\n`).join('')}파일: ${url}`);
  return '이메일';
}
