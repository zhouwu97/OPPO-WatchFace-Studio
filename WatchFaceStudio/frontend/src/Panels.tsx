import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { api } from './api';
import { cover, fileUrl, loadAssets } from './assets';
import type { Note } from './checks';
import { boxOf, fixed, members, moved, placeAt, restyle, sameStyle, scaled } from './layout';
import { lowKind, resolveLow, type LowKind } from './low';
import { EFFECTS, GROUPS, LEVELS, PALETTES, picture, repaint, SOURCES, STYLES, TAPS, type Part, type Style } from './parts';
import { color, H, placeLayer, W } from './render';
import { SAMPLES, useStore } from './store';
import type { Effect, Face, Layer, Sim } from './types';
import { Dialog, FaceCanvas, Icon, Num, Pick, pickFile, Row, Segmented, Slider } from './ui';

const IMAGES = 'image/png,image/jpeg,image/webp', VIDEOS = 'video/*,image/gif';
const TYPICAL: Sim = { hour: 20, minute: 8, second: 36, month: 12, day: 25, week: 5, ...SAMPLES.normal };

/** Small picture of some layers, shrunk to fit. */
function Mini({ layers, sim, w, h, grow = 1 }: { layers: Layer[]; sim: Sim; w: number; h: number; grow?: number }) {
  const ref = useRef<HTMLCanvasElement>(null), assets = useStore(s => s.assets), face = useStore(s => s.face!);
  useEffect(() => {
    const c = ref.current!.getContext('2d')!; c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, w, h); if (!assets || !layers.length) return;
    // Marks and hands need heavier strokes to stay readable at this size.
    const list = layers.map(l => l.type === 'dial' || l.type === 'tickRing' ? { ...l, count: Math.min(l.count ?? 60, l.dot ? 12 : 36), majorEvery: (l.majorEvery ?? 5) && 3, thickness: 7, majorThickness: 10, length: 26, majorLength: 44, dot: l.dot && 13 } : { ...l, tap: undefined, ...(w < 50 && (l.type === 'arc' || l.type === 'pointer') ? { thickness: Math.max(26, l.thickness ?? 0) } : {}) });
    let b = boxOf(list, sim, assets); if (list[0].type === 'hands') { const l = list[0]; b = { x: l.x - l.size * .75, y: l.y - l.size * .62, w: l.size * 1.5, h: l.size * .85 }; }
    // Seven-segment digits keep the empty strokes of a leading 1.
    if (list.length === 1 && list[0].font === 'dseg' && list[0].bind === 'time.now' && sim.hour > 9 && sim.hour < 20) b = { ...b, x: b.x + list[0].size * .55, w: b.w - list[0].size * .55 };
    const k = Math.min((w - 14) / Math.max(1, b.w), (h - 14) / Math.max(1, b.h), grow);
    c.translate(w / 2, h / 2); c.scale(k, k); c.translate(-b.x - b.w / 2, -b.y - b.h / 2); for (const l of list) placeLayer(c, face, l, sim, assets);
  }, [layers, face.theme, face.fonts, sim, assets, w, h, grow]);
  return <canvas ref={ref} width={w * 2} height={h * 2} style={{ width: w, height: h }} aria-hidden />;
}
const CLOCK: Sim = { ...TYPICAL, hour: 10, minute: 8 };

export function AddPanel({ onVideo }: { sim: Sim; onVideo(f: File): void }) {
  const st = useStore(), face = st.face!, [err, fail] = useState(''), [ghost, setGhost] = useState<{ x: number; y: number; layers: Layer[] } | null>(null), start = useRef<{ x: number; y: number; part: Part; on: boolean } | null>(null), skip = useRef(false);
  const samples = useMemo(() => new Map(GROUPS.flatMap(g => g[1]).map(p => [p, p.make?.() ?? []])), []);
  async function add(p: Part) {
    if (skip.current) { skip.current = false; return; }
    fail(''); if (p.make) return st.add(p.make());
    if (p.pick === 'video') { const f = await pickFile(VIDEOS); if (f) onVideo(f); return; }
    const f = await pickFile(IMAGES); if (f) try { await addPicture(face.id, f); } catch (e) { fail((e as Error).message); }
  }
  function move(e: PointerEvent) {
    const s = start.current; if (!s?.part.make) return; if (!s.on && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 6) return;
    s.on = true; setGhost({ x: e.clientX, y: e.clientY, layers: samples.get(s.part)! });
  }
  function drop(e: PointerEvent) {
    const s = start.current; start.current = null; setGhost(null); if (!s?.on) return;
    skip.current = true; setTimeout(() => { skip.current = false; });  // The click that follows a drag must not add a second one.
    const r = document.querySelector('.bezel')?.getBoundingClientRect(); if (!r || !st.assets || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    st.add(placeAt(s.part.make!(), (e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H, TYPICAL, st.assets));
  }
  return <div className="scroll">
    <p className="hint">拖到表盘上，或者点一下添加</p>
    {GROUPS.map(([title, parts]) => <section key={title}><h3>{title}</h3><div className="tiles">{parts.map(p => <button key={p.name} aria-label={p.name} title={p.name} onClick={() => add(p)}
      onPointerDown={e => { if (e.button === 0 && e.pointerType !== 'touch') { start.current = { x: e.clientX, y: e.clientY, part: p, on: false }; if (p.make) e.currentTarget.setPointerCapture(e.pointerId); } }} onPointerMove={move} onPointerUp={drop} onPointerCancel={() => { start.current = null; setGhost(null); }}>
      {p.make ? <Mini layers={samples.get(p)!} sim={CLOCK} w={78} h={64} /> : <svg viewBox="0 0 78 64" width="78" height="64" aria-hidden>{p.pick === 'image' ? <g fill="none" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round"><path d="M17 47l12-17 9 11 7-7 15 13z" /><circle cx="49" cy="21" r="4" fill="#fff" stroke="none" /></g> : <><rect x="19" y="18" width="40" height="28" rx="6" fill="none" stroke="#fff" strokeWidth="2.2" /><path d="M34 25l11 7-11 7z" fill="#ff7a1f" /></>}</svg>}</button>)}</div></section>)}
    {err && <p className="error" role="alert">{err}</p>}
    <p className="hint">照片、视频和 GIF 直接拖进来也行</p>
    {ghost && <div className="ghost" style={{ left: ghost.x, top: ghost.y }}><Mini layers={ghost.layers} sim={CLOCK} w={150} h={110} /></div>}
  </div>;
}
async function addPicture(id: string, f: File) { const a = await api.asset(id, f, f.name); useStore.getState().add([picture(a.file, a.w, a.h)]); }
async function setPhoto(id: string, f: File) {
  const a = await api.asset(id, await cover(f), 'background.png'); useStore.getState().edit(x => ({ ...x, background: { ...x.background, type: 'image', file: a.file, poster: undefined } })); useStore.setState({ sel: null });
}
export function DropDialog({ file, onClose }: { file: File; onClose(): void }) {
  const id = useStore(s => s.face!.id), [url] = useState(() => URL.createObjectURL(file)), [err, fail] = useState(''), [busy, work] = useState(false);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  const go = async (job: (id: string, f: File) => Promise<void>) => { work(true); fail(''); try { await job(id, file); onClose(); } catch (e) { fail((e as Error).message); work(false); } };
  return <Dialog title="这张图片怎么用？" onClose={busy ? undefined : onClose}><img className="clip" src={url} alt="" />{err && <p className="error" role="alert">{err}</p>}
    <div className="actions"><button disabled={busy} onClick={onClose}>取消</button><button disabled={busy} onClick={() => go(addPicture)}>贴到表盘上</button><button className="primary" disabled={busy} onClick={() => go(setPhoto)}>用作背景</button></div></Dialog>;
}

export function ClipDialog({ file, onClose }: { file: File; onClose(): void }) {
  const st = useStore(), [url] = useState(() => URL.createObjectURL(file)), v = useRef<HTMLVideoElement>(null), [len, setLen] = useState(0), [start, setStart] = useState(0), [sec, setSec] = useState(5), [busy, work] = useState(false), [err, fail] = useState('');
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  const last = Math.max(0, len - 1), use = Math.min(sec, len ? Math.max(1, len - start) : sec);
  async function ok() {
    work(true); fail('');
    try { const r = await api.video(st.face!.id, file, start, use); st.edit(f => ({ ...f, background: { ...f.background, type: 'video', file: r.file, poster: r.poster, dim: f.background.dim || .35, loop: false } })); useStore.setState({ sel: null }); onClose(); }
    catch (e) { fail((e as Error).message); work(false); }
  }
  return <Dialog title="视频背景" onClose={busy ? undefined : onClose}>
    {file.type !== 'image/gif' && <video ref={v} src={url} muted playsInline autoPlay className="clip" onLoadedMetadata={e => { if (Number.isFinite(e.currentTarget.duration)) setLen(e.currentTarget.duration); }} onTimeUpdate={e => { const x = e.currentTarget; if (x.currentTime > start + use || x.currentTime < start - .3) x.currentTime = start; }} />}
    {len > 1 && <Slider label="从哪里开始" show={`${start.toFixed(1)} 秒`} min={0} max={last} step={.1} value={start} onChange={n => { setStart(n); if (v.current) { v.current.currentTime = n; v.current.play(); } }} />}
    <Slider label="截取多长" show={`${use.toFixed(1)} 秒`} min={1} max={10} step={.5} value={sec} onChange={setSec} />
    <p className="hint">会自动铺满手表屏幕、去掉声音。建议 3 到 6 秒。</p>{err && <p className="error" role="alert">{err}</p>}
    <div className="actions"><button disabled={busy} onClick={onClose}>取消</button><button className="primary" disabled={busy} onClick={ok}>{busy ? '正在转换…' : '用作背景'}</button></div>
  </Dialog>;
}

export function ColorPanel({ sim }: { sim: Sim }) {
  const st = useStore(), face = st.face!, own = face.theme0 ?? face.theme;
  const list: [string, Record<string, string> | null][] = [['原来的', null], ...PALETTES], same = (p: Record<string, string> | null) => Object.entries(p ?? own).every(([k, v]) => face.theme[k] === v);
  const keys: [string, string][] = [['bg', '底色'], ['text', '文字'], ['accent', '主色'], ['accent2', '辅色一'], ['accent3', '辅色二'], ['muted', '次要文字'], ['line', '线条']];
  return <div className="scroll"><p className="hint">点一套，整个表盘一起换</p>
    <div className="palettes">{list.map(([name, p]) => <button key={name} aria-pressed={same(p)} onClick={() => st.edit(f => repaint(f, p))}><FaceCanvas face={repaint(face, p)} assets={st.assets} sim={sim} /><span>{name}</span></button>)}</div>
    <h3>自己调</h3>{keys.filter(([k]) => face.theme[k]).map(([k, n]) => <label key={k} className="line swatch"><span>{n}</span><i style={{ background: face.theme[k] }} /><input type="color" aria-label={n} value={face.theme[k]} onChange={e => { const v = e.target.value; st.edit(f => ({ ...f, theme0: f.theme0 ?? f.theme, theme: { ...f.theme, [k]: v } }), 'theme' + k); }} /></label>)}
  </div>;
}

function Colors({ value, onChange, label = '颜色' }: { value: string; onChange(v: string): void; label?: string }) {
  const face = useStore(s => s.face!), keys: [string, string][] = [['$text', '文字色'], ['$accent', '主色'], ['$accent2', '辅色一'], ['$accent3', '辅色二'], ['$muted', '次要色']];
  const free = !keys.some(k => k[0] === value);
  return <Row label={label}><div className="colors" role="group" aria-label={label}>{keys.map(([k, n]) => <button key={k} aria-label={n} title={`${n}，跟着配色一起变`} aria-pressed={value === k} style={{ background: color(face, k) }} onClick={() => onChange(k)} />)}
    <label title="自选颜色" data-on={free || undefined} style={free ? { background: color(face, value) } : {}}><Icon n="plus" /><input type="color" aria-label={`自选${label}`} value={hex(color(face, value))} onChange={e => onChange(e.target.value)} /></label></div></Row>;
}
const hex = (v: string) => /^#[0-9a-f]{6}$/i.test(v) ? v : '#000000';
const KIND: Record<LowKind, [string, string]> = { static: ['作为静态画面显示', 'ok'], digits: ['转成图片数字', 'wait'], hands: ['转成指针图片', 'wait'], unsupported: ['暂不能显示', 'no'], hidden: ['不显示', 'no'] };

export function LayerPanel({ sim }: { sim: Sim }) {
  const st = useStore(), face = st.face!, list = [...face.layers].reverse();
  const shift = (id: string, by: number) => st.edit(f => { const i = f.layers.findIndex(l => l.id === id), j = i + by; if (j < 0 || j >= f.layers.length) return f; const a = [...f.layers];[a[i], a[j]] = [a[j], a[i]]; return { ...f, layers: a }; });
  const toggle = (l: Layer) => st.low ? st.edit(f => ({ ...f, layers: f.layers.map(x => x.id === l.id ? { ...x, low: { ...x.low, mode: x.low.mode === 'hide' ? 'same' : 'hide' } } : x) })) : st.patch(l.id, { hidden: !l.hidden });
  return <div className="scroll"><ul className="layers">{list.map((l, i) => { const kind = lowKind(l), only = l.low.mode === 'only', off = st.low ? kind === 'hidden' : !!l.hidden || only; return <li key={l.id} aria-current={st.sel === l.id || undefined} data-off={off || undefined}>
    <button className="pick" onClick={() => useStore.setState({ sel: l.id, ...(only ? { low: true } : {}) })}><Mini layers={[l]} sim={sim} w={44} h={38} /><span><b>{l.name}</b>{st.low ? <small data-kind={KIND[kind][1]}>{KIND[kind][0]}</small> : only && <small>只在轻智能显示</small>}</span></button>
    <button className="plain" aria-label={`${l.name}上移`} disabled={i === 0} onClick={() => shift(l.id, 1)}><Icon n="up" /></button><button className="plain" aria-label={`${l.name}下移`} disabled={i === list.length - 1} onClick={() => shift(l.id, -1)}><Icon n="down" /></button>
    {only && !st.low ? <span className="gap" /> : <button className="plain" aria-label={off ? `显示${l.name}` : `隐藏${l.name}`} onClick={() => toggle(l)}><Icon n={off ? 'off' : 'eye'} /></button>}</li>; })}
    <li aria-current={!st.sel || undefined}><button className="pick" onClick={() => useStore.setState({ sel: null })}><i style={{ background: color(face, face.background.color) }} /><span><b>背景</b></span></button></li></ul>
    {st.low && <p className="note">轻智能由省电芯片显示。背景图在手表上试过；时间数字和指针按官方格式生成，还没有在手表上验证。</p>}</div>;
}

function Styles({ layer, sim, extra }: { layer: Layer; sim: Sim; extra?: ReactNode }) {
  const st = useStore(), a = st.assets, [all, setAll] = useState(false), pool = STYLES[layer.type]!, clock = layer.bind === 'time.now' && /[Hh].*m/.test(layer.format ?? '');
  const list = pool.filter(s => layer.type !== 'text' || !s.set.cn || layer.bind === 'time.now' && (clock || !s.set.vertical) && !/[^\u4e00-\u9fa5A-Za-z :.\-/]/.test(layer.format ?? ''));
  const tiles = useMemo(() => a ? list.map(s => [s, { ...layer, caption: undefined, rotate: undefined, x: 186, ...restyle(layer, s, sim, a) } as Layer] as const) : [], [layer, a, sim, list.length]);
  const apply = (s: Style) => a && st.patch(layer.id, restyle(layer, s, TYPICAL, a), 'style');
  return <div className="styles"><Row label="样式" extra={list.length > 6 && <button className="link" onClick={() => setAll(!all)}>{all ? '收起' : `全部 ${list.length} 款`}</button>}>
    <div className="gallery">{(all ? tiles : tiles.slice(0, 6)).map(([s, l]) => <button key={s.name} aria-label={s.name} title={s.name} aria-pressed={sameStyle(layer, s)} onClick={() => apply(s)}><Mini layers={[l]} sim={sim} w={126} h={68} /></button>)}</div></Row>{extra}</div>;
}
type Knob = [key: keyof Layer, label: string, min: number, max: number, step?: number];
const KNOBS: Partial<Record<Layer['type'], (l: Layer) => Knob[]>> = {
  text: l => l.vertical ? [['h', '最大高度', 60, 400]] : [],
  dial: l => [['count', '刻度数量', 4, 120], ...(l.screen ? [['inset', '离屏幕边', 0, 120] as Knob] : []), ...(l.dot ? [['dot', '圆点大小', 1, 20] as Knob] : [['length', '刻度长短', 2, 60], ['majorLength', '长刻度长短', 2, 80], ['thickness', '刻度粗细', 1, 14, .5], ['majorThickness', '长刻度粗细', 1, 16, .5]] as Knob[])],
  tickRing: () => [['length', '刻度长短', 4, 40], ['majorLength', '长刻度长短', 4, 60], ['thickness', '刻度粗细', 1, 12]],
  numerals: l => l.screen ? [['inset', '离屏幕边', 10, 140]] : [['textSize', '字号', 12, 80]],
  arc: () => [['thickness', '粗细', 2, 40], ['from', '从哪个角度', -180, 180], ['to', '到哪个角度', -180, 360]],
  pointer: l => l.dot ? [['dot', '圆的大小', 6, 60], ['textSize', '数字大小', 10, 70]] : [['thickness', '粗细', 1, 24], ['inner', '里面留多少', 0, 200]],
  bar: () => [['h', '高', 4, 120], ['count', '分几格', 1, 20], ['radius', '圆角', 0, 40]],
  shape: l => [['w', '宽', 4, 372], ['h', '高', 4, 430], ...(l.shape === 'rect' ? [['radius', '圆角', 0, 120] as Knob] : []), ['stroke', '只画边线', 0, 20, .5]],
};

export function PropsPanel({ layer: raw, sim }: { layer: Layer; sim: Sim }) {
  const st = useStore(), face = st.face!, l = st.low ? resolveLow(raw) : raw, set = (p: Partial<Layer>, tag?: string) => st.patch(raw.id, p, tag), kind = lowKind(raw), [err, fail] = useState('');
  const group = members(face.layers, raw), full = !st.low, clock = l.type === 'text' && l.bind === 'time.now', seen = group.map(x => st.low ? resolveLow(x) : x);
  async function ownFont() {
    const f = await pickFile('.ttf,.otf'); if (!f) return; fail('');
    try { const a = await api.asset(face.id, f, f.name), k = 'own' + a.file.replace(/\W/g, ''); await loadAssets({ ...face, fonts: { [k]: a.file } }, `/files/${face.id}`); st.edit(x => ({ ...x, fonts: { ...x.fonts, [k]: a.file }, layers: x.layers.map(y => y.id === raw.id ? { ...y, font: k, cn: undefined, vertical: undefined, gradient: undefined, ...(y.cn && clock && /m/.test(y.format ?? '') ? { format: 'HH:mm' } : {}) } : y) })); } catch (e) { fail((e as Error).message); }
  }
  function align(cx: number | null, cy: number | null) {
    if (!st.assets) return; const b = boxOf(seen, TYPICAL, st.assets), m = 26;
    const dx = cx === null ? 0 : [m, W / 2 - b.w / 2, W - m - b.w][cx] - b.x, dy = cy === null ? 0 : [m, H / 2 - b.h / 2, H - m - b.h][cy] - b.y; st.patchAll(Object.fromEntries(seen.map(x => [x.id, moved(x, dx, dy)])));
  }
  function resize(n: number) {
    if (!st.assets) return; if (l.type === 'text') return set({ size: n }, 'size'); if (l.type === 'numerals' && l.screen) return set({ textSize: n }, 'size');
    const b = boxOf([l], TYPICAL, st.assets), now = l.size || l.w || 1; set(scaled(l, n / now, b.x + b.w / 2, b.y + b.h / 2), 'size');
  }
  const numbersOnEdge = l.type === 'numerals' && l.screen, size = numbersOnEdge ? l.textSize ?? 28 : l.size || l.w || 0, sizable = numbersOnEdge ? full : !fixed(l);
  const pick = (c: string) => set({ color: c, gradient: undefined }), graded = !!l.gradient, bound = ['arc', 'bar', 'pointer', 'dial', 'tickRing'].includes(l.type), knobs = KNOBS[l.type]?.(l) ?? [];
  return <div className="props"><div className="props-h"><h2>{raw.name}</h2><button className="plain" aria-label="关闭属性" title="关闭" onClick={() => useStore.setState({ sel: null })}><Icon n="close" /></button></div>
    {st.low && <Row label="在轻智能里"><Segmented label="在轻智能里" value={raw.low.mode} options={raw.low.mode === 'only' ? [['only', '只在这里显示']] : [['same', '跟着变'], ['override', '单独调'], ['hide', '不显示']]} onChange={mode => set({ low: { ...raw.low, mode } })} />{kind === 'unsupported' && <p className="warnbox">{clock ? '轻智能目前只支持 24 小时制的“时:分”。' : '轻智能还不能显示这项内容。'}</p>}</Row>}
    {full && !l.bind && l.type === 'text' && <Row label="文字内容"><input aria-label="文字内容" maxLength={24} value={l.text ?? ''} onChange={e => set({ text: e.target.value })} /></Row>}
    {full && STYLES[l.type] && <Styles layer={l} sim={{ ...sim, hour: 10, minute: 8 }} extra={l.type === 'text' && <button className="link" onClick={ownFont}>用自己的字体</button>} />}
    {err && <p className="error" role="alert">{err}</p>}
    {l.type !== 'image' && l.color !== 'none' && <Colors value={graded && !(l.type === 'arc' && l.bind) ? '' : l.color} onChange={l.type === 'arc' && l.bind ? c => set({ color: c }) : pick} label={bound && l.type !== 'pointer' && l.bind ? '底色' : '颜色'} />}
    {full && bound && l.bind && l.type !== 'pointer' && <Colors label="走过的颜色" value={graded ? '' : l.activeColor ?? '$accent'} onChange={c => set({ activeColor: c, gradient: undefined })} />}
    {sizable && size > 0 && <Slider label="大小" min={l.type === 'text' ? 12 : 10} max={l.type === 'text' ? 260 : numbersOnEdge ? 80 : l.w ? 372 : 215} value={size} onChange={resize} />}
    {full && knobs.slice(0, 2).map(([k, n, a, b, s]) => <Slider key={k} label={n} min={a} max={b} step={s} value={(l[k] as number) ?? (k === 'majorThickness' ? l.thickness ?? 4 : 0)} onChange={v => set({ [k]: v })} />)}
    {!fixed(l) && <Row label="对齐"><div className="align">{(['左', '左右居中', '右'] as const).map((t, i) => <button key={t} aria-label={`靠${t}`.replace('靠左右', '左右')} onClick={() => align(i, null)}>{t}</button>)}{(['上', '上下居中', '下'] as const).map((t, i) => <button key={t} aria-label={`靠${t}`.replace('靠上下', '上下')} onClick={() => align(null, i)}>{t}</button>)}</div></Row>}
    {full && <div className="lines">
      {clock && /[Hh]/.test(l.format ?? '') && !l.cn && <Pick label="时间制" value={/h/.test(l.format ?? '') ? 'h' : 'H'} options={[['H', '24 小时'], ['h', '12 小时']]} onChange={v => set({ format: v === 'h' ? (l.format ?? '').replace(/H+/g, 'h') : (l.format ?? '').replace(/h+/g, 'HH') })} />}
      {bound && <Pick label="跟着什么走" value={l.bind ?? ''} options={LEVELS.filter(x => l.type !== 'pointer' || x[0]).map(([v, t]) => [v, t])} onChange={v => set({ bind: v || null, max: LEVELS.find(x => x[0] === v)![2], activeColor: l.activeColor ?? '$accent' })} />}
      {l.type === 'hands' && <Pick label="秒针" value={l.showSecond === false ? '0' : '1'} options={[['1', '显示'], ['0', '不显示']]} onChange={v => set({ showSecond: v === '1' })} />}
      <Pick label="动效" value={l.effect ?? 'none'} options={EFFECTS as [Effect, string][]} onChange={effect => set({ effect })} />
      {l.effect && l.effect !== 'none' && <Pick label="播放多久" value={l.effectLoop ? '1' : '0'} options={[['0', '亮屏后 6 秒'], ['1', '一直播（费电）']]} onChange={v => set({ effectLoop: v === '1' })} />}
      {!fixed(l) && <Pick label="点一下打开" value={l.tap?.open ?? ''} options={TAPS} onChange={v => set({ tap: v ? { open: v, area: [0, 0, 72, 64] } : undefined })} />}</div>}
    {full && <details><summary>更多设置</summary><div className="more">
      <Row label="名称"><input value={raw.name} maxLength={12} onChange={e => e.target.value && set({ name: e.target.value })} aria-label="名称" /></Row>
      {l.type === 'hands' && <><Colors label="分针颜色" value={l.minuteColor ?? l.color} onChange={c => set({ minuteColor: c })} /><Colors label="秒针颜色" value={l.secondColor ?? l.color} onChange={c => set({ secondColor: c })} />{l.style === 'lume' && <Colors label="夜光颜色" value={l.insertColor ?? '$accent2'} onChange={c => set({ insertColor: c })} />}</>}
      {l.type === 'dial' && !l.dot && <Colors label="长刻度颜色" value={l.majorColor ?? l.color} onChange={c => set({ majorColor: c })} />}
      {l.hotFrom !== undefined && <Colors label="末段颜色" value={l.hotColor ?? '$accent'} onChange={c => set({ hotColor: c })} />}
      {l.type === 'pointer' && l.format && <Colors label="数字颜色" value={l.textColor ?? '$text'} onChange={c => set({ textColor: c })} />}
      {['text', 'shape', 'arc'].includes(l.type) && <Row label="渐变" extra={<button className="link" onClick={() => set({ gradient: graded ? undefined : [l.type === 'arc' && l.bind ? l.activeColor ?? '$accent' : l.color, '$accent2'] })}>{graded ? '去掉渐变' : '加上渐变'}</button>}>{graded && <><div className="colors">{l.gradient!.map((c, i) => <label key={i} style={{ background: color(face, c) }}><input type="color" aria-label={`渐变颜色 ${i + 1}`} value={hex(color(face, c))} onChange={e => set({ gradient: l.gradient!.map((x, j) => j === i ? e.target.value : x) }, 'grad' + i)} /></label>)}</div><Slider label="渐变方向" show={`${l.gradientAngle ?? 0}°`} min={0} max={360} value={l.gradientAngle ?? 0} onChange={v => set({ gradientAngle: v })} /></>}</Row>}
      {knobs.slice(2).map(([k, n, a, b, s]) => <Slider key={k} label={n} min={a} max={b} step={s} value={(l[k] as number) ?? (k === 'majorThickness' ? l.thickness ?? 4 : 0)} onChange={v => set({ [k]: v })} />)}
      <Slider label="不透明度" show={`${Math.round((l.opacity ?? 1) * 100)}%`} min={5} max={100} value={Math.round((l.opacity ?? 1) * 100)} onChange={v => set({ opacity: v / 100 })} />
      {!fixed(l) && <Slider label="旋转" show={`${l.rotate ?? 0}°`} min={-180} max={180} value={l.rotate ?? 0} onChange={v => set({ rotate: v || undefined })} />}
      {!fixed(l) && <div className="two"><Num label="X" value={l.x} onChange={x => set({ x })} /><Num label="Y" value={l.y} onChange={y => set({ y })} /></div>}
      {l.type === 'text' && !l.vertical && <Row label="文字靠哪边"><Segmented label="文字靠哪边" value={l.align ?? 'center'} options={[['left', '左'], ['center', '中'], ['right', '右']]} onChange={v => set({ align: v })} /></Row>}
      {l.type === 'text' && <><Pick label="显示什么" value={l.bind ?? ''} options={SOURCES.map(([v, t]) => [v, t])} onChange={v => { const s = SOURCES.find(x => x[0] === v)!; set({ bind: s[0] || null, format: s[2], text: l.text ?? '文字', cn: undefined, vertical: undefined }); }} />
        {l.bind && <Row label="显示格式"><input aria-label="显示格式" maxLength={30} value={l.format ?? ''} onChange={e => set({ format: e.target.value })} /><p className="hint">{clock ? 'HH 时，mm 分，ss 秒，M 月，d 日，EEE 周几' : '{value} 是数值，{value:,} 带千位逗号，{value:k} 以千为单位'}</p></Row>}
        {!l.vertical && <Row label="下方小字"><input aria-label="下方小字" maxLength={10} value={l.caption ?? ''} onChange={e => set({ caption: e.target.value || undefined })} /></Row>}</>}
      {bound && l.bind && <Num label="满格是" min={1} max={100000} value={l.max ?? 100} onChange={max => set({ max })} />}
      {group.length > 1 && <button onClick={() => st.patchAll(Object.fromEntries(group.map(x => [x.id, { group: undefined }])))}>拆开这一组</button>}
    </div></details>}
  </div>;
}

export function BackgroundPanel({ onVideo }: { onVideo(f: File): void }) {
  const st = useStore(), face = st.face!, bg = face.background, [err, fail] = useState(''), base = `/files/${face.id}`;
  const set = (p: Partial<Face['background']>, tag = '') => st.edit(f => ({ ...f, background: { ...f.background, ...p } }), tag);
  async function image() { const f = await pickFile(IMAGES); if (!f) return; fail(''); try { await setPhoto(face.id, f); } catch (e) { fail((e as Error).message); } }
  async function video() { const f = await pickFile(VIDEOS); if (f) onVideo(f); }
  async function frame(where: number) {
    fail('');
    try {
      const v = document.createElement('video'); v.muted = true; v.src = fileUrl(base, bg.file!);
      await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('视频打不开')); });
      await new Promise(ok => { v.onseeked = ok; v.currentTime = Math.max(.001, (v.duration - .06) * where); });
      const k = document.createElement('canvas'); k.width = W; k.height = H; k.getContext('2d')!.drawImage(v, 0, 0, W, H);
      const b = await new Promise<Blob>((ok, no) => k.toBlob(x => x ? ok(x) : no(new Error('没能取出画面')))); set({ poster: (await api.asset(face.id, b, 'poster.png')).file });
    } catch (e) { fail((e as Error).message); }
  }
  return <div className="props"><div className="props-h"><h2>背景</h2></div>
    <Segmented label="背景类型" value={bg.type} options={[['color', '纯色'], ['image', '图片'], ['video', '视频']]} onChange={t => t === 'color' ? set({ type: 'color', file: undefined, poster: undefined }) : t === 'image' ? image() : video()} />
    {bg.type === 'color' && <Row label="底色"><div className="colors"><button aria-label="跟着配色" title="跟着配色一起变" aria-pressed={bg.color === '$bg'} style={{ background: color(face, '$bg') }} onClick={() => set({ color: '$bg' })} /><button aria-label="黑色" title="黑色" aria-pressed={bg.color === '#000000'} style={{ background: '#000' }} onClick={() => set({ color: '#000000' })} /><label title="自选颜色" data-on={!['$bg', '#000000'].includes(bg.color) || undefined}><Icon n="plus" /><input type="color" aria-label="自选底色" value={hex(color(face, bg.color))} onChange={e => set({ color: e.target.value }, 'bg')} /></label></div><p className="hint">纯黑最省电</p></Row>}
    {bg.type !== 'color' && <><button onClick={bg.type === 'image' ? image : video}>{bg.type === 'image' ? '换一张图片' : '换一段视频'}</button><Slider label="压暗画面，让字更清楚" show={`${Math.round(bg.dim * 100)}%`} min={0} max={80} value={Math.round(bg.dim * 100)} onChange={n => set({ dim: n / 100 }, 'dim')} /></>}
    {bg.type === 'video' && <><Row label="亮屏时"><Segmented label="播放方式" value={bg.loop ? 'loop' : 'once'} options={[['once', '播一遍停住'], ['loop', '一直循环']]} onChange={v => set({ loop: v === 'loop' })} /><p className="hint">播一遍停在最后一帧，比循环省电</p></Row><Row label="轻智能用哪一帧"><div className="frames">{([[0, '第一帧'], [.5, '中间'], [1, '最后一帧']] as const).map(([w, t]) => <button key={t} onClick={() => frame(w)}>{t}</button>)}</div>{bg.poster && <img className="poster" src={fileUrl(base, bg.poster)} alt="轻智能使用的画面" />}</Row></>}
    <p className="hint">点表盘上的任意内容就能改它</p>
    {err && <p className="error" role="alert">{err}</p>}
  </div>;
}
export function Checks({ notes, low }: { notes: Note[]; low: boolean }) {
  return <section className="checks" aria-label="安装前检查"><ul>{notes.map(n => <li key={n.text} data-level={n.level}><span>{n.text}</span>{(n.layer || n.low && !low) && <button className="link" onClick={() => useStore.setState({ low: !!n.low, ...(n.layer ? { sel: n.layer } : {}) })}>{n.layer ? '看看是哪个' : '去轻智能页看看效果'}</button>}</li>)}</ul></section>;
}
