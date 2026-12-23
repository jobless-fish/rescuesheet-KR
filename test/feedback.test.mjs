// 의견을 받는 앱스 스크립트를 가짜 구글 환경에서 돌려 파일 이름, 알림, 막아야 할 입력을 확인한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
const code = fs.readFileSync(new URL('../scripts/feedback.gs', import.meta.url), 'utf8');

function world({ hook = 'https://discord.test/hook', codes = [] } = {}) {
  const props = new Map(hook ? [['DISCORD', hook]] : []), cache = new Map(), files = [], posts = [], mails = [], folders = new Map(), w = { at: '2026-12-23T14:30:00Z', locked: 0 };
  const folder = id => ({ getId: () => id, getUrl: () => 'https://drive.test/' + id, isTrashed: () => folders.get(id).trashed, getFilesByName: n => ({ hasNext: () => files.some(f => f.id === id && f.name === n) }), createFile: (name, text, type) => { assert.equal(w.locked, 1); files.push({ id, name, text, type }); return { getUrl: () => 'https://drive.test/f' + files.length }; } });
  const ctx = vm.createContext({ console: { log() {}, warn() {}, error() {} },
    Date: class extends Date { constructor() { super(w.at); } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.get(k) ?? null, setProperty: (k, v) => props.set(k, v) }) },
    CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => { assert.ok(k.length <= 250); cache.set(k, v); } }) },
    LockService: { getScriptLock: () => ({ waitLock: () => { w.locked++; }, releaseLock: () => { w.locked--; } }) },
    DriveApp: { getFolderById: id => { if (!folders.has(id)) throw new Error('없음'); return folder(id); }, createFolder: name => { const id = 'd' + folders.size; folders.set(id, { name, trashed: false }); return folder(id); } },
    Utilities: { sleep() {}, DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }, computeDigest: (a, s) => crypto.createHash(a).update(s, 'utf8').digest(), base64Encode: b => Buffer.from(b).toString('base64'),
      formatDate: (d, z, f) => { const s = new Date(+d + 9 * 36e5).toISOString(); assert.equal(z, 'Asia/Seoul'); return f === 'yyyy-MM-dd' ? s.slice(0, 10) : s.slice(0, 16).replace('T', ' '); } },
    UrlFetchApp: { fetch: (u, o) => { assert.equal(w.locked, 0); posts.push({ u, ...JSON.parse(o.payload) }); const c = codes.shift() ?? 204; return { getResponseCode: () => c, getContentText: () => '' }; } },
    MailApp: { sendEmail: (to, title, body) => mails.push({ to, title, body }) }, Session: { getEffectiveUser: () => ({ getEmail: () => 'me@test' }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ s, setMimeType() { return this; } }) } });
  vm.runInContext(code, ctx);
  return { ...w, w, props, files, posts, mails, folders, setup: () => ctx.setup(), send: d => JSON.parse(ctx.doPost({ postData: { contents: typeof d === 'string' ? d : JSON.stringify(d) } }).s) };
}
const G = { name: '홍길동', text: '3쪽 번역이 이상합니다', where: '#sheet-12-0', screen: '현대 넥쏘 구조 시트 3쪽', version: '2026-12-23-31' };

test('이름-날짜.txt로 저장하고 디스코드로 알린다', () => { const a = world(); assert.deepEqual(a.send(G), { ok: true }); const [f] = a.files; assert.equal(f.name, '홍길동-2026-12-23.txt'); assert.equal(f.type, 'text/plain');
  for (const s of ['이름: 홍길동', '받은 때: 2026-12-23 23:30', '보던 화면: 현대 넥쏘 구조 시트 3쪽 https://jobless-fish.github.io/rescuesheet-KR/#sheet-12-0', G.text]) assert.ok(f.text.includes(s), s);
  assert.equal(a.posts.length, 1); assert.equal(a.posts[0].embeds[0].title, f.name); assert.deepEqual(a.posts[0].allowed_mentions, { parse: [] }); assert.equal(a.mails.length, 0); });
test('날짜는 한국 시각을 따른다', () => { const a = world(); a.w.at = '2026-12-23T15:10:00Z'; a.send(G); assert.equal(a.files[0].name, '홍길동-2026-12-24.txt'); });
test('같은 날 같은 이름은 번호를 붙이고, 같은 글을 다시 보내면 한 번만 저장한다', () => { const a = world(); a.send(G); assert.deepEqual(a.send(G), { ok: true }); a.send({ ...G, text: '둘째 글' }); a.send({ ...G, text: '셋째 글' }); assert.deepEqual(a.files.map(f => f.name), ['홍길동-2026-12-23.txt', '홍길동-2026-12-23 (2).txt', '홍길동-2026-12-23 (3).txt']); assert.equal(a.posts.length, 3); });
test('파일 이름에 못 쓰는 글자와 보이지 않는 글자를 뺀다', () => { const a = world(); a.send({ ...G, name: '../김\u202e소/방:*?\n' }); assert.equal(a.files[0].name, '김 소 방-2026-12-23.txt'); a.send({ ...G, name: '가'.repeat(50) }); assert.equal(a.files[1].name, '가'.repeat(20) + '-2026-12-23.txt'); });
test('빈 글, 긴 글, 깨진 요청은 저장하지 않는다', () => { const a = world(); assert.equal(a.send({ ...G, name: ' / ' }).why, 'empty'); assert.equal(a.send({ ...G, text: ' \n ' }).why, 'empty'); assert.equal(a.send({ ...G, text: '가'.repeat(3001) }).why, 'long'); assert.equal(a.send('{').ok, false); assert.equal(a.send('null').ok, false); assert.equal(a.files.length, 0); assert.equal(a.w.locked, 0); });
test('하루에 200개까지만 받고 다음 날 다시 받는다', () => { const a = world(); for (let i = 0; i < 200; i++) assert.ok(a.send({ ...G, name: 'n' + i }).ok); assert.equal(a.send({ ...G, name: '더' }).why, 'full'); a.w.at = '2026-12-24T03:00:00Z'; assert.ok(a.send({ ...G, name: '더' }).ok); });
test('디스코드가 막히면 다시 보내 보고, 그래도 안 되면 이메일로 알린다', () => { const a = world({ codes: [429, 204] }); a.send(G); assert.equal(a.posts.length, 2); assert.equal(a.mails.length, 0); const b = world({ codes: [429, 429, 429] }); assert.ok(b.send(G).ok); assert.equal(b.posts.length, 3); assert.equal(b.mails[0].to, 'me@test'); const c = world({ codes: [404] }); c.send(G); assert.equal(c.posts.length, 1); assert.equal(c.mails.length, 1); const d = world({ hook: '' }); d.send(G); assert.equal(d.posts.length, 0); assert.ok(d.mails[0].body.includes(G.text)); });
test('알림 글은 디스코드의 길이 제한 안에 들고, 숨은 링크를 만들지 못한다', () => { const a = world(); a.send({ ...G, text: '['.repeat(3000) }); const e = a.posts[0].embeds[0]; assert.ok(e.description.length <= 4096); a.send({ ...G, text: '[여기](https://x.test)', where: 'javascript:1' }); assert.ok(a.posts[1].embeds[0].description.startsWith('\\[여기\\]')); assert.ok(!a.files[1].text.includes('github.io')); });
test('폴더를 휴지통에 넣었으면 새로 만든다', () => { const a = world(); a.setup(); assert.equal(a.folders.size, 1); assert.equal(a.posts.length, 1); a.folders.get('d0').trashed = true; a.send(G); assert.equal(a.files[0].id, 'd1'); });
