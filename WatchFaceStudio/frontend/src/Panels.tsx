import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import { fileUrl, loadAssets } from './assets';
import type { Note } from './checks';
import { lowKind, resolveLow, type LowKind } from './low';
import { EFFECTS, FONTS, PARTS, picture, SOURCES, TAPS, THEMES } from './parts';
import { bounds, color, drawLayer, H, W } from './render';
import { useStore, withTap } from './store';
import type { Effect, Face, Layer, Sim } from './types';
import { Dialog, Icon, Num, pickFile, Row, Segmented } from './ui';

const IMAGES = 'image/png,image/jpeg,image/webp', VIDEOS = 'video/*,image/gif';

function Mini({ layer, face, sim, w = 108, h = 68 }: { layer: Layer; face: Face; sim: Sim; w?: number; h?: number }) {
  const ref = useRef<HTMLCanvasElement>(null), assets = useStore(s => s.assets);
  useEffect(() => {
    const c = ref.current!.getContext('2d')!; c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, w, h); if (!assets) return;
    const l = { ...layer, caption: undefined }, b = bounds(l, sim, assets), k = Math.min((w - 12) / Math.max(1, b.w), (h - 12) / Math.max(1, b.h), 1);
    c.translate(w / 2, h / 2); c.scale(k, k); c.translate(-b.x - b.w / 2, -b.y - b.h / 2); drawLayer(c, face, l, sim, assets);
  }, [layer, face, sim, assets, w, h]);
  return <canvas ref={ref} width={w * 2} height={h * 2} style={{ width: w, height: h }} aria-hidden />;
}
// Bolder strokes so the small tiles stay readable.
const SAMPLE_PARTS = PARTS.map(p => { const l = p.make?.(); return l?.type === 'tickRing' ? { ...l, count: 28, majorEvery: 7, thickness: 11, length: 38, majorLength: 60 } : l; });

export function AddPanel({ sim }: { sim: Sim }) {
  const st = useStore(), face = st.face!, [err, fail] = useState(''), [clip, setClip] = useState<File | null>(null);
  async function add(i: number) {
    fail(''); const p = PARTS[i];
    if (p.make) return st.add(withTap(p.make(), st.assets));
    if (p.pick === 'video') { const f = await pickFile(VIDEOS); if (f) setClip(f); return; }
    const f = await pickFile(IMAGES); if (!f) return;
    try { const a = await api.asset(face.id, f, f.name); st.add(picture(a.file, a.w, a.h)); } catch (e) { fail((e as Error).message); }
  }
  return <div className="scroll">
    <p className="hint">点一下添加，再到表盘上拖动</p>
    <div className="tiles">{PARTS.map((p, i) => <button key={p.name} onClick={() => add(i)}>
      {SAMPLE_PARTS[i] ? <Mini layer={SAMPLE_PARTS[i]!} face={face} sim={sim} /> : <svg viewBox="0 0 108 68" aria-hidden>{p.pick === 'image' ? <g fill="none" stroke="#f4f4f2" strokeWidth="2" strokeLinejoin="round"><path d="M28 50l15-20 11 13 9-9 17 16z" /><circle cx="67" cy="21" r="4.5" fill="#f4f4f2" /></g> : <><rect x="27" y="15" width="54" height="38" rx="7" fill="none" stroke="#f4f4f2" strokeWidth="2" /><path d="M48 25l14 9-14 9z" fill={face.theme.accent} /></>}</svg>}<span>{p.name}</span></button>)}</div>
    {err && <p className="error" role="alert">{err}</p>}
    <h3>整体换色</h3><p className="hint">所有跟随主题的组件一起变</p>
    <div className="themes">{THEMES.map(([a, t]) => <button key={a} aria-label={`主题色 ${a}`} aria-pressed={face.theme.accent === a} onClick={() => st.edit(f => ({ ...f, theme: { ...f.theme, accent: a, text: t } }))}><i style={{ background: a }} /><i style={{ background: t }} /></button>)}
      <label title="自选主题色"><Icon n="plus" /><input type="color" value={face.theme.accent} onChange={e => { const accent = e.target.value; st.edit(f => ({ ...f, theme: { ...f.theme, accent } }), 'accent'); }} /></label></div>
    {clip && <ClipDialog file={clip} onClose={() => setClip(null)} />}
  </div>;
}

function ClipDialog({ file, onClose }: { file: File; onClose(): void }) {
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
    {len > 1 && <Row label="从哪里开始" extra={<output>{start.toFixed(1)} 秒</output>}><input type="range" aria-label="从哪里开始" min={0} max={last} step={.1} value={start} onChange={e => { const n = +e.target.value; setStart(n); if (v.current) { v.current.currentTime = n; v.current.play(); } }} /></Row>}
    <Row label="截取多长" extra={<output>{use.toFixed(1)} 秒</output>}><input type="range" aria-label="截取多长" min={1} max={10} step={.5} value={sec} onChange={e => setSec(+e.target.value)} /></Row>
    <p className="hint">会自动铺满手表屏幕、去掉声音。建议 3 到 6 秒。</p>{err && <p className="error" role="alert">{err}</p>}
    <div className="actions"><button disabled={busy} onClick={onClose}>取消</button><button className="primary" disabled={busy} onClick={ok}>{busy ? '正在转换…' : '用作背景'}</button></div>
  </Dialog>;
}

function Colors({ value, onChange, label = '颜色' }: { value: string; onChange(v: string): void; label?: string }) {
  const face = useStore(s => s.face!), keys: [string, string][] = [['$accent', '主题色'], ['$text', '文字色'], ['$muted', '次要'], ['$line', '暗线']];
  return <Row label={label} extra={<small>{value[0] === '$' ? '跟随主题' : value.toUpperCase()}</small>}><div className="colors">{keys.map(([k, n]) => <button key={k} aria-label={n} title={n} aria-pressed={value === k} style={{ background: color(face, k) }} onClick={() => onChange(k)} />)}
    <label title="自选颜色" aria-label="自选颜色" data-on={value[0] !== '$' || undefined} style={value[0] !== '$' ? { background: value } : {}}><Icon n="plus" /><input type="color" value={color(face, value)} onChange={e => onChange(e.target.value)} /></label></div></Row>;
}
const KIND: Record<LowKind, [string, string]> = { static: ['作为静态画面显示', 'ok'], digits: ['转成图片数字', 'wait'], hands: ['转成指针图片', 'wait'], unsupported: ['暂不能显示', 'no'], hidden: ['已隐藏', 'no'] };

export function LayerPanel() {
  const st = useStore(), face = st.face!, list = [...face.layers].reverse();
  const shift = (id: string, by: number) => st.edit(f => { const i = f.layers.findIndex(l => l.id === id), j = i + by; if (j < 0 || j >= f.layers.length) return f; const a = [...f.layers];[a[i], a[j]] = [a[j], a[i]]; return { ...f, layers: a }; });
  const toggle = (l: Layer) => st.low ? st.edit(f => ({ ...f, layers: f.layers.map(x => x.id === l.id ? { ...x, low: { ...x.low, mode: x.low.mode === 'hide' ? 'same' : 'hide' } } : x) })) : st.patch(l.id, { hidden: !l.hidden });
  return <div className="scroll"><ul className="layers">{list.map((l, i) => { const kind = lowKind(l), off = st.low ? kind === 'hidden' : !!l.hidden; return <li key={l.id} aria-current={st.sel === l.id || undefined} data-off={off || undefined}>
    <button className="pick" onClick={() => useStore.setState({ sel: l.id })}><b>{l.name}</b>{st.low && <small data-kind={KIND[kind][1]}>{KIND[kind][0]}</small>}</button>
    <button className="plain" aria-label={`${l.name}上移`} disabled={i === 0} onClick={() => shift(l.id, 1)}><Icon n="up" /></button><button className="plain" aria-label={`${l.name}下移`} disabled={i === list.length - 1} onClick={() => shift(l.id, -1)}><Icon n="down" /></button>
    <button className="plain" aria-label={off ? `显示${l.name}` : `隐藏${l.name}`} onClick={() => toggle(l)}><Icon n={off ? 'off' : 'eye'} /></button></li>; })}</ul>
    {st.low && <div className="note"><b>轻智能由省电芯片显示</b><p>背景图在手表上试过。时间数字和指针按官方格式生成，还没有在手表上验证。</p></div>}</div>;
}

export function PropsPanel({ layer: raw }: { layer: Layer }) {
  const st = useStore(), face = st.face!, l = st.low ? resolveLow(raw) : raw, set = (p: Partial<Layer>, tag?: string) => st.patch(raw.id, p, tag), kind = lowKind(raw), [err, fail] = useState('');
  const setFont = (k: string, file: string) => { if (face.fonts[k] !== file) st.edit(f => ({ ...f, fonts: { ...f.fonts, [k]: file } })); set({ font: k }); };
  async function ownFont() {
    const f = await pickFile('.ttf,.otf'); if (!f) return; fail('');
    try { const a = await api.asset(face.id, f, f.name); const k = 'own' + a.file.replace(/\W/g, ''); await loadAssets({ ...face, fonts: { [k]: a.file } }, `/files/${face.id}`); setFont(k, a.file); } catch (e) { fail((e as Error).message); }
  }
  function place(cx: number, cy: number) {
    if (!st.assets) return; const b = bounds(l, { hour: 20, minute: 8, second: 0, month: 12, day: 25, week: 5, battery: 82, steps: 6420, heart: 78 }, st.assets), m = 30;
    const x = [m, W / 2 - b.w / 2, W - m - b.w][cx], y = [m + 8, H / 2 - b.h / 2, H - m - b.h][cy]; set({ x: Math.round(l.x + x - b.x), y: Math.round(l.y + y - b.y) });
  }
  const maxSize = l.type === 'text' ? 260 : 210, lowTime = l.type === 'text' && l.bind === 'time.now';
  return <div className="props"><div className="props-h"><h2>{raw.name}</h2><button className="plain" aria-label="删除这个组件" title="删除" onClick={() => st.removeLayer(raw.id)}><Icon n="trash" /></button><button className="plain" aria-label="关闭属性" onClick={() => useStore.setState({ sel: null })}><Icon n="close" /></button></div>
    {st.low && <Row label="在轻智能里"><div className="radios">{([['same', '跟全智能一样'], ['override', '单独调整'], ['hide', '不显示']] as const).map(([m, t]) => <label key={m}><input type="radio" name="low" checked={raw.low.mode === m} onChange={() => set({ low: { ...raw.low, mode: m } })} />{t}</label>)}</div>{kind === 'unsupported' && <p className="warnbox">{lowTime ? '轻智能目前只支持 24 小时制的“时:分”。' : '还没弄清手表的轻智能怎么读取这项数据，所以不会显示。'}</p>}</Row>}
    {st.pro && <Row label="名称"><input value={raw.name} maxLength={12} onChange={e => e.target.value && set({ name: e.target.value })} aria-label="名称" /></Row>}
    {l.type === 'text' && !st.low && <>
      <Row label="字体" extra={<button className="link" onClick={ownFont}>导入字体</button>}><div className="fonts">{FONTS.map(([k, file, n]) => <button key={k} aria-pressed={face.fonts[l.font ?? 'label'] === file} onClick={() => setFont(k, file)}><FontSample file={file} />{n}</button>)}</div></Row>
      {err && <p className="error" role="alert">{err}</p>}
      {lowTime && /[Hh]/.test(l.format ?? '') && <Row label="时间制"><Segmented label="时间制" value={/h/.test(l.format ?? '') ? 'h' : 'H'} options={[['H', '24 小时'], ['h', '12 小时']]} onChange={v => set({ format: v === 'h' ? (l.format ?? '').replace(/H+/g, 'h') : (l.format ?? '').replace(/h+/g, 'HH') })} /></Row>}
      {!l.bind && <Row label="文字内容"><input aria-label="文字内容" maxLength={24} value={l.text ?? ''} onChange={e => set({ text: e.target.value })} /></Row>}
    </>}
    {l.type === 'icon' && !st.low && <Row label="图形"><Segmented label="图形" value={l.icon ?? 'heart'} options={[['heart', '心'], ['bolt', '闪电'], ['star', '星'], ['dot', '圆点']]} onChange={icon => set({ icon })} /></Row>}
    {l.type !== 'image' && <Colors value={l.color} onChange={c => set({ color: c })} label={l.type === 'tickRing' || l.type === 'arc' ? '底色' : '颜色'} />}
    {(l.type === 'tickRing' || l.type === 'arc') && !st.low && <Colors label="走过的颜色" value={l.activeColor ?? '$accent'} onChange={c => set({ activeColor: c })} />}
    {l.type === 'hands' && !st.low && <><Colors label="秒针颜色" value={l.secondColor ?? '$accent'} onChange={c => set({ secondColor: c })} /><label className="check"><input type="checkbox" checked={l.showSecond !== false} onChange={e => set({ showSecond: e.target.checked })} />显示秒针</label></>}
    {l.type === 'tickRing' && !st.low && <><label className="check"><input type="checkbox" checked={!!l.bind} onChange={e => set({ bind: e.target.checked ? 'time.second' : null })} />跟着秒数走</label><Row label="刻度长短" extra={<output>{l.length}</output>}><input aria-label="刻度长短" type="range" min={4} max={40} value={l.length} onChange={e => set({ length: +e.target.value, majorLength: Math.round(+e.target.value * 1.7) }, 'len')} /></Row><Row label="刻度粗细" extra={<output>{l.thickness}</output>}><input aria-label="刻度粗细" type="range" min={1} max={12} value={l.thickness} onChange={e => set({ thickness: +e.target.value })} /></Row></>}
    {l.type !== 'tickRing' && l.type !== 'image' && <Row label="大小" extra={<output>{l.size}</output>}><input aria-label="大小" type="range" min={12} max={maxSize} value={l.size} onChange={e => set({ size: +e.target.value })} /></Row>}
    {l.type === 'arc' && !st.low && <Row label="粗细" extra={<output>{l.thickness}</output>}><input aria-label="粗细" type="range" min={2} max={30} value={l.thickness} onChange={e => set({ thickness: +e.target.value })} /></Row>}
    {l.type !== 'tickRing' && (st.pro ? <><h3>位置</h3><div className="two"><Num label="X" value={l.x} onChange={x => set({ x })} /><Num label="Y" value={l.y} onChange={y => set({ y })} />{l.type === 'image' && <><Num label="宽" min={4} max={744} value={l.w ?? 0} onChange={w => set({ w })} /><Num label="高" min={4} max={860} value={l.h ?? 0} onChange={h => set({ h })} /></>}</div>{l.type === 'text' && <Row label="对齐"><Segmented label="对齐" value={l.align ?? 'center'} options={[['left', '左'], ['center', '中'], ['right', '右']]} onChange={align => set({ align })} /></Row>}</> :
      <Row label="放在哪"><div className="place"><div className="nine">{[0, 1, 2].flatMap(r => [0, 1, 2].map(c => <button key={`${r}${c}`} aria-label={['上', '中', '下'][r] + ['左', '中', '右'][c]} onClick={() => place(c, r)} />))}</div><p className="hint">点格子快速对齐，也可以用方向键微调，按住 Shift 移得更快</p></div></Row>)}
    {st.pro && !st.low && l.type === 'text' && <><h3>数据</h3><Row label="来源"><select aria-label="数据来源" value={l.bind ?? ''} onChange={e => { const s = SOURCES.find(x => x[0] === e.target.value)!; set({ bind: s[0] || null, format: s[2], text: l.text ?? '文字' }); }}>{SOURCES.map(s => <option key={s[0]} value={s[0]}>{s[1]}</option>)}</select></Row>
      {l.bind && <Row label="显示格式"><input aria-label="显示格式" maxLength={30} value={l.format ?? ''} onChange={e => set({ format: e.target.value })} /><p className="hint">{l.bind === 'time.now' ? 'HH 时，mm 分，ss 秒，M 月，d 日，EEE 周几' : '{value} 是数值，{value:,} 带千位逗号'}</p></Row>}
      <Row label="下方小字"><input aria-label="下方小字" maxLength={10} value={l.caption ?? ''} onChange={e => set({ caption: e.target.value || undefined })} /></Row></>}
    {l.type === 'arc' && !st.low && <div className="two"><label className="field"><span>数据</span><select value={l.bind ?? ''} onChange={e => set({ bind: e.target.value, max: e.target.value === 'activity.steps' ? 8000 : 100 })}><option value="activity.steps">步数</option><option value="battery.percent">电量</option></select></label><Num label="满格是" min={1} max={100000} value={l.max ?? 100} onChange={max => set({ max })} /></div>}
    {!st.low && <><Row label="动效"><select aria-label="动效" value={l.effect ?? 'none'} onChange={e => set({ effect: e.target.value as Effect })}>{EFFECTS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Row>{l.effect && l.effect !== 'none' && <label className="check"><input type="checkbox" checked={!!l.effectLoop} onChange={e => set({ effectLoop: e.target.checked })} />一直播放（默认亮屏后播 6 秒）</label>}
      {l.type !== 'tickRing' && <Row label="点一下打开"><select aria-label="点一下打开" value={l.tap?.open ?? ''} onChange={e => set({ tap: e.target.value ? { open: e.target.value, area: [0, 0, 72, 64] } : undefined })}>{TAPS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Row>}</>}
  </div>;
}
function FontSample({ file }: { file: string }) {
  const [n, set] = useState('');
  useEffect(() => { loadAssets({ fonts: { a: file }, background: {}, layers: [] } as unknown as Face, '').then(a => set(a.font('a'))); }, [file]);
  return <span style={{ fontFamily: n }}>15:08</span>;
}

export function BackgroundPanel() {
  const st = useStore(), face = st.face!, bg = face.background, [clip, setClip] = useState<File | null>(null), [err, fail] = useState(''), base = `/files/${face.id}`;
  const set = (p: Partial<Face['background']>, tag = '') => st.edit(f => ({ ...f, background: { ...f.background, ...p } }), tag);
  async function image() { const f = await pickFile(IMAGES); if (!f) return; fail(''); try { const a = await api.asset(face.id, await cover(f), 'background.png'); set({ type: 'image', file: a.file, poster: undefined }); } catch (e) { fail((e as Error).message); } }
  async function video() { const f = await pickFile(VIDEOS); if (f) setClip(f); }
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
    {bg.type === 'color' && <Row label="底色"><div className="colors"><button aria-label="黑色" aria-pressed={color(face, bg.color).toUpperCase() === '#000000'} style={{ background: '#000' }} onClick={() => set({ color: '#000000' })} /><label title="自选颜色" style={{ background: color(face, bg.color) }}><Icon n="plus" /><input type="color" aria-label="自选底色" value={color(face, bg.color)} onChange={e => set({ color: e.target.value }, 'bg')} /></label></div><p className="hint">纯黑最省电</p></Row>}
    {bg.type !== 'color' && <><button onClick={bg.type === 'image' ? image : video}>{bg.type === 'image' ? '换一张图片' : '换一段视频'}</button><Row label="压暗画面，让字更清楚" extra={<output>{Math.round(bg.dim * 100)}%</output>}><input aria-label="压暗画面" type="range" min={0} max={80} value={Math.round(bg.dim * 100)} onChange={e => set({ dim: +e.target.value / 100 }, 'dim')} /></Row></>}
    {bg.type === 'video' && <><Row label="亮屏时"><Segmented label="播放方式" value={bg.loop ? 'loop' : 'once'} options={[['once', '播一遍停住'], ['loop', '一直循环']]} onChange={v => set({ loop: v === 'loop' })} /><p className="hint">播一遍停在最后一帧，比循环省电</p></Row><Row label="轻智能用哪一帧"><div className="frames">{([[0, '第一帧'], [.5, '中间'], [1, '最后一帧']] as const).map(([w, t]) => <button key={t} onClick={() => frame(w)}>{t}</button>)}</div>{bg.poster && <img className="poster" src={fileUrl(base, bg.poster)} alt="轻智能使用的画面" />}</Row></>}
    {err && <p className="error" role="alert">{err}</p>}{clip && <ClipDialog file={clip} onClose={() => setClip(null)} />}
  </div>;
}
/** Fill the watch screen without stretching the picture. */
async function cover(f: File): Promise<Blob> {
  let im: ImageBitmap; try { im = await createImageBitmap(f); } catch { throw new Error('这张图片打不开'); }
  const k = document.createElement('canvas'); k.width = W * 2; k.height = H * 2; const s = Math.max(k.width / im.width, k.height / im.height), w = im.width * s, h = im.height * s;
  k.getContext('2d')!.drawImage(im, (k.width - w) / 2, (k.height - h) / 2, w, h);
  return new Promise((ok, no) => k.toBlob(b => b ? ok(b) : no(new Error('图片处理失败')), 'image/png'));
}
export function Checks({ notes }: { notes: Note[] }) {
  return <section className="checks"><h3>安装前检查</h3><ul>{notes.map(n => <li key={n.text} data-level={n.level}><span>{n.text}</span>{(n.layer || n.low) && <button className="link" onClick={() => useStore.setState({ low: !!n.low, ...(n.layer ? { sel: n.layer } : {}) })}>查看</button>}</li>)}</ul></section>;
}
