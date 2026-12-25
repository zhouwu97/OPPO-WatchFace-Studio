// Draws a design. Keep every formula in step with engine/src/studio/engine/Dial.java.
import { HANDS, ICONS } from './shapes';
import type { Face, Layer, Sim } from './types';

export const W = 372, H = 430;
type Ctx = CanvasRenderingContext2D;
export interface Assets { font(key: string): string; image(file?: string): CanvasImageSource | null; video?: HTMLVideoElement | null }
export interface Box { x: number; y: number; w: number; h: number }

const WEEK = '日一二三四五六', CN = '零一二三四五六七八九';
const two = (n: number) => String(n).padStart(2, '0');
/** 0 to 99 in Chinese: 零, 八, 十, 二十五. */
export const chinese = (n: number) => n < 10 ? CN[n] : (n < 20 ? '' : CN[Math.floor(n / 10)]) + '十' + (n % 10 ? CN[n % 10] : '');

export function color(face: Face, v: string | undefined, fallback = '#FFFFFF') {
  if (!v) return fallback;
  return v[0] === '$' ? face.theme[v.slice(1)] ?? fallback : v;
}

export function formatTime(f: string, s: Sim, cn = false) {
  const h12 = s.hour % 12 || 12, one = (n: number) => cn ? chinese(n) : `${n}`, pad = (n: number) => cn ? (n < 10 ? '零' : '') + chinese(n) : two(n);
  const out = f.replace(/([A-Za-z])\1*/g, t => {
    const long = t.length > 1 && !cn;
    switch (t[0]) {
      case 'H': return long ? two(s.hour) : one(s.hour);
      case 'h': return long ? two(h12) : one(h12);
      case 'm': return cn && s.minute === 0 ? '整' : pad(s.minute);
      case 's': return pad(s.second);
      case 'M': return long ? two(s.month) : one(s.month);
      case 'd': return long ? two(s.day) : one(s.day);
      case 'E': return (t.length > 3 ? '星期' : t.length > 1 ? '周' : '') + WEEK[s.week];
      case 'a': return s.hour < 12 ? '上午' : '下午';
      default: return t;
    }
  });
  return cn ? out.replace('整分', '整') : out;
}

export function reading(bind: string | null | undefined, s: Sim): number | null {
  switch (bind) {
    case 'battery.percent': return s.battery;
    case 'activity.steps': return s.steps;
    case 'heart.last': return s.heart;
    case 'time.second': return s.second;
    case 'time.minute': return s.minute;
    case 'time.hour': return s.hour % 12 + s.minute / 60;
    default: return null;
  }
}
/** How full a bound layer is, 0 to 1, or null when there is no reading. */
export function level(l: Layer, s: Sim) { const v = reading(l.bind, s); return v === null ? null : Math.max(0, Math.min(1, v / (l.max ?? 100))); }

export function textOf(l: Layer, s: Sim) {
  if (!l.bind) return l.text ?? '';
  if (l.bind === 'time.now') return formatTime(l.format ?? 'HH:mm', s, l.cn);
  const v = reading(l.bind, s);
  if (v === null) return l.empty ?? '--';
  return (l.format ?? '{value}').replace('{value:,}', v.toLocaleString('en-US')).replace('{value:k}', (Math.round(v / 100) / 10).toFixed(1)).replace('{value}', String(v));
}

export const fontCss = (a: Assets, key: string | undefined, size: number) => `550 ${size}px ${a.font(key ?? 'label')}`;

export function effectAt(l: Layer, t: number, heart: number | null) {
  const s = t / 1000;
  switch (l.effect) {
    case 'breathe': return { scale: 1, alpha: .7 + .3 * Math.cos(s * Math.PI * 2 / 3), turn: 0 };
    case 'blink': return { scale: 1, alpha: s % 1 < .5 ? 1 : .25, turn: 0 };
    case 'spin': return { scale: 1, alpha: 1, turn: s * 60 % 360 };
    case 'beat': {
      const beat = 60 / (heart || 72), q = s % beat / beat;
      return { scale: 1 + .16 * Math.exp(-(((q - .12) / .07) ** 2)) + .09 * Math.exp(-(((q - .34) / .07) ** 2)), alpha: 1, turn: 0 };
    }
    default: return { scale: 1, alpha: 1, turn: 0 };
  }
}

/** Column of upright characters: shrinks to fit the height l.h. */
export function column(l: Layer, n: number) { const size = Math.min(l.size, (l.h ?? 380) / Math.max(1, n) / 1.05); return { size, pitch: size * 1.05 }; }

export function center(l: Layer): [number, number] {
  if (l.type === 'text') return l.vertical ? [l.x, l.y + (l.h ?? 380) / 2] : [l.x, l.y - l.size * .36];
  if (l.type === 'image' || l.type === 'shape' || l.type === 'bar') return [l.x + (l.w ?? 0) / 2, l.y + (l.h ?? 0) / 2];
  return [l.x, l.y];
}

const rad = (deg: number) => (deg - 90) * Math.PI / 180;
export const polar = (x: number, y: number, r: number, deg: number): [number, number] => [x + r * Math.cos(rad(deg)), y + r * Math.sin(rad(deg))];
/** Point on a rounded rectangle `inset` inside the screen edge, seen from the middle in a clock direction. */
export function edge(deg: number, inset: number, r: number): [number, number, number, number] {
  const dx = Math.cos(rad(deg)), dy = Math.sin(rad(deg)), w = W / 2 - inset, h = H / 2 - inset; let lo = 0, hi = 400;
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2, x = Math.abs(dx * m), y = Math.abs(dy * m);
    if (x <= w && y <= h && Math.hypot(Math.max(x - (w - r), 0), Math.max(y - (h - r), 0)) <= r) lo = m; else hi = m;
  }
  return [W / 2 + dx * lo, H / 2 + dy * lo, dx, dy];
}
/** Angles of the marks of a dial or its numerals. */
export function angles(l: Layer, n: number) {
  const a = l.from ?? 0, b = l.to ?? 360, full = b - a >= 360;
  return Array.from({ length: full ? n : n + (l.type === 'dial' ? 1 : 0) }, (_, i) => a + (b - a) * i / (full || l.type === 'dial' ? n : Math.max(1, n - 1)));
}
const spot = (l: Layer, deg: number): [number, number, number, number] => {
  if (l.screen) return edge(deg, l.inset ?? 12, l.radius ?? 60);
  const [x, y] = polar(l.x, l.y, l.size, deg); return [x, y, Math.cos(rad(deg)), Math.sin(rad(deg))];
};

export function ringTicks(l: Layer) {
  const inset = l.inset ?? 10, r = l.radius ?? 58, n = l.count ?? 60, major = Math.max(1, l.majorEvery ?? 5);
  const x1 = W - inset, y1 = H - inset, q = Math.PI * r / 2, a = (W - 2 * inset) / 2 - r, b = H - 2 * inset - 2 * r, w = W - 2 * inset - 2 * r;
  const len = [a, q, b, q, w, q, b, q, a], total = len.reduce((p, c) => p + c, 0);
  const at = [[W / 2, inset, 1, 0], [x1 - r, inset + r, -90, 0], [x1, inset + r, 0, 1], [x1 - r, y1 - r, 0, 0], [x1 - r, y1, -1, 0], [inset + r, y1 - r, 90, 0], [inset, y1 - r, 0, -1], [inset + r, inset + r, 180, 0], [inset + r, inset, 1, 0]];
  return Array.from({ length: n }, (_, i) => {
    let d = total * i / n, k = 0;
    while (k < 8 && d > len[k]) { d -= len[k]; k++; }
    const s = at[k]; let x, y, nx, ny;
    if (k % 2 === 0) { x = s[0] + s[2] * d; y = s[1] + s[3] * d; nx = -s[3]; ny = s[2]; }
    else { const t = (s[2] + 90 * d / len[k]) * Math.PI / 180; x = s[0] + r * Math.cos(t); y = s[1] + r * Math.sin(t); nx = -Math.cos(t); ny = -Math.sin(t); }
    const L = i % major === 0 ? l.majorLength ?? 20 : l.length ?? 12;
    return [x, y, x + nx * L, y + ny * L] as const;
  });
}

const paths = new Map<string, Path2D>();
const path = (d: string) => { let p = paths.get(d); if (!p) { if (paths.size > 200) paths.clear(); paths.set(d, p = new Path2D(d)); } return p; };

/** One hand, already moved and turned into place, at a scale where the length is 100. */
export function handParts(c: Ctx, face: Face, l: Layer, spec: string) {
  const main = color(face, l.color), pick: Record<string, string> = { m: main, n: color(face, l.minuteColor, main), i: color(face, l.insertColor, color(face, '$bg', '#000000')), s: color(face, l.secondColor, main), k: color(face, '$bg', '#000000') };
  for (const item of spec.split(';')) {
    const v = item.split(' '), n = v.slice(1).map(Number); c.fillStyle = pick[v[v.length - 1]];
    if (v[0] === 'p') { c.fill(path(v.slice(1, -1).join(' '))); continue; }
    c.beginPath(); if (v[0] === 'c') c.arc(0, 0, n[0], 0, Math.PI * 2); else c.roundRect(n[0], n[1], n[2], n[3], n[4]); c.fill();
  }
}
/** Half width, reach up and reach down of a hand, for a length of 100. */
export function handSize(spec: string) {
  let half = 0, up = 0, down = 0;
  for (const item of spec.split(';')) {
    const v = item.split(' '), n = (v[0] === 'p' ? item.slice(2, -2).match(/-?[\d.]+/g)! : v.slice(1, -1)).map(Number);
    const xy = v[0] === 'c' ? [-n[0], -n[0], n[0], n[0]] : v[0] === 'r' ? [n[0], n[1], n[0] + n[2], n[1] + n[3]] : n;
    xy.forEach((a, i) => { if (i % 2) { up = Math.max(up, -a); down = Math.max(down, a); } else half = Math.max(half, Math.abs(a)); });
  }
  return { half, up, down };
}
export const handsOf = (l: Layer) => HANDS[l.style ?? 'bar'] ?? HANDS.bar;

/** Fill for a layer: its gradient across the box, or its colour. */
export function ink(c: Ctx, face: Face, l: Layer, x: number, y: number, w: number, h: number, plain = l.color) {
  if (!l.gradient || l.gradient.length < 2) return color(face, plain);
  const t = (l.gradientAngle ?? 0) * Math.PI / 180, dx = Math.sin(t), dy = Math.cos(t), half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2, cx = x + w / 2, cy = y + h / 2;
  const g = c.createLinearGradient(cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half);
  l.gradient.forEach((s, i, a) => g.addColorStop(i / (a.length - 1), color(face, s))); return g;
}
const clear = (v?: string) => v === 'none';

function drawText(c: Ctx, face: Face, l: Layer, s: Sim, a: Assets) {
  const t = textOf(l, s); c.textBaseline = 'alphabetic';
  if (l.vertical) {
    const ch = [...t], { size, pitch } = column(l, ch.length); c.textAlign = 'center'; c.font = fontCss(a, l.font, size); c.fillStyle = ink(c, face, l, l.x - size / 2, l.y, size, pitch * ch.length);
    ch.forEach((k, i) => c.fillText(k, l.x, l.y + pitch * i + size * .86)); return;
  }
  c.textAlign = l.align ?? 'center'; c.font = fontCss(a, l.font, l.size);
  const w = l.gradient ? c.measureText(t).width : 0;
  c.fillStyle = ink(c, face, l, l.align === 'left' ? l.x : l.align === 'right' ? l.x - w : l.x - w / 2, l.y - l.size * .72, w, l.size * .72);
  c.fillText(t, l.x, l.y);
  if (l.caption) { c.font = fontCss(a, 'label', 20); c.fillStyle = color(face, '$muted'); c.fillText(l.caption, l.x, l.y + 30); }
}

export function drawLayer(c: Ctx, face: Face, l: Layer, s: Sim, a: Assets) {
  const fill = color(face, l.color);
  switch (l.type) {
    case 'text': drawText(c, face, l, s, a); break;
    case 'tickRing': {
      const now = reading(l.bind, s), n = l.count ?? 60; c.lineWidth = l.thickness ?? 4; c.lineCap = 'butt';
      ringTicks(l).forEach(([x, y, u, v], i) => {
        c.strokeStyle = now !== null && i <= now * n / 60 ? color(face, l.activeColor, fill) : fill;
        c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.stroke();
      });
      break;
    }
    case 'dial': {
      const n = l.count ?? 60, major = l.majorEvery ?? 5, f = l.bind ? level(l, s) : null; c.lineCap = 'butt';
      angles(l, n).forEach((deg, i) => {
        if (l.skip && i % l.skip === 0) return;
        const big = major > 0 && i % major === 0, [x, y, dx, dy] = spot(l, deg), L = big ? l.majorLength ?? 20 : l.length ?? 12;
        const k = f !== null && i <= f * n ? color(face, l.activeColor, fill) : l.hotFrom !== undefined && i >= l.hotFrom ? color(face, l.hotColor, fill) : big ? color(face, l.majorColor, fill) : fill;
        if (l.dot) { c.fillStyle = k; c.beginPath(); c.arc(x, y, l.dot, 0, Math.PI * 2); c.fill(); return; }
        c.strokeStyle = k; c.lineWidth = big ? l.majorThickness ?? l.thickness ?? 4 : l.thickness ?? 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x - dx * L, y - dy * L); c.stroke();
      });
      break;
    }
    case 'numerals': {
      const list = l.labels ?? [], size = l.textSize ?? 28; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = fontCss(a, l.font, size);
      angles(l, list.length).forEach((deg, i) => { if (!list[i]) return; const [x, y] = spot(l, deg); c.fillStyle = l.hotFrom !== undefined && i >= l.hotFrom ? color(face, l.hotColor, fill) : fill; c.fillText(list[i], x, y + size * .36); });
      break;
    }
    case 'hands': {
      const at = [s.hour % 12 * 30 + s.minute * .5, s.minute * 6 + s.second * .1, s.second * 6, 0];
      handsOf(l).forEach((spec, i) => { if (i === 2 && l.showSecond === false) return; c.save(); c.translate(l.x, l.y); c.rotate(at[i] * Math.PI / 180); c.scale(l.size / 100, l.size / 100); handParts(c, face, l, spec); c.restore(); });
      break;
    }
    case 'pointer': {
      const f = level(l, s); if (f === null) break;
      const from = l.from ?? 0, deg = from + ((l.to ?? 360) - from) * f, [x, y] = polar(l.x, l.y, l.size, deg);
      if (l.dot) {
        c.fillStyle = fill; c.beginPath(); c.arc(x, y, l.dot, 0, Math.PI * 2); c.fill();
        if (l.format) { const z = l.textSize ?? 32; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = fontCss(a, l.font, z); c.fillStyle = color(face, l.textColor); c.fillText(formatTime(l.format, s), x, y + z * .36); }
        break;
      }
      const [u, v] = polar(l.x, l.y, l.inner ?? 0, deg); c.lineCap = l.cap ?? 'butt'; c.lineWidth = l.thickness ?? 6; c.strokeStyle = fill; c.beginPath(); c.moveTo(u, v); c.lineTo(x, y); c.stroke();
      break;
    }
    case 'icon': c.save(); c.translate(l.x, l.y); c.scale(l.size / 100, l.size / 100); c.fillStyle = fill; c.fill(path(ICONS[l.icon ?? 'heart'] ?? ICONS.heart)); c.restore(); break;
    case 'arc': {
      const f = l.bind ? level(l, s) ?? 0 : 0, from = l.from ?? 0, sweep = (l.to ?? 360) - from, box = [l.x - l.size, l.y - l.size, l.size * 2, l.size * 2] as const;
      c.lineWidth = l.thickness ?? 10; c.lineCap = l.cap ?? 'round';
      if (!clear(l.color)) { c.strokeStyle = l.bind ? fill : ink(c, face, l, ...box); c.beginPath(); c.arc(l.x, l.y, l.size, rad(from), rad(from + sweep)); c.stroke(); }
      if (f > 0) { c.strokeStyle = ink(c, face, l, ...box, l.activeColor); c.beginPath(); c.arc(l.x, l.y, l.size, rad(from), rad(from + sweep * f)); c.stroke(); }
      break;
    }
    case 'bar': {
      const f = l.bind ? level(l, s) ?? 0 : 0, n = Math.max(1, l.count ?? 1), w = l.w ?? 80, h = l.h ?? 20, gap = l.gap ?? 4, one = (w - gap * (n - 1)) / n, r = Math.min(l.radius ?? 4, one / 2, h / 2), on = color(face, l.activeColor);
      const box = (x: number, k: string, wide = one) => { c.fillStyle = k; c.beginPath(); c.roundRect(x, l.y, wide, h, r); c.fill(); };
      for (let i = 0; i < n; i++) box(l.x + i * (one + gap), n > 1 && i < Math.round(f * n) ? on : fill);
      if (n === 1 && f > 0) box(l.x, on, Math.max(2 * r, w * f));
      break;
    }
    case 'shape': {
      const w = l.w ?? 80, h = l.h ?? 80, vw = l.shape === 'path' ? l.vw ?? w : w, vh = l.shape === 'path' ? l.vh ?? h : h, k = ink(c, face, l, 0, 0, vw, vh);
      c.save(); c.translate(l.x, l.y); c.scale(w / vw, h / vh); c.fillStyle = c.strokeStyle = k; c.lineWidth = l.stroke ?? 0; c.lineJoin = 'round'; c.lineCap = 'round';
      const p = l.shape === 'path' ? path(l.d ?? '') : new Path2D();
      if (l.shape === 'ellipse') p.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); else if (l.shape !== 'path') p.roundRect(0, 0, w, h, Math.min(l.radius ?? 0, w / 2, h / 2));
      if (l.stroke) c.stroke(p); else c.fill(p); c.restore();
      break;
    }
    case 'image': { const im = a.image(l.file); if (im) c.drawImage(im, l.x, l.y, l.w ?? 0, l.h ?? 0); }
  }
}
/** A layer with its opacity, rotation and effect. */
export function placeLayer(c: Ctx, face: Face, l: Layer, s: Sim, a: Assets, t: number | null = null) {
  c.save(); c.globalAlpha = l.opacity ?? 1;
  const e = t !== null && l.effect && l.effect !== 'none' ? effectAt(l, t, s.heart) : null, turn = (l.rotate ?? 0) + (e?.turn ?? 0);
  if (e || turn) { const [x, y] = center(l); c.globalAlpha *= e?.alpha ?? 1; c.translate(x, y); c.rotate(turn * Math.PI / 180); if (e) c.scale(e.scale, e.scale); c.translate(-x, -y); }
  drawLayer(c, face, l, s, a); c.restore();
}
export const offFull = (l: Layer) => !!l.hidden || l.low.mode === 'only';

export function drawFace(c: Ctx, face: Face, s: Sim, a: Assets, t: number | null = null) {
  const bg = face.background;
  c.fillStyle = color(face, bg.color, '#000000'); c.fillRect(0, 0, W, H);
  const v = bg.type === 'video' && a.video && a.video.readyState >= 2 ? a.video : null;
  const pic = v ?? (bg.type === 'image' ? a.image(bg.file) : bg.type === 'video' ? a.image(bg.poster) : null);
  if (pic) { c.drawImage(pic, 0, 0, W, H); if (bg.dim) { c.fillStyle = `rgba(0,0,0,${bg.dim})`; c.fillRect(0, 0, W, H); } }
  for (const l of face.layers) if (!offFull(l)) placeLayer(c, face, l, s, a, t);
}

let probe: Ctx | null = null;
export const measurer = () => probe ??= document.createElement('canvas').getContext('2d')!;

function plainBounds(l: Layer, s: Sim, a: Assets): Box {
  const round = (r: number): Box => ({ x: l.x - r, y: l.y - r, w: 2 * r, h: 2 * r });
  switch (l.type) {
    case 'image': case 'shape': case 'bar': return { x: l.x, y: l.y, w: l.w ?? 0, h: l.h ?? 0 };
    case 'tickRing': { const i = l.inset ?? 10; return { x: i, y: i, w: W - 2 * i, h: H - 2 * i }; }
    case 'dial': case 'numerals': { const pad = l.type === 'numerals' ? (l.textSize ?? 28) / 2 : l.dot ?? 0; if (!l.screen) return round(l.size + pad); const i = (l.inset ?? 12) - pad; return { x: i, y: i, w: W - 2 * i, h: H - 2 * i }; }
    case 'icon': return round(l.size / 2);
    case 'arc': return round(l.size + (l.thickness ?? 10) / 2);
    case 'pointer': return round(l.size + (l.dot ?? 0));
    case 'hands': return round(l.size * .95);
  }
  const c = measurer(), t = textOf(l, s) || ' '; c.textAlign = 'left';
  if (l.vertical) { const n = [...t].length, { size, pitch } = column(l, n); return { x: l.x - size / 2, y: l.y, w: size, h: pitch * n }; }
  c.font = fontCss(a, l.font, l.size);
  const m = c.measureText(t); let w = m.width, below = Math.max(0, m.actualBoundingBoxDescent);
  if (l.caption) { c.font = fontCss(a, 'label', 20); w = Math.max(w, c.measureText(l.caption).width); below = 36; }
  const x = l.align === 'left' ? l.x : l.align === 'right' ? l.x - w : l.x - w / 2;
  return { x, y: l.y - m.actualBoundingBoxAscent, w, h: m.actualBoundingBoxAscent + below };
}
export function bounds(l: Layer, s: Sim, a: Assets): Box {
  const b = plainBounds(l, s, a); if (!l.rotate) return b;
  const [cx, cy] = center(l), t = l.rotate * Math.PI / 180, xs: number[] = [], ys: number[] = [];
  for (const x of [b.x, b.x + b.w]) for (const y of [b.y, b.y + b.h]) { xs.push(cx + (x - cx) * Math.cos(t) - (y - cy) * Math.sin(t)); ys.push(cy + (x - cx) * Math.sin(t) + (y - cy) * Math.cos(t)); }
  const x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
export function union(list: Box[]): Box {
  const x = Math.min(...list.map(b => b.x)), y = Math.min(...list.map(b => b.y));
  return { x, y, w: Math.max(...list.map(b => b.x + b.w)) - x, h: Math.max(...list.map(b => b.y + b.h)) - y };
}
