import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useAssets } from './assets';
import { drawFace, H, W, type Assets } from './render';
import type { Face, Sim } from './types';

const PATHS: Record<string, ReactNode> = {
  back: <path d="M15 5l-7 7 7 7" />, undo: <path d="M4 9h11a5 5 0 0 1 0 10h-5M4 9l4-4M4 9l4 4" />, redo: <path d="M20 9H9a5 5 0 0 0 0 10h5M20 9l-4-4M20 9l-4 4" />,
  close: <path d="M6 6l12 12M18 6L6 18" />, up: <path d="M12 19V5M6 11l6-6 6 6" />, down: <path d="M12 5v14M6 13l6 6 6-6" />, trash: <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />,
  eye: <><path d="M3 12q9-11 18 0q-9 11-18 0z" /><circle cx="12" cy="12" r="2.5" /></>, off: <path d="M3 12q9-11 18 0q-9 11-18 0zM5 20L19 4" />, plus: <path d="M12 5v14M5 12h14" />,
};
export const Icon = ({ n }: { n: string }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{PATHS[n]}</svg>;
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange(v: T): void; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{options.map(([v, t]) => <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}</div>;
}
export const Row = ({ label, extra, children }: { label: string; extra?: ReactNode; children: ReactNode }) => <div className="row"><div className="row-h"><span>{label}</span>{extra}</div>{children}</div>;
export function Num({ label, value, onChange, min = -999, max = 999 }: { label: string; value: number; onChange(n: number): void; min?: number; max?: number }) {
  const [t, set] = useState(String(value)); useEffect(() => set(String(value)), [value]);
  const commit = () => { const n = Number(t); if (t.trim() && Number.isFinite(n)) onChange(Math.round(Math.min(max, Math.max(min, n)))); else set(String(value)); };
  return <label className="field"><span>{label}</span><input inputMode="numeric" value={t} onChange={e => set(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') commit(); }} /></label>;
}
export function Slider({ label, value, min, max, step = 1, onChange, show = true }: { label: string; value: number; min: number; max: number; step?: number; onChange(n: number): void; show?: boolean | string }) {
  const v = Math.min(max, Math.max(min, value)), input = <input aria-label={label} type="range" min={min} max={max} step={step} value={v} style={{ '--p': `${(v - min) / (max - min) * 100}%` } as CSSProperties} onChange={e => onChange(+e.target.value)} />;
  return show ? <Row label={label} extra={<output>{typeof show === 'string' ? show : Math.round(value * 10) / 10}</output>}>{input}</Row> : input;
}
/** One line: a name, and a menu on the right. */
export const Pick = <T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange(v: T): void }) =>
  <label className="line"><span>{label}</span><select aria-label={label} value={value} onChange={e => onChange(e.target.value as T)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>;
export function Dialog({ title, onClose, children }: { title: string; onClose?(): void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} onCancel={e => { e.preventDefault(); onClose?.(); }}><h2>{title}</h2>{children}</dialog>;
}
export function Thumb({ face, base, sim }: { face: Face; base: string; sim: Sim }) {
  return <FaceCanvas face={face} assets={useAssets(face, base)} sim={sim} />;
}
export function FaceCanvas({ face, assets, sim }: { face: Face; assets: Assets | null; sim: Sim }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = ref.current?.getContext('2d'); if (!c || !assets) return; c.setTransform(1, 0, 0, 1, 0, 0); drawFace(c, face, sim, assets); }, [assets, face, sim]);
  return <canvas ref={ref} width={W} height={H} className="thumb" />;
}
export function pickFile(accept: string): Promise<File | null> {
  return new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => ok(i.files?.[0] ?? null); i.oncancel = () => ok(null); i.click(); });
}
