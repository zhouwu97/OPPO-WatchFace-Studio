import type { Layer } from './types';
const id = () => 'l' + Math.random().toString(36).slice(2, 9);
const text = (name: string, p: Partial<Layer>): Layer => ({ id: id(), name, type: 'text', x: 186, y: 230, size: 44, color: '$text', align: 'center', font: 'digits', empty: '--', effect: 'none', low: { mode: 'same' }, ...p });
export const PARTS: { name: string; make?: () => Layer; pick?: 'image' | 'video' }[] = [
  { name: '时间', make: () => text('时间', { bind: 'time.now', format: 'HH:mm', size: 110, y: 254, color: '$accent' }) },
  { name: '指针', make: () => ({ id: id(), name: '指针', type: 'hands', x: 186, y: 215, size: 160, color: '$text', secondColor: '$accent', showSecond: true, bind: 'time.hands', effect: 'none', low: { mode: 'same' } }) },
  { name: '日期', make: () => text('日期', { bind: 'time.now', format: 'M月d日 EEE', size: 26, font: 'label', y: 96 }) },
  { name: '电量', make: () => text('电量', { bind: 'battery.percent', format: '{value}%', caption: '电量' }) },
  { name: '步数', make: () => text('步数', { bind: 'activity.steps', format: '{value:,}', caption: '步数', tap: { open: 'dailyActivity', area: [130, 186, 112, 88] } }) },
  { name: '心率', make: () => text('心率', { bind: 'heart.last', format: '{value}', caption: '心率', tap: { open: 'heartRate', area: [130, 186, 112, 88] } }) },
  { name: '刻度环', make: () => ({ id: id(), name: '刻度环', type: 'tickRing', x: 186, y: 215, size: 0, inset: 10, radius: 58, count: 60, length: 12, majorEvery: 5, majorLength: 20, thickness: 4, color: '$line', activeColor: '$accent', bind: 'time.second', effect: 'none', low: { mode: 'same' } }) },
  { name: '进度环', make: () => ({ id: id(), name: '进度环', type: 'arc', x: 186, y: 215, size: 62, thickness: 12, color: '$line', activeColor: '$accent', bind: 'activity.steps', max: 8000, effect: 'none', low: { mode: 'same' } }) },
  { name: '图片', pick: 'image' },
  { name: '视频', pick: 'video' },
  { name: '动效', make: () => ({ id: id(), name: '跳动的心', type: 'icon', icon: 'heart', x: 186, y: 215, size: 56, color: '$accent', effect: 'beat', effectLoop: false, low: { mode: 'same' } }) },
  { name: '文字', make: () => text('文字', { text: '你好', size: 34, font: 'label' }) },
];
export const picture = (file: string, w: number, h: number): Layer => {
  const k = Math.min(1, 180 / Math.max(w, h)), a = Math.round(w * k), b = Math.round(h * k);
  return { id: id(), name: '图片', type: 'image', file, x: Math.round(186 - a / 2), y: Math.round(215 - b / 2), w: a, h: b, size: 0, color: '$text', effect: 'none', low: { mode: 'same' } };
};
export const THEMES: [string, string][] = [['#FF7A1A', '#F4F4F2'], ['#70F6CD', '#F5F7FF'], ['#4DA3FF', '#F4F4F2'], ['#FF5468', '#FFE9E2'], ['#E8E8E8', '#C9CDD4']];
export const FONTS: [string, string, string][] = [
  ['digits', 'fonts/RobotoCondensed-Bold.ttf', '紧凑'], ['label', 'fonts/Roboto-Medium.ttf', '标准'], ['light', 'fonts/Roboto-Light.ttf', '纤细'],
  ['black', 'fonts/Roboto-Black.ttf', '厚重'], ['serif', 'fonts/NotoSerif-Bold.ttf', '衬线'], ['mono', 'fonts/CutiveMono.ttf', '打字机']];
export const SOURCES: [string, string, string][] = [['time.now', '时间和日期', 'HH:mm'], ['battery.percent', '电量', '{value}%'], ['activity.steps', '今日步数', '{value:,}'], ['heart.last', '最近心率', '{value}'], ['', '固定文字', '']];
export const EFFECTS: [string, string][] = [['none', '无'], ['breathe', '呼吸'], ['blink', '闪烁'], ['beat', '心跳'], ['spin', '旋转']];
export const TAPS: [string, string][] = [['', '不打开'], ['dailyActivity', '每日活动'], ['heartRate', '心率'], ['weather', '天气']];
