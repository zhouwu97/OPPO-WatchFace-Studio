import { describe, expect, it } from 'vitest';
import { lowKind, resolveLow } from './low';
import { angles, chinese, column, edge, effectAt, formatTime, handSize, level, ringTicks, textOf, W, H } from './render';
import { HANDS } from './shapes';
import { fixed, placeAt, scaled, withFonts } from './layout';
import { repaint } from './parts';
import type { Face } from './types';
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
describe('Chinese time', () => {
  it('counts the way people say it', () => { expect([0, 8, 10, 12, 20, 25, 59].map(chinese)).toEqual(['零', '八', '十', '十二', '二十', '二十五', '五十九']); });
  it('reads as a sentence', () => {
    const at = (hour: number, minute: number) => formatTime('ah点mm分', { ...sim, hour, minute }, true);
    expect(at(10, 8)).toBe('上午十点零八分'); expect(at(15, 0)).toBe('下午三点整'); expect(at(0, 30)).toBe('上午十二点三十分');
    expect(formatTime('M月d日', sim, true)).toBe('十二月二十五日');
  });
  it('shrinks a column that is too long', () => { const l = layer({ size: 84, h: 360 }); expect(column(l, 4).size).toBe(84); expect(column(l, 5).pitch * 5).toBeCloseTo(360); });
});
describe('dials and levels', () => {
  it('puts marks on both ends of an open dial, and none twice on a full one', () => {
    expect(angles(layer({ type: 'dial', from: -132, to: 132 }), 60)).toHaveLength(61); expect(angles(layer({ type: 'dial' }), 60)).toHaveLength(60);
    expect(angles(layer({ type: 'numerals', from: -132, to: 132 }), 7)).toEqual([-132, -88, -44, 0, 44, 88, 132]);
  });
  it('follows the rounded screen edge', () => { const [x, y] = edge(0, 12, 60); expect(x).toBeCloseTo(W / 2); expect(y).toBeCloseTo(12, 0); expect(edge(90, 12, 60)[0]).toBeCloseTo(W - 12, 0); });
  it('clamps readings and keeps missing ones apart', () => { expect(level(layer({ bind: 'activity.steps', max: 5000 }), sim)).toBe(1); expect(level(layer({ bind: 'heart.last' }), sim)).toBeNull(); expect(level(layer({ bind: 'time.hour', max: 12 }), sim)).toBeCloseTo((3 + 8 / 60) / 12); });
  it('measures every hand', () => { for (const spec of Object.values(HANDS).flat()) { const z = handSize(spec); expect(z.half > 0 && z.half < 20 && z.up <= 100).toBe(true); } });
});
describe('layout', () => {
  const face = { theme: { bg: '#111111', accent: '#222222' }, fonts: { label: 'fonts/a.ttf', old: 'fonts/b.ttf' }, layers: [layer({ font: 'new' })] } as unknown as Face;
  it('scales about a point and within limits', () => { expect(scaled(layer({ x: 100, y: 200, size: 40 }), 2, 186, 200)).toMatchObject({ x: 14, y: 200, size: 80 }); expect(scaled(layer({ size: 200 }), 5, 0, 0).size).toBe(260); });
  it('leaves marks on the screen edge where they are', () => { expect(fixed(layer({ type: 'dial', screen: true }))).toBe(true); expect(scaled(layer({ type: 'dial', screen: true }), 2, 0, 0)).toEqual({}); });
  it('drops new parts inside the screen', () => { const [l] = placeAt([layer({ type: 'icon', x: 186, y: 215, size: 60 })], 2, 500, sim, null as never); expect([l.x, l.y]).toEqual([36, H - 36]); });
  it('keeps only the fonts in use', () => expect(withFonts(face, { new: 'fonts/n.ttf' }).fonts).toEqual({ label: 'fonts/a.ttf', new: 'fonts/n.ttf' }));
  it('can go back to the original colours', () => { const a = repaint(face, { accent: '#333333' }); expect(a.theme).toEqual({ bg: '#111111', accent: '#333333' }); expect(repaint(a, null).theme).toEqual(face.theme); });
});
describe('low-power mode', () => {
  it('sorts layers by what the watch format can show', () => {
    expect(lowKind(layer({ bind: 'time.now', format: 'HH:mm' }))).toBe('digits');
    expect(lowKind(layer({ bind: 'time.now', format: 'h:mm' }))).toBe('unsupported');
    expect(lowKind(layer({ bind: 'activity.steps' }))).toBe('unsupported');
    expect(lowKind(layer({ text: '你好' }))).toBe('static');
    expect(lowKind(layer({ type: 'hands' }))).toBe('hands');
    expect(lowKind(layer({ type: 'hands', low: { mode: 'hide' } }))).toBe('hidden'); expect(lowKind(layer({ bind: 'time.now', low: { mode: 'only' } }))).toBe('digits');
    expect(lowKind(layer({ type: 'arc', bind: null }))).toBe('static'); expect(lowKind(layer({ type: 'arc', bind: 'activity.steps' }))).toBe('unsupported'); expect(lowKind(layer({ bind: 'time.now', cn: true }))).toBe('unsupported');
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
