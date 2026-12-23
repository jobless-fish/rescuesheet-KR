// 기기에 저장한 시트를 관리한다. 저장할 때의 판 번호(data/rev.json)를 적어 두고, 자료가 바뀌면 새것을 다 받은 뒤에 바꿔 넣는다.
// 받는 도중에 통신이 끊기면 저장해 둔 사본이 그대로 남는다.
import { files, pieces } from './viewer.js';

const KEEP = 'sheets-v2', NOTE = 'saved.json';
let c, all = new Map(), R = {}, S = {}; // 캐시, 시트 목록, 지금 판 번호, 저장할 때의 판 번호
const write = () => c.put(NOTE, new Response(JSON.stringify(S), { headers: { 'content-type': 'application/json' } }));

export async function load(D) {
  for (const v of D.cars) for (const d of v[9]) if (d[3]) all.set(d[1], { id: d[1], n: d[3], kb: d[4] });
  for (const g of D.guides) for (const it of g[6]) for (const f of it[5]) all.set(f[0], { id: f[0], n: f[1], kb: f[2], plain: !f[7] });
  c = await caches.open(KEEP);
  const [r, m] = await Promise.all([fetch('data/rev.json').then(r => r.ok ? r.json() : {}).catch(() => ({})), c.match(NOTE)]); R = r;
  if (m) { S = await m.json(); return; }
  // 판 번호를 적기 전에 저장한 시트. 쪽 그림이 모두 있으면 저장한 것으로 치고, 번호를 비워 두어 한글 자료를 한 번 새로 받게 한다.
  const has = new Map(); for (const q of await c.keys()) { const m = /\/sheets\/([^/]+)\/\d+\.webp$/.exec(q.url.split('?')[0]); if (m) has.set(m[1], (has.get(m[1]) || 0) + 1); }
  for (const [id, n] of has) if (n >= all.get(id)?.n) S[id] = '';
  await write();
}

export const known = id => id in S;
export const fresh = id => id in S && !!R[id] && S[id] === R[id];
export const stale = () => Object.keys(S).filter(id => all.has(id) && R[id] && S[id] !== R[id]).map(id => all.get(id));
const samePages = id => !S[id] || S[id].split('.')[0] === R[id]?.split('.')[0]; // 기록이 없으면 있는 쪽 그림을 그대로 쓴다
export const weight = L => L.reduce((s, x) => s + (samePages(x.id) ? 0 : x.kb), 0) / 1000;
export async function forget() { S = {}; await write(); }

// 시트 하나. 필요한 파일을 모두 받은 다음에만 바꿔 넣는다. ?new는 서비스워커를 거치지 않고 서버에서 받으라는 표시다.
async function one(s) {
  const now = R[s.id] || '', got = new Map(), page = samePages(s.id), ko = !!S[s.id] && S[s.id].split('.')[1] === now.split('.')[1];
  const pull = async (u, keep) => {
    const old = keep && await c.match(u); if (old) return old;
    const r = await fetch(u + '?new', { cache: 'no-cache' }); if (!r.ok || !r.url.endsWith('?new')) throw new Error('받지 못함 ' + u);
    const b = await r.blob(), h = { headers: { 'content-type': b.type, 'content-length': b.size } }; got.set(u, new Response(b, h)); return new Response(b, h);
  };
  for (const u of files(s)) { const j = u.endsWith('.json'), r = await pull(u, j ? ko : page); if (j) for (const p of pieces(s, await r.json())) await pull(p, ko); }
  for (const [u, r] of got) await c.put(u, r);
  S[s.id] = now; await write();
}

// 여러 건을 차례로 받는다. 받지 못한 건수를 돌려준다.
export async function take(L, step = () => {}, extra = []) {
  let i = 0, done = 0, bad = 0;
  await Promise.all(Array.from({ length: 5 }, async () => { while (i < L.length) { const s = L[i++]; try { await one(s); } catch (e) { console.warn(e.message); bad++; } step(++done, L.length); } }));
  await Promise.all(extra.map(async u => { try { if (!await c.match(u)) { const r = await fetch(u); if (r.ok) await c.put(u, r); } } catch { /* 차 사진은 없어도 시트는 열린다 */ } }));
  return bad;
}
