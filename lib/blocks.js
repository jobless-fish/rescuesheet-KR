// PDF 글자 조각을 "줄 → 문구"로 묶고 용어집과 대조한다.
// 완전히 일치하는 문구만 한글로 바꾸며, 추측이나 부분 번역은 하지 않는다.

export const key = s => s.normalize('NFKC').toLowerCase().replace(/ß/g, 'ss')
  .replace(/[^\p{L}\p{N}()+]/gu, '').replace(/\(\)/g, '');

// 번호나 글머리표만 있는 조각. 뒤 글자와 멀리 떨어져 있어도 한 줄로 본다.
const LEAD = /^\s*(\d{1,2}[.)]|\(\d{1,2}\)|[①-⑨■•▪●◼])\s*$/;
const HANG = /^\s*(\d{1,2}[.)]|\(\d{1,2}\)|[①-⑨■•▪●◼])/;

// 같은 줄에 붙어 있는 조각을 한 줄로 합친다. 좌표는 PDF 기준(위로 갈수록 y가 크다).
export function toLines(items) {
  const a = [];
  for (const i of items) {
    if (!i.str || !i.str.trim()) continue;
    const [p, q, , , x, y] = i.transform;
    if (Math.abs(q) > Math.abs(p) * 0.2) continue; // 세로·기울어진 글자는 제외
    const h = Math.hypot(i.transform[2], i.transform[3]) || i.height;
    // 앞뒤 공백이 차지한 폭은 뺀다. 그대로 두면 한글 바탕이 옆 그림기호를 덮는다.
    const sp = (i.width / i.str.length > h * 0.28 ? h * 0.28 : i.width / i.str.length), l = i.str.length - i.str.trimStart().length, r = i.str.length - i.str.trimEnd().length;
    a.push({ s: i.str, x: x + l * sp, y, w: Math.max(h * 0.2, i.width - (l + r) * sp), h });
  }
  a.sort((m, n) => n.y - m.y || m.x - n.x);
  const lines = [];
  for (const t of a) {
    let best = null;
    for (let k = lines.length - 1; k >= 0 && k > lines.length - 60; k--) {
      const l = lines[k], gap = t.x - (l.x + l.w);
      if (Math.abs(l.y - t.y) < 0.3 * Math.min(l.h, t.h) && Math.abs(l.h - t.h) < 0.35 * Math.max(l.h, t.h)
          && gap > -0.5 * t.h && gap < (LEAD.test(l.s) ? 6 : 0.75) * t.h && (!best || gap < best.gap)) best = { l, gap };
    }
    if (best) {
      const l = best.l;
      l.s += (best.gap > 0.12 * t.h && !/\s$/.test(l.s) && !/^\s/.test(t.s) ? ' ' : '') + t.s;
      l.w = t.x + t.w - l.x; l.h = Math.max(l.h, t.h);
    } else lines.push({ ...t });
  }
  return lines;
}

// 위아래로 이어지는 줄을 묶는다(왼쪽 맞춤 또는 가운데 맞춤).
export function toBlocks(lines) {
  const s = [...lines].sort((m, n) => n.y - m.y), used = new Set(), out = [];
  for (const l of s) {
    if (used.has(l)) continue;
    const b = [l]; used.add(l);
    for (;;) {
      const p = b[b.length - 1];
      let next = null;
      for (const n of s) {
        if (used.has(n)) continue;
        const d = p.y - n.y;
        if (d < 0.7 * p.h || d > 1.75 * p.h || Math.abs(n.h - p.h) > 0.2 * p.h) continue;
        const dx = n.x - p.x, left = Math.abs(dx) < 0.8 * p.h || (b.length === 1 && HANG.test(p.s) && dx > 0 && dx < 2.2 * p.h); // 번호 뒤로 들여쓴 줄
        const mid = Math.abs(n.x + n.w / 2 - p.x - p.w / 2) < 0.9 * p.h;
        if ((left || mid) && (!next || d < p.y - next.y)) next = n;
      }
      if (!next) break;
      b.push(next); used.add(next);
    }
    out.push(b);
  }
  return out;
}

export const joinLines = b => b.map(l => l.s.trim()).join(' ').replace(/(\p{L})- (?=\p{Ll})/gu, '$1').replace(/\s+/g, ' ');

// 더 긴 문장의 일부만 바꾸면 뜻이 뒤집힐 수 있다(예: "Do not" / "disconnect the terminal").
// 앞뒤나 옆에 이어지는 원문이 남아 있으면 그 문구는 바꾸지 않는다.
function partial(part, prev, next, lead, all) {
  if (prev && !lead && !/[.!?:;。]\s*$/.test(prev.s)) return true;
  if (next && /^\s*[\p{Ll}(&+/]/u.test(next.s)) return true;
  return part.some(l => all.some(o => {
    if (part.includes(o) || LEAD.test(o.s) || Math.abs(o.y - l.y) > 0.5 * l.h) return false;
    const right = o.x - l.x - l.w, left = l.x - o.x - o.w;
    return (right > -0.5 * l.h && right < 1.2 * l.h) || (left > -0.5 * l.h && left < 1.2 * l.h);
  }));
}

// 묶음 안에서 가장 긴 연속 줄부터 용어집과 대조한다.
export function match(blocks, dict) {
  const hits = [], all = blocks.flat();
  for (const b of blocks) for (let i = 0, open = null; i < b.length;) {
    let j = Math.min(b.length, i + 7), hit = null;
    for (; j > i; j--) {
      const part = b.slice(i, j), raw = part.map(l => l.s).join(' ');
      const m = /^\s*((?:[■•▪●◼\-–*·]|[①-⑨]|\(?\d{1,2}[.)])\s*)/.exec(raw);
      const whole = dict.get(key(raw)), ko = whole ?? (m && dict.get(key(raw.slice(m[0].length))));
      if (ko && !partial(part, open, b[j], !!m, all)) { hit = { ko, lead: m && !whole ? m[1].trim() : '', src: joinLines(part), lines: part }; break; }
    }
    if (hit) { hits.push(hit); i = j; open = null; } else open = b[i++];
  }
  return hits;
}
