// Moving, scaling and restyling layers. Nothing here draws.
import { bounds, H, union, W, type Assets, type Box } from './render';
import type { Style } from './parts';
import type { Face, Layer, Sim } from './types';

/** Follows the screen edge, so it has no position of its own. */
export const fixed = (l: Layer) => l.type === 'tickRing' || !!l.screen && (l.type === 'dial' || l.type === 'numerals');
export const members = (layers: Layer[], l: Layer) => l.group ? layers.filter(x => x.group === l.group) : [l];
export const moved = (l: Layer, dx: number, dy: number): Partial<Layer> => fixed(l) ? {} : { x: Math.round(l.x + dx), y: Math.round(l.y + dy) };
const SCALED = ['size', 'w', 'h', 'textSize', 'thickness', 'majorThickness', 'length', 'majorLength', 'inner', 'dot', 'gap', 'radius', 'stroke'] as const;
const fine = (v: number) => Math.round(v * 10) / 10;
/** Scale around a point. The sizes stay within what the sliders allow. */
export function scaled(l: Layer, k: number, cx: number, cy: number): Partial<Layer> {
  if (fixed(l)) return {};
  const top = l.type === 'text' ? 260 : 215; if (l.size) k = Math.min(top / l.size, Math.max(10 / l.size, k));
  const p: Record<string, number> = { x: Math.round(cx + (l.x - cx) * k), y: Math.round(cy + (l.y - cy) * k) };
  for (const f of SCALED) if (typeof l[f] === 'number') p[f] = f === 'size' || f === 'w' || f === 'h' ? Math.max(1, Math.round((l[f] as number) * k)) : fine((l[f] as number) * k);
  return p;
}
export const boxOf = (list: Layer[], s: Sim, a: Assets): Box => union(list.map(l => bounds(l, s, a)));

/** Change the look of a layer, keeping about the same width on screen. */
export function restyle(l: Layer, style: Style, s: Sim, a: Assets): Partial<Layer> {
  const p: Partial<Layer> = { ...style.set }; if (l.type !== 'text') return p;
  const clock = l.bind === 'time.now' && /[Hh]/.test(l.format ?? ''), old = l.format ?? '';
  if (l.bind !== 'time.now') { p.cn = undefined; p.vertical = undefined; }
  if (clock && p.vertical) p.format = /m/.test(old) ? /[Hh]/.test(old) ? 'ah点mm分' : old : old;
  else if (clock && p.cn && /m/.test(old)) p.format = 'h点mm';
  else if (clock && !p.cn && l.cn) p.format = /m/.test(old) ? 'HH:mm' : 'HH';
  if (p.vertical) return l.vertical ? p : { ...p, size: 72, h: 372, y: 29 };
  const base = l.vertical ? { ...l, vertical: undefined, size: 60, y: 240 } : l, next = { ...base, ...p }, w0 = l.vertical ? 230 : bounds(l, s, a).w, w1 = bounds(next, s, a).w;
  if (l.vertical) { p.y = 240; p.h = undefined; }
  p.size = Math.round(Math.min(260, Math.max(12, base.size * Math.min(1.7, w0 / Math.max(1, w1))))); return p;
}
export const STYLED_TYPES = ['text', 'hands', 'dial', 'numerals', 'arc', 'bar', 'icon'];
export const sameStyle = (l: Layer, style: Style) => Object.entries(style.set).every(([k, v]) => JSON.stringify((l as unknown as Record<string, unknown>)[k]) === JSON.stringify(v));

/** Bring a set of new layers to a spot, inside the screen. */
export function placeAt(list: Layer[], x: number, y: number, s: Sim, a: Assets): Layer[] {
  if (list.every(fixed)) return list;
  const b = boxOf(list, s, a), cx = Math.abs(x - W / 2) < 10 ? W / 2 : x, clamp = (v: number, size: number, max: number) => size >= max - 12 ? max / 2 : Math.min(max - 6 - size / 2, Math.max(6 + size / 2, v));
  const dx = clamp(cx, b.w, W) - (b.x + b.w / 2), dy = clamp(y, b.h, H) - (b.y + b.h / 2); return list.map(l => ({ ...l, ...moved(l, dx, dy) }));
}
/** Keep only the fonts in use, and add the ones a new style needs. */
export function withFonts(f: Face, library: Record<string, string>): Face {
  const need = new Set(['label', ...f.layers.map(l => l.font).filter((x): x is string => !!x)]), fonts: Record<string, string> = {};
  for (const k of need) { const v = f.fonts[k] ?? library[k]; if (v) fonts[k] = v; }
  return JSON.stringify(fonts) === JSON.stringify(f.fonts) ? f : { ...f, fonts };
}
