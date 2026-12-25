import type { Face, Layer } from './types';
const id = () => 'l' + Math.random().toString(36).slice(2, 9);
export const newId = id;
const base = (name: string, type: Layer['type'], p: Partial<Layer>): Layer => ({ id: id(), name, type, x: 186, y: 215, size: 0, color: '$text', effect: 'none', low: { mode: 'same' }, ...p });
const text = (name: string, p: Partial<Layer>) => base(name, 'text', { y: 230, size: 44, align: 'center', font: 'saira', empty: '--', ...p });
const time = (p: Partial<Layer>) => text('时间', { bind: 'time.now', format: 'HH:mm', size: 110, y: 254, ...p });
const day = (p: Partial<Layer>) => text('日期', { bind: 'time.now', format: 'M月d日', size: 28, font: 'label', y: 225, ...p });
const hands = (p: Partial<Layer>) => base('指针', 'hands', { size: 160, secondColor: '$accent', showSecond: true, bind: 'time.hands', ...p });
const box: [number, number, number, number] = [130, 186, 112, 88];

export interface Part { name: string; make?: () => Layer[]; pick?: 'image' | 'video' }
export const GROUPS: [string, Part[]][] = [
  ['时间', [
    { name: '紧凑时间', make: () => [time({ font: 'sairax', size: 130, y: 262 })] }, { name: '纤细时间', make: () => [time({ font: 'outfit' })] }, { name: '液晶时间', make: () => [time({ font: 'dseg', size: 82, y: 256, color: '#CFE3A4' })] },
    { name: '叠字时间', make: () => [time({ name: '小时', font: 'anton', format: 'HH', size: 170, y: 208 }), time({ name: '分钟', font: 'anton', format: 'mm', size: 170, y: 354, color: '$accent' })] },
    { name: '科技时间', make: () => [time({ font: 'chakra', size: 100, color: '$accent2' })] }, { name: '毛笔时间', make: () => [time({ font: 'brush', cn: true, format: 'h点mm', size: 72, y: 242 })] }]],
  ['指针', [
    { name: '夜光指针', make: () => [hands({ style: 'lume', minuteColor: '$accent', insertColor: '$accent2' })] }, { name: '飞行指针', make: () => [hands({ style: 'pilot' })] }, { name: '柳叶指针', make: () => [hands({ style: 'leaf', showSecond: false })] }]],
  ['数据', [
    { name: '步数', make: () => [text('步数', { bind: 'activity.steps', format: '{value:,}', caption: '步数', tap: { open: 'dailyActivity', area: box } })] },
    { name: '电量环', make: () => [base('电量环', 'arc', { size: 56, thickness: 14, color: '$line', activeColor: '$accent2', bind: 'battery.percent', max: 100 }), text('电量', { bind: 'battery.percent', format: '{value}%', size: 38, y: 229 })] },
    { name: '心率', make: () => [base('心', 'icon', { icon: 'heart', x: 154, y: 217, size: 38, color: '#FF4B5C', effect: 'beat' }), text('心率', { bind: 'heart.last', format: '{value}', x: 212, y: 234, size: 54, tap: { open: 'heartRate', area: box } })] },
    { name: '电量格', make: () => [text('电量字样', { text: '电量', font: 'label', size: 20, y: 204, color: '$muted' }), base('电量格', 'bar', { x: 146, y: 216, w: 80, h: 26, count: 5, gap: 5, radius: 4, color: '$line', activeColor: '$accent3', bind: 'battery.percent', max: 100 })] },
    { name: '日期', make: () => [day({})] },
    { name: '星期和日', make: () => [day({ name: '星期', format: 'EEE', size: 26, y: 200, color: '$accent' }), day({ name: '日', format: 'd', font: 'sairax', size: 58, y: 250 })] }]],
  ['装饰', [
    { name: '刻度', make: () => [base('刻度', 'dial', { size: 170, screen: true, inset: 12, radius: 58, count: 60, length: 12, majorEvery: 5, majorLength: 24, thickness: 3, majorThickness: 6, color: '$muted', majorColor: '$text', bind: null })] },
    { name: '弧线', make: () => [base('弧线', 'arc', { y: 208, size: 150, from: -132, to: 132, thickness: 12, cap: 'butt', color: '$line', activeColor: '$accent', bind: 'activity.steps', max: 8000 })] },
    { name: '文字', make: () => [text('文字', { text: '你好', size: 36, font: 'label' })] },
    { name: '图片', pick: 'image' }, { name: '视频', pick: 'video' },
    { name: '跳动的心', make: () => [base('跳动的心', 'icon', { icon: 'heart', size: 60, color: '#FF4B5C', effect: 'beat', effectLoop: false })] }]],
];
export const picture = (file: string, w: number, h: number): Layer => {
  const k = Math.min(1, 180 / Math.max(w, h)), a = Math.round(w * k), b = Math.round(h * k);
  return base('图片', 'image', { file, x: Math.round(186 - a / 2), y: Math.round(215 - b / 2), w: a, h: b });
};
/** Fonts that come with the program: key, file, name. */
export const FONTS: [string, string, string][] = [
  ['sairax', 'SairaExtraCondensed-Bold', '紧凑'], ['outfit', 'Outfit-Light', '纤细'], ['dseg', 'DSEG7Classic-Bold', '液晶'], ['chakra', 'ChakraPetch-SemiBold', '科技'], ['anton', 'Anton-Regular', '厚重'], ['brush', 'MaShanZheng-Regular', '毛笔'],
  ['outfitb', 'Outfit-SemiBold', '圆润'], ['saira', 'SairaCondensed-SemiBold', '运动'], ['b612', 'B612-Bold', '飞行'], ['cinzel', 'Cinzel-Medium', '罗马'], ['label', 'Roboto-Medium', '标准'], ['light', 'Roboto-Light', '细体'],
  ['digits', 'RobotoCondensed-Bold', '窄体'], ['black', 'Roboto-Black', '特粗'], ['serif', 'NotoSerif-Bold', '衬线'], ['mono', 'CutiveMono', '打字机']];
export const LIBRARY = Object.fromEntries(FONTS.map(([k, f]) => [k, `fonts/${f}.ttf`]));

export interface Style { name: string; set: Partial<Layer> }
const plain = { gradient: undefined, gradientAngle: undefined, cn: undefined, vertical: undefined };
const SUN = ['$accent2', '$accent', '$accent3'];
export const TEXT_STYLES: Style[] = [
  ...FONTS.slice(0, 5).map(([font, , name]) => ({ name, set: { ...plain, font } })),
  { name: '毛笔中文', set: { ...plain, font: 'brush', cn: true } },
  ...FONTS.slice(5).map(([font, , name]) => ({ name, set: { ...plain, font } })),
  { name: '厚重渐变', set: { ...plain, font: 'anton', gradient: SUN, gradientAngle: 12 } }, { name: '圆润渐变', set: { ...plain, font: 'outfitb', gradient: ['$accent', '$accent3'], gradientAngle: 90 } }, { name: '紧凑渐变', set: { ...plain, font: 'sairax', gradient: ['$text', '$accent'] } },
  { name: '毛笔竖排', set: { ...plain, font: 'brush', cn: true, vertical: true } },
];
const hand = (name: string, style: string, p: Partial<Layer> = {}): Style => ({ name, set: { style, minuteColor: undefined, insertColor: undefined, ...p } });
const round = { screen: false, y: 215, size: 150, skip: undefined, dot: undefined }, square = { screen: true, inset: 12, radius: 58, skip: undefined, dot: undefined };
export const STYLES: Partial<Record<Layer['type'], Style[]>> = {
  text: TEXT_STYLES,
  hands: [hand('夜光', 'lume', { minuteColor: '$accent', insertColor: '$accent2' }), hand('飞行', 'pilot'), hand('柳叶', 'leaf'), hand('圆头', 'bar'), hand('方块', 'block'), hand('细针', 'slim')],
  dial: [
    { name: '贴边长短刻度', set: { ...square, count: 60, majorEvery: 5, length: 12, majorLength: 24, thickness: 3, majorThickness: 6 } }, { name: '贴边十二刻度', set: { ...square, count: 12, majorEvery: 3, length: 20, majorLength: 34, thickness: 4, majorThickness: 8 } }, { name: '贴边圆点', set: { ...square, inset: 24, count: 12, majorEvery: 0, dot: 6 } },
    { name: '圆形长短刻度', set: { ...round, count: 60, majorEvery: 5, length: 10, majorLength: 20, thickness: 2.5, majorThickness: 5 } }, { name: '圆形细密刻度', set: { ...round, count: 120, majorEvery: 10, length: 14, majorLength: 22, thickness: 1.5, majorThickness: 3 } }, { name: '圆形圆点', set: { ...round, count: 12, majorEvery: 0, dot: 6 } }],
  numerals: [
    { name: '十二个数字', set: { labels: ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'], from: 0, to: 360, hotFrom: undefined } }, { name: '四个数字', set: { labels: ['12', '3', '6', '9'], from: 0, to: 360, hotFrom: undefined } },
    { name: '四个罗马数字', set: { labels: ['XII', 'III', 'VI', 'IX'], font: 'cinzel', from: 0, to: 360, hotFrom: undefined } }, { name: '分钟数字', set: { labels: ['60', '10', '20', '30', '40', '50'], from: 0, to: 360, hotFrom: undefined } }],
  arc: [
    { name: '整圈粗环', set: { from: 0, to: 360, thickness: 20, cap: 'round' } }, { name: '整圈细环', set: { from: 0, to: 360, thickness: 6, cap: 'round' } }, { name: '缺口仪表', set: { from: -132, to: 132, thickness: 12, cap: 'butt' } },
    { name: '圆头仪表', set: { from: -120, to: 120, thickness: 16, cap: 'round' } }, { name: '上半圈', set: { from: -90, to: 90, thickness: 12, cap: 'round' } }, { name: '四分之一', set: { from: 0, to: 90, thickness: 14, cap: 'round' } }],
  bar: [{ name: '五格', set: { count: 5, gap: 5, radius: 4 } }, { name: '十格', set: { count: 10, gap: 3, radius: 2 } }, { name: '圆头长条', set: { count: 1, radius: 40 } }, { name: '方头长条', set: { count: 1, radius: 0 } }],
  icon: [['heart', '心'], ['bolt', '闪电'], ['star', '星'], ['moon', '月亮'], ['flame', '火焰'], ['dot', '圆点']].map(([icon, name]) => ({ name, set: { icon } })),
};

/** Eight colour sets. The face's own set comes first in the panel. */
const set = (bg: string, accent: string, accent2: string, accent3: string, ink: string, muted: string, line: string, card: string) => ({ bg, accent, accent2, accent3, text: ink, muted, line, card, sun: accent3, warm: accent2 });
export const PALETTES: [string, Record<string, string>][] = [
  ['夜橙', set('#000000', '#FF7A1A', '#FFB547', '#FF4D4D', '#FFFFFF', '#A3A7AF', '#34373D', '#1A1512')], ['薄荷', set('#04110E', '#4FE3B0', '#B6F5D8', '#38B9FF', '#F2FFFA', '#8FB5A7', '#24443A', '#0C211B')],
  ['海蓝', set('#06121F', '#4DA3FF', '#7FE0FF', '#8C7BFF', '#F1F7FF', '#92A9C2', '#27405C', '#0E2135')], ['樱粉', set('#1A0B12', '#FF7EA8', '#FFC1D3', '#FFB98A', '#FFF3F6', '#C99AAB', '#4F2B39', '#2B141E')],
  ['黑金', set('#0B0A08', '#DCBC84', '#F1DCAE', '#B98A4A', '#F7F0E2', '#A3977F', '#4A4130', '#1B1812')], ['纸白', set('#F1ECE0', '#D8412F', '#C98A1B', '#1F4E8C', '#1A1B1D', '#6B675E', '#BDB6A6', '#E2DBCB')],
  ['葡萄', set('#0E0820', '#B07CFF', '#FF7ED4', '#6F8CFF', '#F7F2FF', '#A99AC9', '#3B2C62', '#1C1238')], ['极简', set('#000000', '#FFFFFF', '#C9CDD4', '#8B9099', '#FFFFFF', '#8B9099', '#33363B', '#17181A')]];
export const repaint = (f: Face, p: Record<string, string> | null): Face => { const own = f.theme0 ?? f.theme; return { ...f, theme0: own, theme: p ? { ...own, ...p } : own }; };

export const SOURCES: [string, string, string][] = [['time.now', '时间和日期', 'HH:mm'], ['battery.percent', '电量', '{value}%'], ['activity.steps', '今日步数', '{value:,}'], ['heart.last', '最近心率', '{value}'], ['', '固定文字', '']];
/** What an arc, bar, pointer or dial can follow, with its natural maximum. */
export const LEVELS: [string, string, number][] = [['', '不跟随数据', 100], ['activity.steps', '步数', 8000], ['battery.percent', '电量', 100], ['heart.last', '心率', 180], ['time.second', '秒', 60], ['time.minute', '分钟', 60], ['time.hour', '小时', 12]];
export const EFFECTS: [string, string][] = [['none', '无'], ['breathe', '呼吸'], ['blink', '闪烁'], ['beat', '心跳'], ['spin', '旋转']];
export const TAPS: [string, string][] = [['', '不打开'], ['dailyActivity', '每日活动'], ['heartRate', '心率'], ['weather', '天气']];
