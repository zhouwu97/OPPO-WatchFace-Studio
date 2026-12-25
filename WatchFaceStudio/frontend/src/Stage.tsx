import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { boxOf, fixed, members, moved, scaled } from './layout';
import { drawPlan, lowKind, resolveLow, type LowPlan } from './low';
import { bounds, drawFace, H, level, offFull, polar, W, type Assets } from './render';
import { useStore } from './store';
import type { Layer, Sim } from './types';

const SNAP = 5;
export function Stage({ assets, plan, sim, video, onStyle }: { assets: Assets; plan: LowPlan | null; sim: Sim; video: RefObject<HTMLVideoElement | null>; onStyle(): void }) {
  const st = useStore(), face = st.face!, scale = st.zoom, box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), [guide, setGuide] = useState<{ x?: number; y?: number }>({}), [busy, setBusy] = useState(false);
  const drag = useRef<{ list: Layer[]; px: number; py: number; corner: boolean; tag: string } | null>(null);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => useStore.setState({ zoom: Math.max(.4, Math.min(2.6, (e.contentRect.width - 40) / (W + 12), (e.contentRect.height - 44) / (H + 12))) }));
    o.observe(box.current!); return () => o.disconnect();
  }, []);
  const moving = !st.low && (face.background.type === 'video' || face.layers.some(l => !offFull(l) && l.effect && l.effect !== 'none'));
  useEffect(() => {
    const k = canvas.current!, dpr = devicePixelRatio || 1, c = k.getContext('2d')!; k.width = Math.round(W * scale * dpr); k.height = Math.round(H * scale * dpr);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches; let raf = 0;
    const paint = (t: number) => {
      c.setTransform(k.width / W, 0, 0, k.height / H, 0, 0);
      if (st.low) { if (plan) drawPlan(c, plan, sim); } else drawFace(c, face, sim, { ...assets, video: video.current }, still ? null : t);
      if (moving && !still) raf = requestAnimationFrame(paint);
    };
    paint(performance.now()); return () => cancelAnimationFrame(raf);
  });
  const shown = face.layers.filter(l => st.low ? !['hidden', 'unsupported'].includes(lowKind(l)) : !offFull(l)).map(l => st.low ? resolveLow(l) : l);
  const sel = shown.find(l => l.id === st.sel), list = sel ? members(shown, sel) : [], b = sel && boxOf(list, sim, assets), title = sel && face.layers.find(l => l.id === sel.id)!.name;
  const at = (e: PointerEvent) => { const r = canvas.current!.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  function touches(l: Layer, x: number, y: number) {
    const q = bounds(l, sim, assets), far = Math.hypot(x - l.x, y - l.y);
    if (l.type === 'tickRing') { const d = (l.inset ?? 10) + (l.majorLength ?? 20); return x < d || y < d || x > W - d || y > H - d; }
    if (l.type === 'dial' || l.type === 'numerals') {
      const pad = l.type === 'dial' ? Math.max(l.majorLength ?? 20, l.dot ?? 0) + 4 : (l.textSize ?? 28) * .7, d = (l.inset ?? 12) + pad;
      return l.screen ? x < d || y < d || x > W - d || y > H - d : Math.abs(far - l.size + (l.type === 'dial' ? pad / 2 : 0)) < pad;
    }
    if (l.type === 'hands') return far < l.size * .3;
    if (l.type === 'arc') return Math.abs(far - l.size) < (l.thickness ?? 10) / 2 + 6;
    if (l.type === 'pointer') { const f = level(l, sim); if (f === null) return false; const [u, v] = polar(l.x, l.y, l.dot ? l.size : (l.size + (l.inner ?? 0)) / 2, (l.from ?? 0) + ((l.to ?? 360) - (l.from ?? 0)) * f); return Math.hypot(x - u, y - v) < (l.dot ?? (l.size - (l.inner ?? 0)) / 2) + 6; }
    // A shape over the whole screen acts as the background. It can still be picked in the layer list.
    if (l.type === 'shape' && q.w >= W - 2 && q.h >= H - 2) return false;
    return x >= q.x - 6 && x <= q.x + q.w + 6 && y >= q.y - 6 && y <= q.y + q.h + 6;
  }
  const hit = (x: number, y: number) => { const all = shown.filter(l => touches(l, x, y)); return all.findLast(l => l.type !== 'shape' && l.type !== 'image') ?? all.at(-1); };
  function down(e: PointerEvent, corner = false) {
    if (e.button) return; e.stopPropagation(); const [px, py] = at(e);
    const inside = b && !fixed(sel) && sel.type !== 'arc' && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h, first = corner ? sel : hit(px, py), l = first ?? (inside ? sel : undefined);
    if (!l || !list.includes(l)) useStore.setState({ sel: l?.id ?? null });
    if (!l || fixed(l)) return;
    drag.current = { list: members(shown, l), px, py, corner, tag: (corner ? 'resize' : 'drag') + e.timeStamp }; setBusy(true); box.current!.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    const d = drag.current; if (!d) return; const [x, y] = at(e), q = boxOf(d.list, sim, assets), one = d.list.length === 1 ? d.list[0] : null;
    if (d.corner) {
      const cx = q.x + q.w / 2, cy = q.y + q.h / 2, k = Math.max(.1, Math.hypot(x - cx, y - cy) / Math.max(8, Math.hypot(d.px - cx, d.py - cy)));
      return st.patchAll(Object.fromEntries(d.list.map(l => [l.id, scaled(l, k, cx, cy)])), d.tag);
    }
    let dx = x - d.px, dy = y - d.py; if (Math.hypot(dx, dy) < 1.5) return;
    const g: typeof guide = {}, near = (v: number, to: number) => Math.abs(v - to) < SNAP, others = shown.filter(l => !d.list.some(m => m.id === l.id) && !fixed(l) && !['hands', 'shape', 'pointer', 'dial', 'numerals'].includes(l.type)).map(l => ({ l, b: bounds(l, sim, assets) }));
    if (!e.altKey) {
      const mx = q.x + q.w / 2 + dx, my = q.y + q.h / 2 + dy, tx = [W / 2, ...others.map(o => o.b.x + o.b.w / 2)].find(v => near(mx, v)), ty = [H / 2, ...others.map(o => o.b.y + o.b.h / 2)].find(v => near(my, v));
      if (tx !== undefined) { dx += tx - mx; g.x = tx; }
      const line = one?.type === 'text' && !one.vertical ? others.find(o => o.l.type === 'text' && !o.l.vertical && !o.l.rotate && near(one.y + dy, o.l.y)) : undefined;
      if (line) { dy = line.l.y - one!.y; g.y = line.l.y; } else if (ty !== undefined) { dy += ty - my; g.y = ty; }
    }
    setGuide(g); st.patchAll(Object.fromEntries(d.list.map(l => [l.id, moved(l, dx, dy)])), d.tag);
  }
  const up = () => { drag.current = null; setGuide({}); setBusy(false); };
  // The toolbar sits above the selection, or below it near the top edge.
  const bar = b && { left: Math.min(W * scale - 92, Math.max(92, (b.x + b.w / 2) * scale)), top: b.y * scale > 54 ? b.y * scale - 50 : Math.min(H * scale - 44, (b.y + b.h) * scale + 14) };
  return <div className="stage" ref={box} onPointerDown={e => down(e)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
    <div className="bezel" style={{ width: W * scale, height: H * scale, borderRadius: 68 * scale }}>
      <canvas ref={canvas} style={{ width: '100%', height: '100%', borderRadius: 68 * scale }} aria-label="表盘预览" role="img" />
      {guide.x !== undefined && <i className="guide v" style={{ left: guide.x * scale }} />}
      {guide.y !== undefined && <i className="guide h" style={{ top: guide.y * scale }} />}
      {sel && b && <div className="box" style={{ left: b.x * scale - 5, top: b.y * scale - 5, width: b.w * scale + 10, height: b.h * scale + 10 }}>{!fixed(sel) && ['nw', 'ne', 'sw', 'se'].map(k => <i key={k} className={k} onPointerDown={e => down(e, true)} />)}</div>}
      {sel && bar && !busy && <div className="tools" role="toolbar" aria-label={title} style={bar} onPointerDown={e => e.stopPropagation()}><button onClick={onStyle}>{st.low || sel.type === 'shape' || sel.type === 'image' ? '调整' : '换样式'}</button>{!st.low && <button onClick={() => st.duplicate(sel.id)}>复制</button>}<button onClick={() => st.low ? st.patchAll(Object.fromEntries(list.map(l => [l.id, { low: { ...face.layers.find(x => x.id === l.id)!.low, mode: 'hide' as const } }]))) : st.removeLayer(sel.id)}>{st.low ? '不显示' : '删除'}</button></div>}
    </div>
  </div>;
}
