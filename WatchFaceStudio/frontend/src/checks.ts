import { lowKind, type LowPlan } from './low';
import { bounds, H, offFull, W, type Assets } from './render';
import { SAMPLES } from './store';
import type { Face, Sim } from './types';
export interface Note { level: 'ok' | 'warn' | 'stop'; text: string; layer?: string; low?: boolean }
export function check(face: Face, a: Assets, plan: LowPlan | null): Note[] {
  const out: Note[] = [], wide: Sim = { hour: 20, minute: 58, second: 58, month: 12, day: 28, week: 3, ...SAMPLES.long };
  for (const l of face.layers) {
    if (offFull(l) || l.type !== 'text') continue;
    const b = bounds(l, wide, a);
    if (b.x < 4 || b.y < 4 || b.x + b.w > W - 4 || b.y + b.h > H - 4) out.push({ level: 'warn', text: `“${l.name}”内容最长时会贴边或出界`, layer: l.id });
    if (l.size < 17) out.push({ level: 'warn', text: `“${l.name}”的字太小，戴着看不清`, layer: l.id });
  }
  const lost = face.layers.filter(l => lowKind(l) === 'unsupported');
  if (lost.length) out.push({ level: 'warn', text: `轻智能里不显示：${[...new Set(lost.map(l => l.name))].join('、')}`, low: true });
  if (!face.layers.some(l => ['digits', 'hands'].includes(lowKind(l)))) out.push({ level: 'warn', text: '轻智能里没有时间，请加入 24 小时制时间或指针', low: true });
  for (const n of plan?.outside ?? []) out.push({ level: 'stop', text: `轻智能里“${n}”超出屏幕，需要移进来`, low: true });
  if (face.background.type === 'video') out.push({ level: 'warn', text: '视频背景比静态图更耗电' });
  if (face.layers.some(l => l.effectLoop && l.effect !== 'none')) out.push({ level: 'warn', text: '一直播放的动效会增加耗电' });
  if (!out.length) out.push({ level: 'ok', text: '没有发现问题' });
  return out;
}
