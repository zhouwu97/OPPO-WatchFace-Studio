import { useEffect, useMemo, useState } from 'react';
import type { Assets } from './render';
import type { Face } from './types';

// The watch falls back to this font for Chinese, so the preview does too.
const fallback = new FontFace('WatchHans', 'url(/library/preview-only/SysSans-Hans-Regular.ttf)', { weight: '100 1000' });
document.fonts.add(fallback);
const hans = fallback.load().catch(() => null);
const fonts = new Map<string, Promise<unknown>>(), images = new Map<string, HTMLImageElement>();
const family = (url: string) => 'k' + url.replace(/\W/g, '_');

export const fileUrl = (base: string, file: string) => /^fonts\/(Roboto|RobotoCondensed|CutiveMono|NotoSerif)-/.test(file) ? `/library/${file}` : `${base}/${file}`;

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
    font: k => `"${family(fileUrl(base, face.fonts[k] ?? face.fonts.label ?? ''))}", WatchHans, sans-serif`,
    image: f => { const im = f ? images.get(`${base}/${f}`) : null; return im?.naturalWidth ? im : null; },
  };
}

export function useAssets(face: Face | null, base: string) {
  const key = face ? JSON.stringify([face.fonts, face.background.file, face.background.poster, face.layers.map(l => l.file)]) : '';
  const [a, set] = useState<{ a: Assets; key: string } | null>(null);
  useEffect(() => {
    let live = true; if (face) loadAssets(face, base).then(x => live && set({ a: x, key }));
    return () => { live = false; };
  }, [key, base]);
  return useMemo(() => a?.a ?? null, [a]);
}
