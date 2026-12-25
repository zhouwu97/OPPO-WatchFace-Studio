import { create } from 'zustand';
import { api } from './api';
import { fixed, members, withFonts } from './layout';
import { LIBRARY, newId } from './parts';
import { bounds, H, W, type Assets } from './render';
import type { Face, Layer, Low, Sim } from './types';

const today = new Date();
export const SAMPLES = {
  normal: { battery: 82, steps: 6420, heart: 78 }, none: { battery: null, steps: null, heart: null }, long: { battery: 100, steps: 99999, heart: 188 },
} as const;
interface State {
  face: Face | null; sel: string | null; low: boolean; zoom: number; home: 'new' | 'mine'; past: Face[]; future: Face[]; saved: 'yes' | 'saving' | 'failed';
  sample: keyof typeof SAMPLES; minutes: number; assets: Assets | null;
  open(f: Face): void; close(): Promise<void>; edit(fn: (f: Face) => Face, tag?: string): void; patch(id: string, p: Partial<Layer>, tag?: string): void;
  patchAll(ps: Record<string, Partial<Layer>>, tag?: string): void; add(list: Layer[]): void; removeLayer(id: string): void; duplicate(id: string): void; undo(): void; redo(): void; flush(): Promise<boolean>;
}
export const simOf = (s: Pick<State, 'sample' | 'minutes'>): Sim => ({
  hour: Math.floor(s.minutes / 60), minute: s.minutes % 60, second: 36, month: today.getMonth() + 1, day: today.getDate(), week: today.getDay(), ...SAMPLES[s.sample],
});

let timer = 0, lastTag = '', lastAt = 0, writing: Promise<boolean> = Promise.resolve(true);
const LOW_KEYS = ['x', 'y', 'size', 'w', 'h', 'color', 'align'] as const;

/** Keep the tap area around its layer, at least a fingertip wide. */
export function withTap(l: Layer, a: Assets | null): Layer {
  if (!l.tap || !a) return l;
  const b = bounds(l, { hour: 20, minute: 8, second: 0, month: 12, day: 25, week: 5, ...SAMPLES.normal }, a), w = Math.min(W, Math.max(72, b.w + 24)), h = Math.min(H, Math.max(64, b.h + 20));
  const x = Math.min(W - w, Math.max(0, b.x + b.w / 2 - w / 2)), y = Math.min(H - h, Math.max(0, b.y + b.h / 2 - h / 2));
  return { ...l, tap: { ...l.tap, area: [x, y, w, h].map(Math.round) as [number, number, number, number] } };
}

export const useStore = create<State>((set, get) => {
  const queue = () => { set({ saved: 'saving' }); clearTimeout(timer); timer = window.setTimeout(() => get().flush(), 600); };
  return {
    face: null, sel: null, low: false, zoom: 1, home: 'new', past: [], future: [], saved: 'yes', sample: 'normal', minutes: 10 * 60 + 8, assets: null,
    open: face => { lastTag = ''; set({ face, sel: null, low: false, past: [], future: [], saved: 'yes' }); },
    close: async () => { if (await get().flush()) set({ face: null, home: 'mine' }); },
    edit: (fn, tag = '') => {
      const { face, past } = get(); if (!face) return;
      let next = fn(face); if (next === face) return; next = withFonts(next, LIBRARY);
      const now = Date.now(), merge = tag !== '' && tag === lastTag && now - lastAt < 900; lastTag = tag; lastAt = now;
      set({ face: next, past: merge ? past : [...past.slice(-99), face], future: [] }); queue();
    },
    patch: (id, p, tag = Object.keys(p).join()) => get().patchAll({ [id]: p }, tag),
    patchAll: (ps, tag = '') => {
      const { low, assets } = get();
      get().edit(f => ({
        ...f, layers: f.layers.map(l => {
          const p = ps[l.id]; if (!p) return l;
          if (!low) return withTap({ ...l, ...p }, assets);
          const own = Object.fromEntries(Object.entries(p).filter(([k]) => (LOW_KEYS as readonly string[]).includes(k)));
          if (l.low.mode === 'only') return { ...l, ...own, low: (p.low as Low) ?? l.low };  // It exists only here, so change it directly.
          return { ...l, low: Object.keys(own).length ? { ...l.low, ...own, mode: 'override' } as Low : (p.low as Low) ?? l.low };
        }),
      }), tag && Object.keys(ps).join() + tag);
    },
    add: list => {
      const group = list.length > 1 ? newId() : undefined, own = list.map(l => withTap({ ...l, id: newId(), group }, get().assets));
      // Marks around the edge belong under everything else.
      get().edit(f => ({ ...f, layers: own.every(fixed) ? [...own, ...f.layers] : [...f.layers, ...own] })); set({ sel: own.at(-1)!.id });
    },
    removeLayer: id => { const l = get().face?.layers.find(x => x.id === id); if (!l) return; get().edit(f => { const gone = members(f.layers, l); return { ...f, layers: f.layers.filter(x => !gone.includes(x)) }; }); set({ sel: null }); },
    duplicate: id => { const f = get().face, l = f?.layers.find(x => x.id === id); if (!f || !l) return; get().add(members(f.layers, l).map(x => ({ ...x, x: x.x + 14, y: x.y + 14 }))); },
    undo: () => { const { past, face, future } = get(); if (!past.length || !face) return; lastTag = ''; set({ face: past.at(-1)!, past: past.slice(0, -1), future: [face, ...future] }); queue(); },
    redo: () => { const { past, face, future } = get(); if (!future.length || !face) return; lastTag = ''; set({ face: future[0], past: [...past, face], future: future.slice(1) }); queue(); },
    flush: () => {
      clearTimeout(timer);
      return writing = writing.then(async () => {
        const face = get().face; if (!face || get().saved === 'yes') return true;
        try { await api.save(face); if (get().face === face) set({ saved: 'yes' }); return true; }
        catch { set({ saved: 'failed' }); return false; }
      });
    },
  };
});
