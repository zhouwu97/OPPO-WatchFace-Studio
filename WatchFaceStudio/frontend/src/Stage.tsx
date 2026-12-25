import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { drawPlan, lowKind, resolveLow, type LowPlan } from './low';
import { bounds, drawFace, H, W, type Assets } from './render';
import { useStore } from './store';
import type { Layer, Sim } from './types';

const SNAP = 5;
export function Stage({ assets, plan, sim, video }: { assets: Assets; plan: LowPlan | null; sim: Sim; video: RefObject<HTMLVideoElement | null> }) {
  const st = useStore(), face = st.face!, box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), [scale, setScale] = useState(1), [guide, setGuide] = useState<{ x?: number; y?: number }>({});
  const drag = useRef<{ id: string; px: number; py: number; from: Layer; corner: boolean } | null>(null);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setScale(Math.max(.4, Math.min(1.8, (e.contentRect.width - 60) / (W + 18), (e.contentRect.height - 34) / (H + 18)))));
    o.observe(box.current!); return () => o.disconnect();
  }, []);
  const moving = !st.low && (face.background.type === 'video' || face.layers.some(l => !l.hidden && l.effect && l.effect !== 'none'));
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
  const shown = face.layers.filter(l => st.low ? !['hidden', 'unsupported'].includes(lowKind(l)) : !l.hidden).map(l => st.low ? resolveLow(l) : l);
  const sel = shown.find(l => l.id === st.sel), b = sel && bounds(sel, sim, assets);
  const at = (e: PointerEvent) => { const r = canvas.current!.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  const hit = (x: number, y: number) => shown.findLast(l => {
    const q = bounds(l, sim, assets);
    if (l.type === 'tickRing') { const d = (l.inset ?? 10) + (l.majorLength ?? 20); return x < d || y < d || x > W - d || y > H - d; }
    if (l.type === 'hands') return Math.hypot(x - l.x, y - l.y) < l.size * .3;
    return x >= q.x - 6 && x <= q.x + q.w + 6 && y >= q.y - 6 && y <= q.y + q.h + 6;
  });
  function down(e: PointerEvent, corner = false) {
    if (e.button) return; e.stopPropagation(); const [px, py] = at(e), l = corner ? sel : hit(px, py);
    useStore.setState({ sel: l?.id ?? null }); if (!l || l.type === 'tickRing') return;
    drag.current = { id: l.id, px, py, from: l, corner }; box.current!.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    const d = drag.current; if (!d) return; const [x, y] = at(e), f = d.from, q = bounds(f, sim, assets);
    if (d.corner) {
      const cx = q.x + q.w / 2, cy = q.y + q.h / 2, k = Math.max(.1, Math.hypot(x - cx, y - cy) / Math.max(8, Math.hypot(d.px - cx, d.py - cy)));
      if (f.type === 'image') { const w = Math.max(12, Math.round((f.w ?? 0) * k)), h = Math.max(12, Math.round((f.h ?? 0) * k)); st.patch(f.id, { w, h, x: Math.round(cx - w / 2), y: Math.round(cy - h / 2) }, 'resize' + d.px); }
      else st.patch(f.id, { size: Math.round(Math.min(f.type === 'text' ? 260 : 210, Math.max(12, f.size * k))) }, 'resize' + d.px);
      return;
    }
    let dx = x - d.px, dy = y - d.py; if (Math.hypot(dx, dy) < 1.5) return;
    const g: typeof guide = {}, near = (v: number, to: number) => Math.abs(v - to) < SNAP, others = shown.filter(l => l.id !== f.id && !['tickRing', 'hands'].includes(l.type)).map(l => ({ l, b: bounds(l, sim, assets) }));
    if (!e.altKey) {
      const mx = q.x + q.w / 2 + dx, my = q.y + q.h / 2 + dy, tx = [W / 2, ...others.map(o => o.b.x + o.b.w / 2)].find(v => near(mx, v)), ty = [H / 2, ...others.map(o => o.b.y + o.b.h / 2)].find(v => near(my, v));
      if (tx !== undefined) { dx += tx - mx; g.x = tx; }
      const line = f.type === 'text' ? others.find(o => o.l.type === 'text' && near(f.y + dy, o.l.y)) : undefined;
      if (line) { dy = line.l.y - f.y; g.y = line.l.y; } else if (ty !== undefined) { dy += ty - my; g.y = ty; }
    }
    setGuide(g); st.patch(f.id, { x: Math.round(f.x + dx), y: Math.round(f.y + dy) }, 'drag' + d.px + d.py);
  }
  const up = () => { drag.current = null; setGuide({}); };
  return <div className="stage" ref={box} onPointerDown={e => down(e)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
    <div className="bezel" style={{ width: W * scale, height: H * scale, borderRadius: 68 * scale, boxShadow: `0 0 0 ${9 * scale}px #2a2d32` }}>
      <canvas ref={canvas} style={{ width: '100%', height: '100%', borderRadius: 68 * scale }} aria-label="表盘预览" role="img" />
      {guide.x !== undefined && <i className="guide v" style={{ left: guide.x * scale }}>{guide.x === W / 2 && <b>左右居中</b>}</i>}
      {guide.y !== undefined && <i className="guide h" style={{ top: guide.y * scale }} />}
      {sel && b && <div className="box" style={{ left: b.x * scale, top: b.y * scale, width: b.w * scale, height: b.h * scale }}><b>{sel.name}</b>{sel.type !== 'tickRing' && ['nw', 'ne', 'sw', 'se'].map(k => <i key={k} className={k} onPointerDown={e => down(e, true)} />)}</div>}
    </div>
  </div>;
}
