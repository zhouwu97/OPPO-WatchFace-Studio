// Draws a design. Keep every formula in step with engine/src/studio/engine/Dial.java.
import type { Face, Layer, Sim } from './types';

export const W = 372, H = 430;
type Ctx = CanvasRenderingContext2D;
export interface Assets { font(key: string): string; image(file?: string): CanvasImageSource | null; video?: HTMLVideoElement | null }

const WEEK = '日一二三四五六';
const two = (n: number) => String(n).padStart(2, '0');

export function color(face: Face, v: string | undefined, fallback = '#FFFFFF') {
  if (!v) return fallback;
  return v[0] === '$' ? face.theme[v.slice(1)] ?? fallback : v;
}

export function formatTime(f: string, s: Sim) {
  const h12 = s.hour % 12 || 12;
  return f.replace(/([A-Za-z])\1*/g, t => {
    const long = t.length > 1;
    switch (t[0]) {
      case 'H': return long ? two(s.hour) : `${s.hour}`;
      case 'h': return long ? two(h12) : `${h12}`;
      case 'm': return two(s.minute);
      case 's': return two(s.second);
      case 'M': return long ? two(s.month) : `${s.month}`;
      case 'd': return long ? two(s.day) : `${s.day}`;
      case 'E': return (t.length > 3 ? '星期' : '周') + WEEK[s.week];
      case 'a': return s.hour < 12 ? '上午' : '下午';
      default: return t;
    }
  });
}

export function reading(bind: string | null | undefined, s: Sim): number | null {
  switch (bind) {
    case 'battery.percent': return s.battery;
    case 'activity.steps': return s.steps;
    case 'heart.last': return s.heart;
    case 'time.second': return s.second;
    default: return null;
  }
}

export function textOf(l: Layer, s: Sim) {
  if (!l.bind) return l.text ?? '';
  if (l.bind === 'time.now') return formatTime(l.format ?? 'HH:mm', s);
  const v = reading(l.bind, s);
  if (v === null) return l.empty ?? '--';
  return (l.format ?? '{value}').replace('{value:,}', v.toLocaleString('en-US')).replace('{value}', String(v));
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

function center(l: Layer): [number, number] {
  if (l.type === 'text') return [l.x, l.y - l.size * .36];
  if (l.type === 'image') return [l.x + (l.w ?? 0) / 2, l.y + (l.h ?? 0) / 2];
  return [l.x, l.y];
}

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

export const HANDS = { hour: [.56, .1, .085], minute: [.86, .1, .06], second: [.95, .2, .02] } as const;

function hand(c: Ctx, l: Layer, deg: number, [len, tail, wide]: readonly [number, number, number], fill: string) {
  const r = l.size, w = r * wide;
  c.save(); c.translate(l.x, l.y); c.rotate(deg * Math.PI / 180); c.fillStyle = fill;
  c.beginPath(); c.roundRect(-w / 2, -r * len, w, r * (len + tail), w / 2); c.fill(); c.restore();
}

function iconPath(name = 'heart') {
  const p = new Path2D();
  if (name === 'bolt') { p.moveTo(10, -50); p.lineTo(-30, 8); p.lineTo(-4, 8); p.lineTo(-10, 50); p.lineTo(30, -10); p.lineTo(4, -10); p.closePath(); }
  else if (name === 'dot') p.arc(0, 0, 40, 0, Math.PI * 2);
  else if (name === 'star') { for (let i = 0; i < 10; i++) { const t = (-90 + 36 * i) * Math.PI / 180, r = i % 2 ? 20 : 48; p.lineTo(r * Math.cos(t), r * Math.sin(t)); } p.closePath(); }
  else { p.moveTo(0, 42); p.bezierCurveTo(-70, -6, -48, -46, -22, -40); p.bezierCurveTo(-8, -38, 0, -26, 0, -20); p.bezierCurveTo(0, -26, 8, -38, 22, -40); p.bezierCurveTo(48, -46, 70, -6, 0, 42); p.closePath(); }
  return p;
}

export function drawLayer(c: Ctx, face: Face, l: Layer, s: Sim, a: Assets) {
  const fill = color(face, l.color);
  switch (l.type) {
    case 'text':
      c.textAlign = l.align ?? 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = fill;
      c.font = fontCss(a, l.font, l.size); c.fillText(textOf(l, s), l.x, l.y);
      if (l.caption) { c.font = fontCss(a, l.font, 20); c.fillStyle = color(face, '$muted'); c.fillText(l.caption, l.x, l.y + 32); }
      break;
    case 'tickRing': {
      const now = reading(l.bind, s), n = l.count ?? 60; c.lineWidth = l.thickness ?? 4; c.lineCap = 'butt';
      ringTicks(l).forEach(([x, y, u, v], i) => {
        c.strokeStyle = now !== null && i <= now * n / 60 ? color(face, l.activeColor, fill) : fill;
        c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.stroke();
      });
      break;
    }
    case 'hands': {
      const sec = color(face, l.secondColor, fill);
      hand(c, l, s.hour % 12 * 30 + s.minute * .5, HANDS.hour, fill); hand(c, l, s.minute * 6 + s.second * .1, HANDS.minute, fill);
      if (l.showSecond !== false) hand(c, l, s.second * 6, HANDS.second, sec);
      c.fillStyle = sec; c.beginPath(); c.arc(l.x, l.y, l.size * .05, 0, Math.PI * 2); c.fill();
      break;
    }
    case 'icon': c.save(); c.translate(l.x, l.y); c.scale(l.size / 100, l.size / 100); c.fillStyle = fill; c.fill(iconPath(l.icon)); c.restore(); break;
    case 'arc': {
      const v = reading(l.bind, s), f = v === null ? 0 : Math.max(0, Math.min(1, v / (l.max ?? 100)));
      c.lineWidth = l.thickness ?? 10; c.lineCap = 'round'; c.strokeStyle = fill; c.beginPath(); c.arc(l.x, l.y, l.size, 0, Math.PI * 2); c.stroke();
      if (f > 0) { c.strokeStyle = color(face, l.activeColor); c.beginPath(); c.arc(l.x, l.y, l.size, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); c.stroke(); }
      break;
    }
    case 'image': { const im = a.image(l.file); if (im) c.drawImage(im, l.x, l.y, l.w ?? 0, l.h ?? 0); }
  }
}

export function drawFace(c: Ctx, face: Face, s: Sim, a: Assets, t: number | null = null) {
  const bg = face.background;
  c.fillStyle = color(face, bg.color, '#000000'); c.fillRect(0, 0, W, H);
  const v = bg.type === 'video' && a.video && a.video.readyState >= 2 ? a.video : null;
  const pic = v ?? (bg.type === 'image' ? a.image(bg.file) : bg.type === 'video' ? a.image(bg.poster) : null);
  if (pic) { c.drawImage(pic, 0, 0, W, H); if (bg.dim) { c.fillStyle = `rgba(0,0,0,${bg.dim})`; c.fillRect(0, 0, W, H); } }
  for (const l of face.layers) {
    if (l.hidden) continue;
    c.save();
    if (t !== null && l.effect && l.effect !== 'none') {
      const e = effectAt(l, t, s.heart), [x, y] = center(l);
      c.globalAlpha = e.alpha; c.translate(x, y); c.rotate(e.turn * Math.PI / 180); c.scale(e.scale, e.scale); c.translate(-x, -y);
    }
    drawLayer(c, face, l, s, a); c.restore();
  }
}

export interface Box { x: number; y: number; w: number; h: number }
let probe: Ctx | null = null;
export const measurer = () => probe ??= document.createElement('canvas').getContext('2d')!;

export function bounds(l: Layer, s: Sim, a: Assets): Box {
  if (l.type === 'image') return { x: l.x, y: l.y, w: l.w ?? 0, h: l.h ?? 0 };
  if (l.type === 'tickRing') { const i = l.inset ?? 10; return { x: i, y: i, w: W - 2 * i, h: H - 2 * i }; }
  if (l.type !== 'text') { const r = l.type === 'icon' ? l.size / 2 : l.type === 'arc' ? l.size + (l.thickness ?? 10) / 2 : l.size * .95; return { x: l.x - r, y: l.y - r, w: 2 * r, h: 2 * r }; }
  const c = measurer(); c.textAlign = 'left'; c.font = fontCss(a, l.font, l.size);
  const m = c.measureText(textOf(l, s) || ' '); let w = m.width, below = Math.max(0, m.actualBoundingBoxDescent);
  if (l.caption) { c.font = fontCss(a, l.font, 20); w = Math.max(w, c.measureText(l.caption).width); below = 38; }
  const x = l.align === 'left' ? l.x : l.align === 'right' ? l.x - w : l.x - w / 2;
  return { x, y: l.y - m.actualBoundingBoxAscent, w, h: m.actualBoundingBoxAscent + below };
}
