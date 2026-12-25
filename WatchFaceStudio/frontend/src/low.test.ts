import { describe, expect, it } from 'vitest';
import { lowKind, resolveLow } from './low';
import { effectAt, formatTime, ringTicks, textOf, W, H } from './render';
import type { Layer, Sim } from './types';
const sim: Sim = { hour: 15, minute: 8, second: 6, month: 12, day: 25, week: 5, battery: 82, steps: 6420, heart: null };
const layer = (p: Partial<Layer>): Layer => ({ id: 'a', name: 'a', type: 'text', x: 1, y: 2, size: 30, color: '$text', low: { mode: 'same' }, ...p });
describe('text', () => {
  it('formats time the way the watch does', () => {
    expect(formatTime('HH:mm', sim)).toBe('15:08'); expect(formatTime('h:mm', sim)).toBe('3:08');
    expect(formatTime('M月d日 EEE', sim)).toBe('12月25日 周五'); expect(formatTime('a EEEE', sim)).toBe('下午 星期五');
    expect(formatTime('h', { ...sim, hour: 0 })).toBe('12');
  });
  it('shows readings, separators and the empty text', () => {
    expect(textOf(layer({ bind: 'activity.steps', format: '{value:,}' }), sim)).toBe('6,420');
    expect(textOf(layer({ bind: 'battery.percent', format: '{value}%' }), sim)).toBe('82%');
    expect(textOf(layer({ bind: 'heart.last', empty: '--' }), sim)).toBe('--');
  });
});
describe('low-power mode', () => {
  it('sorts layers by what the watch format can show', () => {
    expect(lowKind(layer({ bind: 'time.now', format: 'HH:mm' }))).toBe('digits');
    expect(lowKind(layer({ bind: 'time.now', format: 'h:mm' }))).toBe('unsupported');
    expect(lowKind(layer({ bind: 'activity.steps' }))).toBe('unsupported');
    expect(lowKind(layer({ text: '你好' }))).toBe('static');
    expect(lowKind(layer({ type: 'hands' }))).toBe('hands');
    expect(lowKind(layer({ type: 'hands', low: { mode: 'hide' } }))).toBe('hidden');
  });
  it('applies separate placement only when asked', () => {
    expect(resolveLow(layer({ low: { mode: 'override', x: 50 } }))).toMatchObject({ x: 50, y: 2 });
    expect(resolveLow(layer({ low: { mode: 'same', x: 50 } })).x).toBe(1);
  });
});
it('keeps ring ticks on the screen, starting at the top', () => {
  const t = ringTicks(layer({ type: 'tickRing' })); expect(t).toHaveLength(60); expect(t[0][0]).toBeCloseTo(W / 2); expect(t[30][0]).toBeCloseTo(W / 2); expect(t[30][1]).toBeCloseTo(H - 10);
  for (const v of t) { expect(Math.min(v[0], v[2])).toBeGreaterThanOrEqual(9.9); expect(Math.max(v[1], v[3])).toBeLessThanOrEqual(H - 9.9); }
});
it('leaves layers without an effect alone', () => expect(effectAt(layer({}), 1234, 70)).toEqual({ scale: 1, alpha: 1, turn: 0 }));
