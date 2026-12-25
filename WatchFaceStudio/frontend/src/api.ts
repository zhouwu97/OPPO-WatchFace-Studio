// The only file that talks to a device. A phone shell can supply its own version of these calls.
import type { Face } from './types';
export interface WatchState { state: 'ready' | 'waiting' | 'none' | 'missing'; message: string; link?: string }
export interface Job { state: 'running' | 'done' | 'failed'; step: string; message: string; apk?: string }

async function call<T>(path: string, method = 'GET', body?: BodyInit): Promise<T> {
  let r: Response;
  try { r = await fetch('/api/' + path, { method, body, headers: method === 'GET' ? {} : { 'X-Studio': '1' } }); }
  catch { throw new Error('后台小程序没有运行，请重新双击“启动设计器”'); }
  const data = await r.json().catch(() => ({ error: '返回内容不对' }));
  if (!r.ok) throw new Error(data.error ?? '操作失败');
  return data;
}
export const api = {
  state: () => call<{ watch: WatchState; video: boolean }>('state'),
  templates: () => call<Face[]>('templates'),
  faces: () => call<{ face: Face; modified: number }[]>('faces'),
  face: (id: string) => call<Face>(`faces/${id}`),
  create: (template: string) => call<Face>('faces', 'POST', JSON.stringify({ template })),
  save: (f: Face) => call(`faces/${f.id}`, 'PUT', JSON.stringify(f)),
  remove: (id: string) => call(`faces/${id}`, 'DELETE'),
  copy: (id: string) => call<Face>(`faces/${id}/copy`, 'POST'),
  importFace: (f: File) => call<Face>('import', 'POST', f),
  asset: (id: string, f: Blob, name: string) => call<{ file: string; w: number; h: number }>(`faces/${id}/assets?name=${encodeURIComponent(name)}`, 'POST', f),
  video: (id: string, f: File, start: number, seconds: number) => call<{ file: string; poster: string; size: number }>(`faces/${id}/video?name=${encodeURIComponent(f.name)}&start=${start}&seconds=${seconds}`, 'POST', f),
  send: (id: string, action: 'build' | 'preview' | 'install', art: unknown) => call<{ job: string }>(`faces/${id}/${action}`, 'POST', JSON.stringify(art)),
  job: (id: string) => call<Job>(`jobs/${id}`),
  wifi: (on: boolean) => call<WatchState>('wifi', 'POST', JSON.stringify({ on })),
  exportUrl: (id: string) => `/api/faces/${id}/export`,
};
