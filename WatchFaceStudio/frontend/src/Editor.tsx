import { useEffect, useMemo, useRef, useState } from 'react';
import { api, type Job } from './api';
import { WatchBadge } from './App';
import { fileUrl, useAssets } from './assets';
import { check } from './checks';
import { drawPlan, planLow, resolveLow, type LowPlan } from './low';
import { members, moved } from './layout';
import { AddPanel, BackgroundPanel, Checks, ClipDialog, ColorPanel, DropDialog, LayerPanel, PropsPanel } from './Panels';
import { drawFace, H, W } from './render';
import { Stage } from './Stage';
import { simOf, useStore } from './store';
import { Dialog, Icon, Segmented, Slider } from './ui';

export function Editor() {
  const st = useStore(), face = st.face!, base = `/files/${face.id}`, assets = useAssets(face, base, true);
  const [tab, setTab] = useState<'parts' | 'layers' | 'colors'>('parts'), [sheet, setSheet] = useState<'parts' | 'props'>('parts'), [job, setJob] = useState<Job | null>(null), [ask, setAsk] = useState(false), [dropped, setDropped] = useState<File | null>(null), [clip, setClip] = useState<File | null>(null);
  const video = useRef<HTMLVideoElement>(null), sim = simOf(st);
  useEffect(() => { useStore.setState({ assets }); }, [assets]);
  const plan = useMemo<LowPlan | null>(() => assets ? planLow(face, assets) : null, [face, assets]);
  const notes = useMemo(() => assets ? check(face, assets, plan) : [], [face, assets, plan]);
  const blocked = notes.some(n => n.level === 'stop');

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const s = useStore.getState(); if ((e.target as HTMLElement).closest('input,select,textarea,dialog')) return;
      const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? s.redo() : s.undo(); return; }
      if (mod && k === 'y') { e.preventDefault(); s.redo(); return; }
      if (mod && k === 's') { e.preventDefault(); s.flush(); return; }
      const l = s.face?.layers.find(x => x.id === s.sel); if (!l) return;
      if (k === 'escape') { useStore.setState({ sel: null }); return; }
      if (mod && k === 'd') { e.preventDefault(); if (!s.low) s.duplicate(l.id); return; }
      if (k === 'delete' || k === 'backspace') { e.preventDefault(); if (!s.low) s.removeLayer(l.id); return; }
      const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
      if (d) { e.preventDefault(); const n = e.shiftKey ? 10 : 1; s.patchAll(Object.fromEntries(members(s.face!.layers, l).map(x => [x.id, moved(s.low ? resolveLow(x) : x, d[0] * n, d[1] * n)])), 'nudge'); }
    };
    const leave = (e: BeforeUnloadEvent) => { if (useStore.getState().saved !== 'yes') e.preventDefault(); };
    addEventListener('keydown', key); addEventListener('beforeunload', leave);
    return () => { removeEventListener('keydown', key); removeEventListener('beforeunload', leave); };
  }, []);

  async function send(action: 'build' | 'preview' | 'install') {
    setAsk(false);
    if (!plan || !assets) return;
    setJob({ state: 'running', step: '保存', message: '' });
    try {
      if (!await st.flush()) throw new Error('没有保存成功，请稍后再试');
      const full = document.createElement('canvas'); full.width = W; full.height = H; drawFace(full.getContext('2d')!, face, sim, assets);
      const low = document.createElement('canvas'); low.width = W; low.height = H; drawPlan(low.getContext('2d')!, plan, sim);
      const { job: id } = await api.send(face.id, action, { preview: full.toDataURL('image/png'), low: { background: plan.background.toDataURL('image/png'), preview: low.toDataURL('image/png'), widgets: plan.widgets, images: plan.images.map(i => i.toDataURL('image/png')) } });
      for (;;) { const j = await api.job(id); setJob(j); if (j.state !== 'running') break; await new Promise(r => setTimeout(r, 400)); }
    } catch (e) { setJob({ state: 'failed', step: '', message: (e as Error).message }); }
  }
  const bg = face.background, sel = face.layers.find(l => l.id === st.sel);
  const isVideo = (f: File) => f.type.startsWith('video/') || f.type === 'image/gif';
  const toStyle = () => { setSheet('props'); requestAnimationFrame(() => { const e = document.querySelector('.styles') ?? document.querySelector('.props'); e?.scrollIntoView({ block: 'nearest' }); e?.animate([{ boxShadow: '0 0 0 6px #5b8dff66' }, { boxShadow: '0 0 0 6px #5b8dff00' }], 700); }); };
  return <div className="editor" data-sheet={sheet} onDragOver={e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }} onDrop={e => { const f = e.dataTransfer.files[0]; if (!f) return; e.preventDefault(); if (isVideo(f)) setClip(f); else setDropped(f); }}>
    <header>
      <button className="plain" onClick={() => st.close()} aria-label="我的表盘" title="回到我的表盘"><Icon n="back" /></button>
      <input className="name" aria-label="表盘名字" maxLength={20} value={face.name} style={{ width: `${[...face.name].length + 2.5}em` }} onChange={e => { const name = e.target.value; if (name.trim()) st.edit(f => ({ ...f, name }), 'name'); }} />
      <span className="saved" data-bad={st.saved === 'failed' || undefined}>{{ yes: '已保存', saving: '正在保存', failed: '没有保存成功' }[st.saved]}</span>
      <Segmented label="显示模式" value={st.low ? 'low' : 'full'} options={[['full', '全智能'], ['low', '轻智能']]} onChange={v => useStore.setState({ low: v === 'low' })} />
      <div className="end"><WatchBadge />
        <button onClick={() => send('preview')} disabled={blocked || !assets}>手表预览</button>
        <button className="primary" onClick={() => setAsk(true)} disabled={blocked || !assets}>安装到手表</button></div>
    </header>
    <aside className="left">
      <div className="tabs" role="group" aria-label="左侧面板">{([['parts', '组件'], ['layers', '图层'], ['colors', '配色']] as const).map(([v, t]) => <button key={v} aria-pressed={tab === v} onClick={() => setTab(v)}>{t}</button>)}</div>
      {tab === 'layers' ? <LayerPanel sim={sim} /> : tab === 'colors' ? <ColorPanel sim={sim} /> : <AddPanel sim={sim} onVideo={setClip} />}
    </aside>
    <main>
      {assets ? <Stage assets={assets} plan={plan} sim={sim} video={video} onStyle={toStyle} /> : <p className="hint stage">正在加载字体和图片</p>}
      {bg.type === 'video' && bg.file && <video ref={video} key={bg.file} src={fileUrl(base, bg.file)} muted playsInline autoPlay loop={bg.loop} hidden />}
      <footer>
        <button className="plain" onClick={st.undo} disabled={!st.past.length} aria-label="撤销" title="撤销"><Icon n="undo" /></button>
        <button className="plain" onClick={st.redo} disabled={!st.future.length} aria-label="重做" title="重做"><Icon n="redo" /></button>
        <div className="time"><span>看看别的时间</span><Slider label="看看别的时间" show={false} min={0} max={1439} value={st.minutes} onChange={minutes => useStore.setState({ minutes })} /><output>{String(sim.hour).padStart(2, '0')}:{String(sim.minute).padStart(2, '0')}</output></div>
        {bg.type === 'video' && !st.low && <button onClick={() => { const v = video.current; if (v) { v.currentTime = 0; v.play(); } }}>重播视频</button>}
        <div className="data"><span>数据</span><Segmented label="模拟数据" value={st.sample} options={[['normal', '正常'], ['none', '没有'], ['long', '很大']]} onChange={v => useStore.setState({ sample: v })} /></div>
        <output className="zoom">{Math.round(st.zoom * 100)}%</output>
      </footer>
    </main>
    <aside className="right">{sel ? <PropsPanel key={sel.id} layer={sel} sim={sim} /> : <BackgroundPanel onVideo={setClip} />}<Checks notes={notes} low={st.low} /></aside>
    <nav className="mobile-tabs"><button aria-pressed={sheet === 'parts'} onClick={() => setSheet('parts')}>添加</button><button aria-pressed={sheet === 'props'} onClick={() => setSheet('props')}>{sel ? sel.name : '背景和检查'}</button></nav>
    {clip && <ClipDialog file={clip} onClose={() => setClip(null)} />}
    {dropped && <DropDialog file={dropped} onClose={() => setDropped(null)} />}
    {ask && <Dialog title={`安装“${face.name}”`} onClose={() => setAsk(false)}>
      <p>如果手表正在使用这个表盘，请先切换到别的表盘再安装。</p>
      {notes.filter(n => n.level === 'warn').length > 0 && <ul>{notes.filter(n => n.level === 'warn').map(n => <li key={n.text}>{n.text}</li>)}</ul>}
      <div className="actions"><button onClick={() => setAsk(false)}>取消</button><button onClick={() => send('build')}>只生成安装包</button><button className="primary" onClick={() => send('install')}>安装</button></div>
    </Dialog>}
    {job && <Dialog title={{ running: '请稍等', done: '完成', failed: '没有成功' }[job.state]} onClose={job.state === 'running' ? undefined : () => setJob(null)}>
      {job.state === 'running' ? <p role="status">{job.step}…</p> : <p className={job.state === 'failed' ? 'error' : ''} role="status">{job.message}</p>}
      {job.state === 'done' && job.apk && <p className="hint path">{job.apk}</p>}
      {job.state !== 'running' && <div className="actions"><button className="primary" onClick={() => setJob(null)}>好</button></div>}
    </Dialog>}
  </div>;
}
