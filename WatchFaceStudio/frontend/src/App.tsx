import { useEffect, useState } from 'react';
import { api, type WatchState } from './api';
import { cover } from './assets';
import { Editor } from './Editor';
import { simOf, useStore } from './store';
import type { Face } from './types';
import { Dialog, pickFile, Segmented, Thumb } from './ui';

const sim = simOf({ sample: 'normal', minutes: 10 * 60 + 8 });
export function useWatch() {
  const [w, set] = useState<WatchState>({ state: 'none', message: '正在找手表' });
  const load = () => api.state().then(s => set(s.watch)).catch(e => set({ state: 'missing', message: e.message }));
  useEffect(() => { load(); const t = setInterval(() => { if (!document.hidden) load(); }, 5000); return () => clearInterval(t); }, []);
  return [w, set] as const;
}
export function WatchBadge() {
  const [w, set] = useWatch(), [open, show] = useState(false), [err, fail] = useState(''), [busy, work] = useState(false);
  const wifi = async (on: boolean) => { work(true); fail(''); try { set(await api.wifi(on)); } catch (e) { fail((e as Error).message); } work(false); };
  return <><button className="watch-state" onClick={() => show(true)}><i data-state={w.state} />{w.message}</button>
    {open && <Dialog title="手表连接" onClose={() => show(false)}>
      <p>{w.message}{w.link && `，正在用${w.link}`}</p>
      {w.state === 'none' && <p className="hint">用充电底座的数据线连到电脑，并在手表的开发者选项里打开 ADB 调试。</p>}
      {w.state === 'ready' && w.link !== 'Wi-Fi' && <p className="hint">改用 Wi-Fi 前，先在手表上连到和电脑相同的 Wi-Fi。用完请关闭，避免同一网络里的其他设备尝试连接。这项功能还没有在手表上验证过。</p>}
      {err && <p className="error" role="alert">{err}</p>}
      <div className="actions">{w.state === 'ready' && <button disabled={busy} onClick={() => wifi(w.link !== 'Wi-Fi')}>{w.link === 'Wi-Fi' ? '关闭无线连接' : '改用 Wi-Fi'}</button>}<button className="primary" onClick={() => show(false)}>好</button></div>
    </Dialog>}</>;
}
export function App() {
  const face = useStore(s => s.face);
  return face ? <Editor key={face.id} /> : <Home />;
}
const TAGS = ['全部', '数字', '指针', '运动', '中文', '复古', '创意'];
function Home() {
  const open = useStore(s => s.open), tab = useStore(s => s.home), [faces, set] = useState<{ face: Face; modified: number }[] | null>(null), [templates, setT] = useState<Face[]>([]), [tag, setTag] = useState('全部'), [err, fail] = useState(''), [del, ask] = useState<Face | null>(null);
  const load = () => api.faces().then(set).catch(e => fail(e.message)), go = (home: 'new' | 'mine') => useStore.setState({ home });
  useEffect(() => { load(); api.templates().then(setT).catch(e => fail(e.message)); }, []);
  const enter = async (job: Promise<Face>) => { fail(''); try { open(await job); } catch (e) { fail((e as Error).message); } };
  const bring = async () => { const f = await pickFile('.zip'); if (f) enter(api.importFace(f)); };
  const fromPhoto = async () => {
    const f = await pickFile('image/png,image/jpeg,image/webp'); if (!f) return;
    enter((async () => { const pic = await cover(f), face = await api.create('photo'), a = await api.asset(face.id, pic, 'background.png'), next: Face = { ...face, background: { ...face.background, type: 'image', file: a.file, dim: .15 } }; await api.save(next); return next; })());
  };
  const shown = templates.filter(t => t.tag && (tag === '全部' || t.tag === tag));
  return <div className="home">
    <header><b>表盘设计器</b><Segmented label="页面" value={tab} options={[['new', '模板'], ['mine', '我的表盘']]} onChange={go} /><span><WatchBadge /><button onClick={bring}>导入</button></span></header>
    <main>
      <div className="title"><h1>{tab === 'new' ? '挑一款，改成你的' : '我的表盘'}</h1></div>
      <div className="bar">{tab === 'new' && <div className="chips" role="group" aria-label="分类">{TAGS.map(t => <button key={t} aria-pressed={t === tag} onClick={() => setTag(t)}>{t}</button>)}</div>}
        <span><button onClick={() => enter(api.create('blank'))}>空白表盘</button><button className="primary" onClick={fromPhoto}>用照片做</button></span></div>
      {err && <p className="error" role="alert">{err}</p>}
      {tab === 'new' ? <div className="grid">{shown.map(t => <button key={t.id} className="card" onClick={() => enter(api.create(t.id))}><Thumb face={t} base={`/templates/${t.id}`} sim={sim} /><b>{t.name}</b><small>{t.tag}</small></button>)}</div> : <>
        {faces?.length === 0 && <div className="empty"><p>还没有表盘</p><button onClick={() => go('new')}>去挑一款模板</button></div>}
        <div className="grid">{faces?.map(({ face: f }) => <div key={f.id} className="card"><button className="open" onClick={() => open(f)} aria-label={`打开${f.name}`}><Thumb face={f} base={`/files/${f.id}`} sim={sim} /></button><b>{f.name}</b>
          <div className="card-actions"><button onClick={() => api.copy(f.id).then(load).catch(e => fail(e.message))}>复制</button><a href={api.exportUrl(f.id)} download>导出</a><button onClick={() => ask(f)}>删除</button></div></div>)}</div></>}
    </main>
    {del && <Dialog title={`删除“${del.name}”？`} onClose={() => ask(null)}><p>表盘会移到 Projects 里的 .trash 文件夹，需要时可以找回。手表上已安装的不受影响。</p>
      <div className="actions"><button onClick={() => ask(null)}>取消</button><button className="danger" onClick={() => { const f = del; ask(null); api.remove(f.id).then(load).catch(e => fail(e.message)); }}>删除</button></div></Dialog>}
  </div>;
}
