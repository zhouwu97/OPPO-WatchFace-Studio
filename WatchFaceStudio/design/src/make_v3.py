"""Design v3: gallery home and editor. Usage: python make_v3.py <folder with node_modules/@fontsource>"""
import base64, io, pathlib, sys
from fontTools.ttLib import TTFont
from faces_v3 import *
F = pathlib.Path(sys.argv[1]) / 'node_modules'; OUT = pathlib.Path(__file__).resolve().parents[1]
css = []
def font(name, *files):
    for f in files: css.append(f"@font-face{{font-family:{name};src:url(data:font/woff2;base64,{base64.b64encode(f.read_bytes()).decode()})}}")
fs = lambda p, f: F / '@fontsource' / p / 'files' / f'{p}-latin-{f}-normal.woff2'
for n, f in {'saira': fs('saira-condensed', 600), 'sairax': fs('saira-extra-condensed', 700), 'cinzel': fs('cinzel', 500), 'b612': fs('b612', 700), 'outfit3': fs('outfit', 300), 'outfit6': fs('outfit', 600), 'anton': fs('anton', 400), 'chakra': fs('chakra-petch', 600), 'dseg': F / 'dseg/fonts/DSEG7-Classic/DSEG7Classic-Bold.woff2'}.items(): font('F' + n, f)
need, chunks = set('上午十点零八分二月五日周廿'), []
for f in sorted((F / '@fontsource/ma-shan-zheng/files').glob('*.woff2')):
    have = need & {chr(c) for c in TTFont(f).getBestCmap()}
    if have: chunks.append(f); need -= have
assert not need, need
for i, f in enumerate(chunks): font(f'Fbrush{i}', f)
css += [f".{n}{{font-family:F{n},'Noto Sans SC'}}" for n in ('saira', 'sairax', 'cinzel', 'b612', 'outfit3', 'outfit6', 'anton', 'chakra', 'dseg')]
css += ['.brush{font-family:' + ','.join(f'Fbrush{i}' for i in range(len(chunks))) + "}", ".cjk,.ui{font-family:'Noto Sans SC','Microsoft YaHei',sans-serif}"]
BG, BAR, CARD, LINE, INK, SUB, SEL = '#17181a', '#1f2023', '#2a2c30', '#34363b', '#f1f1ef', '#9ea1a8', '#5b8dff'
o = []
def A(*s): o.extend(s)
def U(x, y, s, n=14, c=INK, w=400, a='start'): A(T(x, y, s, n, 'ui', c, a, w))
def btn(x, y, w, s, kind='plain', h=36):
    A(R(x, y, w, h, {'main': '#f1f1ef', 'plain': CARD, 'line': 'none'}[kind], 9, f'stroke="{LINE}"' if kind == 'line' else '')); U(x + w / 2, y + h / 2 + 5, s, 14, '#17181a' if kind == 'main' else INK, 600 if kind == 'main' else 500, 'middle')
def seg(x, y, items, on, w):
    A(R(x, y, w * len(items), 34, '#141517', 9))
    for i, s in enumerate(items):
        if i == on: A(R(x + i * w + 3, y + 3, w - 6, 28, '#3a3c42', 7))
        U(x + i * w + w / 2, y + 22, s, 14, INK if i == on else SUB, 600 if i == on else 400, 'middle')
def page(name, w=1440, h=900):
    p = OUT / name; p.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><style>{"".join(css)}</style>' + '\n'.join(o) + '</svg>', 'utf-8'); o.clear(); print(p)

# Home
A(R(0, 0, 1440, 900, BG)); U(60, 41, '表盘设计器', 17, INK, 700); seg(614, 14, ['模板', '我的表盘'], 0, 106)
A(C(1172, 35, 4, '#4fc38a')); U(1184, 40, '手表已连接', 14, SUB); btn(1290, 14, 90, '导入', 'plain', 40)
U(60, 124, '挑一款，改成你的', 30, INK, 700); x = 60
for i, s in enumerate(['全部', '数字', '指针', '运动', '中文', '复古', '创意']):
    A(R(x, 150, 64, 34, '#f1f1ef' if i == 0 else 'none', 17, '' if i == 0 else f'stroke="{LINE}"')); U(x + 32, 172, s, 14, '#17181a' if i == 0 else SUB, 600 if i == 0 else 400, 'middle'); x += 74
btn(1138, 148, 116, '空白表盘', 'plain', 40); btn(1264, 148, 116, '用照片做', 'main', 40)
for i, (n, tag, fn) in enumerate(FACES):
    X, Y = 60 + i % 6 * 224, 222 + i // 6 * 322; A(draw(fn, X + 5, Y + 5, 190)); U(X + 100, Y + 256, n, 16, INK, 600, 'middle'); U(X + 100, Y + 279, tag, 13, SUB, 400, 'middle')
page('方案B-v3-首页.svg')

# Editor
A(R(0, 0, 1440, 900, '#121314'), R(0, 0, 1440, 56, BAR), R(0, 56, 292, 844, BAR), R(1136, 56, 304, 844, BAR), R(292, 848, 844, 52, BAR))
A(P('M30 21l-7 7l7 7', 'none', f'stroke="{INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"')); U(48, 33, '赛道', 16, INK, 700); U(92, 33, '已保存', 13, SUB)
seg(610, 11, ['全智能', '轻智能'], 0, 104); A(C(1098, 28, 4, '#4fc38a')); U(1110, 33, '手表已连接', 13, SUB); btn(1196, 10, 100, '手表预览', 'plain'); btn(1306, 10, 114, '安装到手表', 'main')
for i, s in enumerate(['组件', '图层', '配色']):
    U(52 + i * 84, 88, s, 14, INK if i == 0 else SUB, 600 if i == 0 else 400, 'middle')
A(R(34, 99, 36, 2.5, INK, 1), R(0, 101, 292, 1, LINE)); U(20, 128, '拖到表盘上', 13, SUB)
def group(y, title, tiles, cols=3):
    U(20, y, title, 14, INK, 600); w = (252 - (cols - 1) * 8) / cols
    for i, t in enumerate(tiles):
        X, Y = 20 + i % cols * (w + 8), y + 12 + i // cols * 72
        A(R(f'{X:.1f}', Y, f'{w:.1f}', 64, '#0c0d0e', 11), f'<svg x="{X:.1f}" y="{Y}" width="{w:.1f}" height="64" viewBox="{-w / 2} -32 {w} 64">{t}</svg>')
mini = lambda a, b, c='#fff': f'<g transform="translate(0 9) scale(1.25)"><g transform="rotate({H})">{a}</g><g transform="rotate({M})">{b}</g>' + C(0, 0, 3, c) + '</g>'
group(158, '时间', [T(0, 14, '10:08', 40, 'sairax'), T(0, 9, '10:08', 26, 'outfit3'), T(-4, 10, '10:08', 20, 'dseg', '#cfe3a4'), T(0, -1, '10', 32, 'anton') + T(0, 28, '08', 32, 'anton', '#ff5d6c'), T(0, 9, '10:08', 25, 'chakra', '#8ff0c8'), T(0, 6, '十点零八', 17, 'brush', '#f2e9d8')])
group(332, '指针', [mini(R(-3, -17, 6, 19, '#fff', 3), R(-2, -27, 4, 29, '#ff7a1f', 2)), mini(P('M0 -20l4 6l-2 14h-4l-2 -14z', '#f3f1e8'), P('M0 -29l3 6l-1.5 23h-3l-1.5 -23z', '#f3f1e8')), mini(P('M0 -19C5 -12 4 -6 0 0C-4 -6 -5 -12 0 -19z', '#f1dcae'), P('M0 -29C4 -18 3 -8 0 0C-3 -8 -4 -18 0 -29z', '#f1dcae'), '#dcbc84')])
heart = 'M0 9C-15 -1 -10 -10 -5 -9C-2 -8.500 0 -6 0 -4C0 -6 2 -8.500 5 -9C10 -10 15 -1 0 9z'
group(434, '数据', [T(0, 6, '6,420', 28, 'saira') + T(0, 24, '步数', 12, 'cjk', SUB), arc(0, 0, 22, 0, 359.9, '#262a2f', 6) + arc(0, 0, 22, 0, 289, '#46d7a0', 6) + T(0, 6, '80%', 16, 'saira'), f'<g transform="translate(-18 0)">{P(heart, "#ff4b5c")}</g>' + T(14, 10, '78', 30, 'saira'), T(0, -4, '电量', 12, 'cjk', SUB) + ''.join(R(-26 + i * 11, 4, 8, 16, '#5b9dff' if i < 4 else '#2a2f36', 2) for i in range(5)), T(0, 7, '12月25日', 16, 'cjk', '#fff', 'middle', 600), T(0, -4, '周五', 14, 'cjk', '#ffb020', 'middle', 600) + T(0, 22, '25', 26, 'sairax')])
dots = ''.join(L(*pol(0, 0, 24, i * 15), *pol(0, 0, 19 if i % 2 else 15, i * 15), '#fff' if i < 15 else '#4a4d54', 2) for i in range(24))
group(608, '装饰', [dots, arc(0, 4, 24, -120, 120, '#34373d', 6, 'butt') + arc(0, 4, 24, 70, 120, '#e5202b', 6, 'butt'), T(0, 9, 'Aa 文字', 19, 'cjk', '#fff', 'middle', 600), P('M-22 15l12 -17l9 11l7 -7l15 13z', 'none', 'stroke="#fff" stroke-width="2.200" stroke-linejoin="round"') + C(10, -11, 4, '#fff'), R(-20, -14, 40, 28, 'none', 6, 'stroke="#fff" stroke-width="2.200"') + P('M-5 -7l11 7l-11 7z', '#ff7a1f'), f'<g transform="scale(1.5)">{P(heart, "#ff4b5c")}</g>'])
U(20, 802, '照片、视频和 GIF 直接拖进来也行', 13, SUB)
s = 1.66; fx, fy = 714 - 186 * s, 452 - 215 * s; A(draw(race, fx, fy, 372 * s, 7))
bx, by, bw, bh = fx + 112 * s, fy + 173 * s, 148 * s, 70 * s
A(L(714, fy, 714, fy + 430 * s, SEL, 1.2), f'<rect x="{bx:.1f}" y="{by:.1f}" width="{bw:.1f}" height="{bh:.1f}" fill="none" stroke="{SEL}" stroke-width="2"/>')
for X in (bx, bx + bw):
    for Y in (by, by + bh): A(R(f'{X - 5:.1f}', f'{Y - 5:.1f}', 10, 10, '#fff', 5, f'stroke="{SEL}" stroke-width="2"'))
A(R(626, f'{by - 50:.1f}', 176, 36, '#f1f1ef', 9))
for i, t in enumerate(['换样式', '复制', '删除']): U(660 + i * 56 - (4 if i == 0 else 0), by - 27, t, 13, '#17181a', 600 if i == 0 else 400, 'middle')
def undo(x, f): A(f'<g transform="translate({x} 874) scale({f} 1)">' + P('M-7 -4h9a5 5 0 0 1 0 10h-5M-7 -4l4 -4M-7 -4l4 4', 'none', f'stroke="{INK}" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"') + '</g>')
undo(326, 1); undo(366, -1); A(R(394, 864, 1, 20, LINE)); U(412, 879, '看看别的时间', 13, SUB); A(R(504, 872, 180, 4, '#44474e', 2), R(504, 872, 76, 4, INK, 2), C(580, 874, 8, '#fff')); U(700, 879, '10:08', 13)
U(794, 879, '数据', 13, SUB); seg(832, 857, ['正常', '没有', '很大'], 0, 58); U(1116, 879, '166%', 13, SUB, 400, 'end')
X = 1156; U(X, 90, '时间', 18, INK, 700); U(X, 124, '样式', 13, SUB); U(1420, 124, '全部 24 款', 13, SEL, 500, 'end')
for i, (f, z, c, t) in enumerate([('sairax', 50, '#fff', '10:08'), ('outfit3', 38, '#fff', '10:08'), ('dseg', 27, '#cfe3a4', '10:08'), ('chakra', 36, '#8ff0c8', '10:08'), ('anton', 38, '#ff7a5c', '10:08'), ('brush', 28, '#f2e9d8', '十点零八')]):
    a, b = X + i % 2 * 136, 136 + i // 2 * 78; A(R(a, b, 128, 70, '#0c0d0e', 12, f'stroke="{SEL}" stroke-width="2.500"' if i == 0 else ''), T(a + (59 if f == 'dseg' else 64), b + 35 + z * (.5 if f == 'dseg' else .34 if f != 'brush' else .3), t, z, f, c))
U(X, 398, '颜色', 13, SUB)
for i, c in enumerate(['#ffffff', '#ff2e38', '#ff7a1f', '#ffd23c', '#46d7a0', '#5b9dff']):
    A(C(X + 17 + i * 45, 428, 16, c), f'<circle cx="{X + 17}" cy="428" r="20" fill="none" stroke="{SEL}" stroke-width="2.500"/>' if i == 0 else '')
U(X, 482, '大小', 13, SUB); U(1420, 482, '80', 13, INK, 400, 'end'); A(R(X, 498, 264, 4, '#44474e', 2), R(X, 498, 116, 4, INK, 2), C(X + 116, 500, 9, '#fff'))
U(X, 540, '对齐', 13, SUB)
for i, t in enumerate(['左', '左右居中', '右', '上', '上下居中', '下']): a, b, w = X + (0, 78, 194)[i % 3], 552 + i // 3 * 42, (70, 108, 70)[i % 3]; btn(a, b, w, t, 'plain', 34)
A(R(1136, 654, 304, 1, LINE))
for i, (a, b) in enumerate([('时间制', '24 小时'), ('动效', '无'), ('点一下打开', '不打开')]): U(X, 688 + i * 40, a, 14); U(1402, 688 + i * 40, b, 14, SUB, 400, 'end'); A(P(f'M1411 {679 + i * 40}l4 4l-4 4', 'none', f'stroke="{SUB}" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"'))
A(R(1136, 800, 304, 1, LINE), C(X + 5, 829, 4, '#e0a33a')); U(X + 18, 834, '轻智能里不显示：日期、步数、电量', 13); U(X + 18, 858, '去轻智能页看看效果', 13, SEL, 500)
page('方案B-v3-编辑页.svg')
