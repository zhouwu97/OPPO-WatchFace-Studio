// Works out what low-power mode can show, and draws the pictures the MCU needs.
import { HANDS, W, H, color, drawLayer, fontCss, measurer, type Assets } from './render';
import type { Face, Layer, Sim } from './types';

export type LowKind = 'static' | 'digits' | 'hands' | 'unsupported' | 'hidden';
const PARTS: Record<string, [string, string][]> = { 'HH:mm': [['hour10', 'hour1'], ['minute10', 'minute1']], HH: [['hour10', 'hour1']], mm: [['minute10', 'minute1']] };

export function resolveLow(l: Layer): Layer {
  if (l.low.mode !== 'override') return l;
  const { mode: _, ...rest } = l.low;
  return { ...l, ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) } as Layer;
}
export function lowKind(l: Layer): LowKind {
  if (l.hidden || l.low.mode === 'hide') return 'hidden';
  if (l.type === 'hands') return 'hands';
  if (l.type === 'text') return !l.bind ? 'static' : l.bind === 'time.now' && PARTS[l.format ?? 'HH:mm'] ? 'digits' : 'unsupported';
  if (l.type === 'arc') return 'unsupported';
  return 'static';
}
export interface Widget { kind: 'digit' | 'hand'; source: string; x: number; y: number; images: number[]; rx?: number; ry?: number }
export interface LowPlan { background: HTMLCanvasElement; images: HTMLCanvasElement[]; widgets: Widget[]; outside: string[] }

function sheet(w: number, h: number) {
  const k = document.createElement('canvas'); k.width = Math.max(1, Math.ceil(w)); k.height = Math.max(1, Math.ceil(h));
  return [k, k.getContext('2d')!] as const;
}

export function planLow(face: Face, a: Assets): LowPlan {
  const [background, bg] = sheet(W, H), images: HTMLCanvasElement[] = [], widgets: Widget[] = [], outside: string[] = [], shared = new Map<string, { first: number; cw: number; up: number; h: number }>();
  const b = face.background, still: Sim = { hour: 0, minute: 0, second: 0, month: 1, day: 1, week: 0, battery: null, steps: null, heart: null };
  bg.fillStyle = color(face, b.color, '#000000'); bg.fillRect(0, 0, W, H);
  const pic = a.image(b.type === 'image' ? b.file : b.type === 'video' ? b.poster : undefined);
  if (pic) { bg.drawImage(pic, 0, 0, W, H); if (b.dim) { bg.fillStyle = `rgba(0,0,0,${b.dim})`; bg.fillRect(0, 0, W, H); } }
  for (const raw of face.layers) {
    const kind = lowKind(raw), l = resolveLow(raw);
    if (kind === 'static') drawLayer(bg, face, { ...l, bind: null }, still, a);
    if (kind === 'digits') {
      const css = fontCss(a, l.font, l.size), fill = color(face, l.color), key = css + fill; let g = shared.get(key);
      const m = measurer(); m.font = css; m.textAlign = 'left';
      if (!g) {
        const ms = [...'0123456789'].map(d => m.measureText(d));
        const cw = Math.ceil(Math.max(...ms.map(x => x.width))), up = Math.ceil(Math.max(...ms.map(x => x.actualBoundingBoxAscent))) + 1, h = up + Math.ceil(Math.max(0, ...ms.map(x => x.actualBoundingBoxDescent))) + 1;
        g = { first: images.length, cw, up, h }; shared.set(key, g);
        for (const d of '0123456789') { const [k, c] = sheet(cw, h); c.font = css; c.fillStyle = fill; c.textAlign = 'center'; c.fillText(d, cw / 2, up); images.push(k); }
      }
      const groups = PARTS[l.format ?? 'HH:mm'], colon = groups.length > 1 ? Math.ceil(m.measureText(':').width) : 0, total = groups.length * 2 * g.cw + colon;
      let x = Math.round(l.align === 'left' ? l.x : l.align === 'right' ? l.x - total : l.x - total / 2);
      const y = Math.round(l.y - g.up);
      if (x < 0 || y < 0 || x + total > W || y + g.h > H) outside.push(raw.name);
      groups.forEach((pair, i) => {
        if (i) { bg.font = css; bg.fillStyle = fill; bg.textAlign = 'center'; bg.fillText(':', x + colon / 2, l.y); x += colon; }
        for (const source of pair) {
          const n = source === 'hour10' ? 3 : source === 'minute10' ? 6 : 10;
          widgets.push({ kind: 'digit', source, x, y, images: Array.from({ length: n }, (_, d) => g!.first + d) }); x += g!.cw;
        }
      });
    }
    if (kind === 'hands') {
      const main = color(face, l.color), sec = color(face, l.secondColor, main), names = ['hour', 'minute', ...(l.showSecond === false ? [] : ['second'])] as ('hour' | 'minute' | 'second')[];
      names.forEach((n, i) => {
        const [len, tail, wide] = HANDS[n], last = i === names.length - 1, cap = l.size * .05, hw = Math.max(l.size * wide / 2, last ? cap : 0) + 1;
        const up = Math.ceil(l.size * len) + 1, down = Math.ceil(l.size * tail) + 1, half = Math.ceil(hw), [k, c] = sheet(half * 2, up + down), w = l.size * wide;
        c.fillStyle = n === 'second' ? sec : main; c.beginPath(); c.roundRect(half - w / 2, up - l.size * len, w, l.size * (len + tail), w / 2); c.fill();
        if (last) { c.fillStyle = sec; c.beginPath(); c.arc(half, up, cap, 0, Math.PI * 2); c.fill(); }
        const x = Math.round(l.x) - half, y = Math.round(l.y) - up;
        if ((x < 0 || y < 0 || x + half * 2 > W || y + up + down > H) && !outside.includes(raw.name)) outside.push(raw.name);
        widgets.push({ kind: 'hand', source: n + 'Hand', x, y, rx: half, ry: up, images: [images.length] }); images.push(k);
      });
    }
  }
  return { background, images, widgets, outside };
}

export function drawPlan(c: CanvasRenderingContext2D, p: LowPlan, s: Sim) {
  c.drawImage(p.background, 0, 0);
  const digit: Record<string, number> = { hour10: Math.floor(s.hour / 10), hour1: s.hour % 10, minute10: Math.floor(s.minute / 10), minute1: s.minute % 10 };
  const angle: Record<string, number> = { hourHand: s.hour % 12 * 30 + s.minute * .5, minuteHand: s.minute * 6, secondHand: s.second * 6 };
  for (const w of p.widgets) {
    if (w.kind === 'digit') { c.drawImage(p.images[w.images[digit[w.source]]], w.x, w.y); continue; }
    c.save(); c.translate(w.x + w.rx!, w.y + w.ry!); c.rotate(angle[w.source] * Math.PI / 180); c.drawImage(p.images[w.images[0]], -w.rx!, -w.ry!); c.restore();
  }
}
