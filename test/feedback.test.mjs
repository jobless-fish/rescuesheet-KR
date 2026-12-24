// 의견을 받는 앱스 스크립트를 가짜 구글 환경에서 돌려 파일 이름, 알림, 막아야 할 입력을 확인한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
const code = fs.readFileSync(new URL('../scripts/feedback.gs', import.meta.url), 'utf8');

function world({ hook = 'https://discord.test/hook', codes = [] } = {}) {
  const props = new Map(hook ? [['DISCORD', hook]] : []), cache = new Map(), files = [], posts = [], mails = [], folders = new Map(), w = { at: '2026-12-23T14:30:00Z', locked: 0 };
  const folder = id => ({ getId: () => id, getUrl: () => 'https://drive.test/' + id, isTrashed: () => folders.get(id).trashed, getFilesByName: n => ({ hasNext: () => files.some(f => f.id === id && f.name === n) }), createFile: (a, text, type) => { assert.equal(w.locked, 1); if (w.broken && w.broken-- === 1) throw new Error('드라이브 오류'); const f = typeof a === 'string' ? { id, name: a, text, type } : { id, ...a }, n = files.push(f); return { getUrl: () => 'https://drive.test/f' + n, setTrashed: v => { f.trashed = v; } }; } });
  const ctx = vm.createContext({ console: { log() {}, warn() {}, error() {} },
    Date: class extends Date { constructor() { super(w.at); } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.get(k) ?? null, setProperty: (k, v) => props.set(k, v) }) },
    CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => { assert.ok(k.length <= 250); cache.set(k, v); } }) },
    LockService: { getScriptLock: () => ({ waitLock: () => { w.locked++; }, releaseLock: () => { w.locked--; } }) },
    DriveApp: { getFolderById: id => { if (!folders.has(id)) throw new Error('없음'); return folder(id); }, createFolder: name => { const id = 'd' + folders.size; folders.set(id, { name, trashed: false }); return folder(id); } },
    Utilities: { sleep() {}, base64Decode: s => { assert.equal(s.length % 4, 0); return [...new Int8Array(Buffer.from(s, 'base64'))]; }, newBlob: (bytes, type, name) => ({ name, type, bytes }), DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }, computeDigest: (a, s) => crypto.createHash(a).update(s, 'utf8').digest(), base64Encode: b => Buffer.from(b).toString('base64'),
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

const PDF = Buffer.from('%PDF-1.7\n' + 'x'.repeat(2000)), JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(3000, 7)]), at64 = (name, b) => ({ name, data: b.toString('base64') });
test('첨부한 PDF와 사진을 글과 같은 이름으로 저장하고 알림에 넣는다', () => { const a = world(); assert.deepEqual(a.send({ ...G, files: [at64('[넥쏘] 시트.pdf', PDF), at64('사진.jpg', JPG)] }), { ok: true, files: 2 });
  assert.deepEqual(a.files.map(f => [f.name, f.type]), [['홍길동-2026-12-23-첨부1.pdf', 'application/pdf'], ['홍길동-2026-12-23-첨부2.jpg', 'image/jpeg'], ['홍길동-2026-12-23.txt', 'text/plain']]); assert.deepEqual(Buffer.from(a.files[0].bytes), PDF); assert.deepEqual(Buffer.from(a.files[1].bytes), JPG);
  assert.ok(a.files[2].text.includes('첨부1: [넥쏘] 시트.pdf (3KB)\n첨부2: 사진.jpg (4KB)\n\n' + G.text)); const F = a.posts[0].embeds[0].fields; assert.deepEqual(F.map(f => f.name), ['보던 화면', '첨부 2개']); assert.equal(F[1].value, '[\\[넥쏘\\] 시트.pdf](https://drive.test/f1) 3KB\n[사진.jpg](https://drive.test/f2) 4KB');
  const b = world({ hook: '' }); b.send({ ...G, files: [at64('시트.pdf', PDF)] }); assert.ok(b.mails[0].body.includes('첨부: 시트.pdf (3KB) https://drive.test/f1')); });
test('PDF나 JPG가 아닌 것, 너무 크거나 많은 첨부는 글까지 저장하지 않고 알린다', () => { const a = world(), no = f => a.send({ ...G, files: f }).why; assert.equal(no([at64('시트.pdf', Buffer.from('<html><script>'))]), 'type'); assert.equal(no([at64('a.exe', Buffer.from('MZ' + 'x'.repeat(90)))]), 'type'); assert.equal(no([{ name: 'a' }]), 'type'); assert.equal(no([null]), 'type');
  assert.equal(no(Array(6).fill(at64('a.pdf', PDF))), 'big'); assert.equal(no('x'), 'big'); assert.equal(no([{ name: 'a.pdf', data: PDF.toString('base64').slice(0, 1368) + 'A'.repeat(14e6) }]), 'big'); assert.equal(no([{ name: 'a.pdf', data: '@@@' }]), 'error'); assert.equal(a.files.length, 0); assert.equal(a.w.locked, 0); });
test('같은 글이라도 첨부가 다르면 새 글이고, 똑같이 다시 보내면 한 번만 저장한다', () => { const a = world(), f = [at64('시트.pdf', PDF)]; a.send(G); a.send({ ...G, files: f }); assert.deepEqual(a.send({ ...G, files: f }), { ok: true, files: 1 }); assert.deepEqual(a.files.map(f => f.name), ['홍길동-2026-12-23.txt', '홍길동-2026-12-23 (2)-첨부1.pdf', '홍길동-2026-12-23 (2).txt']); });
test('하루 첨부 용량이 차면 파일만 막고 글은 받는다', () => { const a = world(); a.props.set('COUNT', '2026-12-23 5 299999000'); assert.equal(a.send({ ...G, files: [at64('시트.pdf', PDF)] }).why, 'files'); assert.ok(a.send(G).ok); assert.equal(a.props.get('COUNT'), '2026-12-23 6 299999000'); const b = world(); b.props.set('COUNT', '2026-12-23 5'); b.send({ ...G, files: [at64('시트.pdf', PDF)] }); assert.match(b.props.get('COUNT'), /^2026-12-23 6 20\d\d$/); });
test('저장하다 실패하면 첨부만 남지 않고, 다시 보낼 수 있다', () => { for (const n of [2, 3]) { const a = world(), d = { ...G, files: [at64('a.pdf', PDF), at64('b.jpg', JPG)] }; a.w.broken = n; assert.equal(a.send(d).ok, false); assert.ok(a.files.length && a.files.every(f => f.trashed)); assert.equal(a.w.locked, 0); assert.equal(a.posts.length, 0); assert.deepEqual(a.send(d), { ok: true, files: 2 }); } });
test('앱과 받는 스크립트의 첨부 제한이 같다', () => { const js = fs.readFileSync(new URL('../lib/settings.js', import.meta.url), 'utf8'), [, m, l] = /MAX = (\d+), LIMIT = ([\de]+)/.exec(js), [, f, b] = /FILES = (\d+), BYTES = ([\de]+)/.exec(code); assert.deepEqual([+m, +l], [+f, +b]); });
