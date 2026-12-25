import { useEffect, useMemo, useState } from 'react';
import { LIBRARY } from './parts';
import { H, W, type Assets } from './render';
import type { Face } from './types';

// The watch falls back to this font for Chinese, so the preview does too.
const fallback = new FontFace('WatchHans', 'url(/library/preview-only/SysSans-Hans-Regular.ttf)', { weight: '100 1000' });
document.fonts.add(fallback);
const hans = fallback.load().catch(() => null);
const fonts = new Map<string, Promise<unknown>>(), images = new Map<string, HTMLImageElement>();
const family = (url: string) => 'k' + url.replace(/\W/g, '_');

const OWN = /^fonts\/[0-9a-f]{8}\.(ttf|otf)$/;  // Imported fonts get a random name; the rest come with the program.
export const fileUrl = (base: string, file: string) => /^fonts\//.test(file) && !OWN.test(file) ? `/library/${file}` : `${base}/${file}`;

export async function loadAssets(face: Face, base: string): Promise<Assets> {
  const jobs: Promise<unknown>[] = [hans];
  for (const f of Object.values(face.fonts)) {
    const url = fileUrl(base, f);
    if (!fonts.has(url)) { const ff = new FontFace(family(url), `url(${url})`, { weight: '100 1000' }); document.fonts.add(ff); fonts.set(url, ff.load().catch(() => null)); }
    jobs.push(fonts.get(url)!);
  }
  const files = [face.background.file, face.background.poster, ...face.layers.map(l => l.file)].filter((x): x is string => !!x && !x.endsWith('.mp4'));
  for (const f of files) {
    const url = `${base}/${f}`; let im = images.get(url);
    if (!im) { im = new Image(); im.src = url; images.set(url, im); }
    if (!im.complete) jobs.push(im.decode().catch(() => null));
  }
  await Promise.all(jobs);
  return {
    font: k => `"${family(fileUrl(base, face.fonts[k] ?? LIBRARY[k] ?? face.fonts.label ?? LIBRARY.label))}", WatchHans, sans-serif`,
    image: f => { const im = f ? images.get(`${base}/${f}`) : null; return im?.naturalWidth ? im : null; },
  };
}

/** With `all`, the fonts of the style panel follow once the face itself is ready. */
export function useAssets(face: Face | null, base: string, all = false) {
  const key = face ? JSON.stringify([face.fonts, face.background.file, face.background.poster, face.layers.map(l => l.file)]) : '';
  const [a, set] = useState<{ a: Assets; key: string } | null>(null);
  useEffect(() => {
    let live = true; if (face) loadAssets(face, base).then(async x => { if (live) set({ a: x, key }); if (all && live) { const y = await loadAssets({ ...face, fonts: { ...LIBRARY, ...face.fonts } }, base); if (live) set({ a: { ...y }, key }); } });
    return () => { live = false; };
  }, [key, base]);
  return useMemo(() => a?.a ?? null, [a]);
}
/** Fill the watch screen without stretching the picture. */
export async function cover(f: File): Promise<Blob> {
  let im: ImageBitmap; try { im = await createImageBitmap(f); } catch { throw new Error('这张图片打不开'); }
  const k = document.createElement('canvas'); k.width = W * 2; k.height = H * 2; const s = Math.max(k.width / im.width, k.height / im.height), w = im.width * s, h = im.height * s;
  k.getContext('2d')!.drawImage(im, (k.width - w) / 2, (k.height - h) / 2, w, h);
  return new Promise((ok, no) => k.toBlob(b => b ? ok(b) : no(new Error('图片处理失败')), 'image/png'));
}
