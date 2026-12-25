"""Twelve template faces, 372x430. Every mark here maps to a planned layer type: text, hands, ticks, arc, bar, shape, image."""
import math
N = [0]
def uid():
    N[0] += 1; return f'u{N[0]}'
def T(x, y, s, size, font, c='#fff', a='middle', w=400, extra=''):
    return f'<text x="{x}" y="{y}" class="{font}" font-size="{size}" fill="{c}" text-anchor="{a}" font-weight="{w}" {extra}>{s}</text>'
def R(x, y, w, h, c, r=0, extra=''): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{c}" {extra}/>'
def C(x, y, r, c, extra=''): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" {extra}/>'
def L(x, y, u, v, c, w, cap='butt'): return f'<line x1="{x:.1f}" y1="{y:.1f}" x2="{u:.1f}" y2="{v:.1f}" stroke="{c}" stroke-width="{w}" stroke-linecap="{cap}"/>'
def P(d, c, extra=''): return f'<path d="{d}" fill="{c}" {extra}/>'
def pol(cx, cy, r, deg): t = math.radians(deg - 90); return cx + r * math.cos(t), cy + r * math.sin(t)
def arc(cx, cy, r, a, b, c, w, cap='round'):
    x, y = pol(cx, cy, r, a); u, v = pol(cx, cy, r, b)
    return f'<path d="M{x:.2f} {y:.2f}A{r} {r} 0 {int(b - a > 180)} 1 {u:.2f} {v:.2f}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="{cap}"/>'
def grad(stops, x2=0, y2=1):
    k = uid(); return k, f'<linearGradient id="{k}" x1="0" y1="0" x2="{x2}" y2="{y2}">' + ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops) + '</linearGradient>'
def turn(deg, s, cx=186, cy=215): return f'<g transform="rotate({deg} {cx} {cy})">{s}</g>'
def edge(deg, inset, r=60):
    """Point on the rounded screen edge in a clock direction."""
    t = math.radians(deg - 90); dx, dy = math.cos(t), math.sin(t); w, h = 186 - inset, 215 - inset; lo, hi = 0, 400
    for _ in range(40):
        m = (lo + hi) / 2; x, y = abs(dx * m), abs(dy * m); q = max(x - (w - r), 0), max(y - (h - r), 0)
        inside = x <= w and y <= h and math.hypot(*q) <= r
        lo, hi = (m, hi) if inside else (lo, m)
    return 186 + dx * lo, 215 + dy * lo, dx, dy
H, M, S = 304, 48, 216  # 10:08:36

def race():
    o = [R(0, 0, 372, 430, '#08090a')]; cx, cy = 186, 208
    o.append(arc(cx, cy, 160, -132, 132, '#24262a', 12, 'butt')); o.append(arc(cx, cy, 160, 88, 132, '#e5202b', 12, 'butt'))
    for i in range(61):
        a = -132 + i * 4.4; big = i % 10 == 0; c = '#ff5a5f' if i > 50 else '#fff' if big else '#7b7f87'
        o.append(L(*pol(cx, cy, 150, a), *pol(cx, cy, 128 if big else 140, a), c, 4 if big else 2))
        if big: x, y = pol(cx, cy, 107, a); o.append(T(f'{x:.0f}', f'{y + 9:.0f}', i, 27, 'saira', c))
    a = -132 + 8 * 4.4; o.append(L(*pol(cx, cy, 84, a), *pol(cx, cy, 158, a), '#ff2e38', 7))
    o += [T(186, 236, '10:08', 80, 'sairax', '#fff'), T(186, 268, '12月25日 周五', 17, 'cjk', '#a3a7af')]
    o += [T(112, 362, '6,420', 40, 'saira'), T(112, 390, '步数', 18, 'cjk', '#8b8f97'), T(260, 362, '82%', 40, 'saira'), T(260, 390, '电量', 18, 'cjk', '#8b8f97'), L(186, 332, 186, 388, '#2c2f34', 2)]
    return o
def rings():
    o = [R(0, 0, 372, 430, '#000')]
    for r, v, a, b, bg in ((152, 290, '#ff2d6f', '#ff8a5c', '#33101b'), (122, 236, '#b6f03c', '#5fd63a', '#1f2b0e'), (92, 180, '#2fd8ff', '#3c7dff', '#0b2436')):
        k, g = grad([(0, a), (1, b)], 1, 1); o += [g, arc(186, 206, r, 0, 359.9, bg, 24), arc(186, 206, r, 0, v, f'url(#{k})', 24)]
    o += [T(186, 218, '10:08', 50, 'outfit6'), T(186, 244, '周五 25', 18, 'cjk', '#b8bac0')]
    for x, s, c in ((62, '6,420 步', '#ff6d7d'), (186, '312 千卡', '#a6e63b'), (310, '48 分钟', '#38b9ff')): o.append(T(x, 408, s, 17, 'cjk', c, 'middle', 500))
    return o
def pilot():
    o = [R(0, 0, 372, 430, '#0c0e10')]
    for i in range(60):
        x, y, dx, dy = edge(i * 6, 12); n = 24 if i % 5 == 0 else 12; o.append(L(x, y, x - dx * n, y - dy * n, '#f3f1e8' if i % 5 == 0 else '#8b8d8f', 6 if i % 5 == 0 else 2.5))
    o.append(P('M186 48l-20 -34h40z', '#f3f1e8'))
    for n, x, y in ((1, 254, 104), (2, 306, 154), (3, 316, 233), (4, 306, 306), (5, 252, 372), (6, 186, 386), (7, 120, 372), (8, 66, 306), (9, 56, 233), (10, 72, 154), (11, 120, 104)): o.append(T(x, y, n, 46 if n in (3, 6, 9) else 40, 'b612', '#f3f1e8'))
    o += [T(186, 142, '25 周五', 20, 'cjk', '#9b9da0'), T(186, 320, '82%', 20, 'b612', '#9b9da0')]
    o.append(turn(H, P('M186 112l13 22l-6 82h-14l-6 -82z', '#f3f1e8'))); o.append(turn(M, P('M186 52l10 22l-5 142h-10l-5 -142z', '#f3f1e8')))
    o += [turn(S, L(186, 258, 186, 58, '#ff8a1f', 3.5)), C(186, 215, 10, '#ff8a1f'), C(186, 215, 3.5, '#0c0e10')]
    return o
def stack():
    k, g = grad([(0, '#ff9a3c'), (.55, '#ff4d6d'), (1, '#b03bff')], .4, 1)
    return [g, R(0, 0, 372, 430, '#000'), T(172, 214, '10', 236, 'anton', '#f7f5f2'), T(172, 408, '08', 236, 'anton', f'url(#{k})'),
            f'<g transform="translate(338 215) rotate(90)">{T(0, 6, "12月25日 周五", 21, "cjk", "#b9b6b2")}</g>']
def brush():
    o = [R(0, 0, 372, 430, '#100e0c')]
    for i, c in enumerate('上午十点'): o.append(T(258, 108 + i * 88, c, 84, 'brush', '#f2e9d8'))
    for i, c in enumerate('零八分'): o.append(T(152, 152 + i * 88, c, 84, 'brush', '#f2e9d8'))
    for i, c in enumerate('十二月二十五日'): o.append(T(74, 96 + i * 32, c, 28, 'brush', '#a3988a'))
    return o + [R(52, 324, 44, 66, '#b7281f', 6), T(74, 353, '周', 26, 'brush', '#f7e9da'), T(74, 382, '五', 26, 'brush', '#f7e9da')]
def dusk():
    k, g = grad([(0, '#1b2350'), (.45, '#7d3f78'), (.72, '#f0795a'), (1, '#ffc078')])
    return [g, R(0, 0, 372, 430, f'url(#{k})'), C(262, 262, 44, '#ffe3ad'), P('M0 312C60 268 96 262 140 292S220 330 262 300S340 262 372 280V430H0z', '#8a3d63'), P('M0 352C48 322 104 318 152 340S256 372 300 344S350 324 372 330V430H0z', '#512a52'), P('M0 396C70 366 130 372 190 388S310 402 372 372V430H0z', '#27183a'),
            T(186, 158, '10:08', 112, 'outfit3', '#fff'), T(186, 196, '12月25日 周五', 24, 'cjk', '#fbe6dc')]
def panel():
    t = '#17191c'; o = [R(0, 0, 372, 430, '#000'), R(14, 14, 344, 174, t, 54), T(40, 142, '10:08', 118, 'sairax', '#fff', 'start'), T(330, 76, '周五', 25, 'cjk', '#ffb020', 'end', 600), T(330, 142, '25', 60, 'sairax', '#fff', 'end')]
    o += [R(14, 200, 166, 100, t, 28), T(34, 282, '78', 46, 'sairax', '#fff', 'start'), P('M96 256h12l7 -20l12 40l9 -26l6 6h18', 'none', 'stroke="#ff4b5c" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"'), T(34, 228, '心率', 17, 'cjk', '#ff8089', 'start')]
    o += [R(192, 200, 166, 216, t, 28), arc(275, 288, 56, 0, 359.9, '#262a2f', 14), arc(275, 288, 56, 0, 289, '#46d7a0', 14), T(275, 302, '6.4', 42, 'sairax'), T(275, 386, '千步', 19, 'cjk', '#7be3bb')]
    o += [R(14, 312, 166, 104, t, 28), T(48, 344, '电量', 17, 'cjk', '#9cc4ff', 'start'), T(48, 392, '82', 46, 'sairax', '#fff', 'start')]
    return o + [R(104 + i * 11, 360, 7, 32, '#5b9dff' if i < 4 else '#2a2f36', 3) for i in range(5)]
def lcd():
    d, g = '#1d2418', '#1d2418" opacity=".07'
    o = [R(0, 0, 372, 430, '#b4bf9b'), R(24, 122, 324, 4, d), R(24, 290, 324, 4, d)]
    o += [T(44, 98, '12-25', 46, 'dseg', d, 'start'), T(328, 98, '周五', 40, 'cjk', d, 'end', 700), T(186, 244, '88:88', 92, 'dseg', g), T(186, 244, '10:08', 92, 'dseg', d)]
    return o + [T(60, 330, '步数', 20, 'cjk', d, 'start', 600), T(60, 384, '6420', 40, 'dseg', d, 'start'), T(312, 330, '电量', 20, 'cjk', d, 'end', 600), T(312, 384, '82', 40, 'dseg', d, 'end')]
def orbit():
    o = [R(0, 0, 372, 430, '#060a16')]
    for x, y, r in ((40, 90, 1.6), (330, 60, 2), (300, 380, 1.6), (70, 370, 2), (210, 40, 1.4), (28, 240, 1.6), (346, 250, 1.4), (120, 60, 1.2)): o.append(C(x, y, r, '#8ea2d8'))
    for r in (150, 94): o.append(f'<circle cx="186" cy="215" r="{r}" fill="none" stroke="#2b3a66" stroke-width="2"/>')
    k, g = grad([(0, '#ffe29a'), (1, '#ff9d4d')]); o += [g, C(186, 215, 40, f'url(#{k})'), T(186, 223, '周五', 22, 'cjk', '#4a2408', 'middle', 600)]
    x, y = pol(186, 215, 94, H); o += [arc(186, 215, 94, 0, H, '#6f8cff', 3), C(f'{x:.1f}', f'{y:.1f}', 32, '#6f8cff'), T(f'{x:.1f}', f'{y + 13:.1f}', '10', 36, 'outfit6')]
    x, y = pol(186, 215, 150, M); return o + [arc(186, 215, 150, 0, M, '#ff7ea8', 3), C(f'{x:.1f}', f'{y:.1f}', 32, '#ff7ea8'), T(f'{x:.1f}', f'{y + 13:.1f}', '08', 36, 'outfit6', '#2a0714')]
def geo():
    o = [R(0, 0, 372, 430, '#efe6d2'), P('M0 215H186V430H0z', '#1f4e8c'), P('M186 0H372V215H186z', '#f2b134'), C(186, 215, 128, '#efe6d2'), P('M186 87A128 128 0 0 1 314 215H186z', '#d8412f')]
    for i in range(12): o.append(turn(i * 30, C(186, 104, 5, '#16181a')))
    return o + [turn(H, R(175, 134, 22, 92, '#16181a')), turn(M, R(181, 98, 10, 128, '#16181a')), C(186, 215, 20, '#16181a'), C(186, 215, 7, '#f2b134'), T(40, 398, '25', 52, 'outfit6', '#efe6d2', 'start')]
def roman():
    g = '#dcbc84'; o = [R(0, 0, 372, 430, '#0c211b')]
    for i, w in ((14, 2.5), (22, 1)): o.append(f'<rect x="{i}" y="{i}" width="{372 - 2 * i}" height="{430 - 2 * i}" rx="{68 - i}" fill="none" stroke="{g}" stroke-width="{w}"/>')
    for i in range(12):
        if i % 3: x, y, dx, dy = edge(i * 30, 34, 48); o.append(L(x, y, x - dx * 34, y - dy * 34, g, 3))
    o += [T(186, 84, 'XII', 46, 'cinzel', g), T(186, 390, 'VI', 46, 'cinzel', g), T(338, 231, 'III', 46, 'cinzel', g, 'end'), T(34, 231, 'IX', 46, 'cinzel', g, 'start'), T(186, 302, '廿五', 24, 'brush', '#a88f66')]
    leaf = lambda n, w: P(f'M186 {215 - n}C{186 + w} {215 - n * .62} {186 + w} {215 - n * .3} 189 215V244H183V215C{186 - w} {215 - n * .3} {186 - w} {215 - n * .62} 186 {215 - n}z', '#f1dcae')
    return o + [turn(H, leaf(88, 13)), turn(M, leaf(136, 10)), C(186, 215, 7, g)]
def dive():
    o = [R(0, 0, 372, 430, '#0b2f52'), R(46, 46, 280, 338, '#04111f', 46)]
    for i in range(60):
        x, y, dx, dy = edge(i * 6, 8, 62)
        if i % 5: o.append(L(x, y, x - dx * 14, y - dy * 14, '#8fb3d3', 2.5))
        elif i % 10 == 0 and i: u, v, *_ = edge(i * 6, 25, 50); o.append(T(f'{u:.0f}', f'{v + 9:.0f}', i, 26, 'chakra', '#e8f3ff'))
        else: o.append(L(x, y, x - dx * 26, y - dy * 26, '#e8f3ff', 6)) if i else o.append(P('M186 40l-16 -28h32z', '#8ff0c8'))
    for i in range(12):
        x, y, dx, dy = edge(i * 30, 74, 34); o.append(turn(i * 30, R(f'{x - 6:.1f}', f'{215 - math.hypot(x - 186, y - 215) - 14:.1f}', 12, 32, '#8ff0c8', 4)) if i % 3 == 0 else C(f'{x:.1f}', f'{y:.1f}', 9, '#8ff0c8'))
    o += [T(186, 312, '78', 34, 'chakra', '#fff'), T(186, 156, '25', 26, 'chakra', '#9fb9cf')]
    return o + [turn(H, R(178, 140, 16, 84, '#fff', 7) + R(182, 146, 8, 52, '#8ff0c8', 4)), turn(M, R(179, 92, 14, 132, '#ff7a1f', 6) + R(183, 98, 6, 84, '#ffe0c4', 3)), turn(S, L(186, 250, 186, 96, '#fff', 2.5)), C(186, 215, 9, '#fff')]
FACES = [('赛道', '数字', race), ('暮山', '数字', dusk), ('飞行', '指针', pilot), ('三环', '运动', rings), ('叠字', '数字', stack), ('墨时', '中文', brush), ('液晶', '复古', lcd), ('潜水', '指针', dive), ('面板', '运动', panel), ('几何', '指针', geo), ('轨道', '创意', orbit), ('罗马', '指针', roman)]
def draw(fn, x, y, w, bezel=5):
    k, s = uid(), w / 372; b = bezel / s
    return f'<g transform="translate({x} {y}) scale({s:.4f})"><rect x="{-b:.1f}" y="{-b:.1f}" width="{372 + 2 * b:.1f}" height="{430 + 2 * b:.1f}" rx="{68 + b:.1f}" fill="#3b3d42"/><clipPath id="{k}"><rect width="372" height="430" rx="68"/></clipPath><g clip-path="url(#{k})">' + ''.join(fn()) + '</g></g>'
