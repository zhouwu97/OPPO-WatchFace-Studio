"""Write the template faces:  python make_templates.py   (each becomes templates/<name>/face.json)"""
import json, pathlib
OUT = pathlib.Path(__file__).resolve().parents[2] / 'templates'
FONTS = {'saira': 'SairaCondensed-SemiBold', 'sairax': 'SairaExtraCondensed-Bold', 'outfit': 'Outfit-Light', 'outfitb': 'Outfit-SemiBold', 'dseg': 'DSEG7Classic-Bold', 'chakra': 'ChakraPetch-SemiBold', 'anton': 'Anton-Regular', 'brush': 'MaShanZheng-Regular', 'b612': 'B612-Bold', 'cinzel': 'Cinzel-Medium', 'label': 'Roboto-Medium'}
n = 0


def L(name, type_, x=186, y=215, size=0, color='$text', low='same', **k):
    global n; n += 1
    k = {a: b for a, b in k.items() if b is not None}
    return {'id': f'l{n}', 'name': name, 'type': type_, 'x': x, 'y': y, 'size': size, 'color': color, 'effect': k.pop('effect', 'none'), 'low': low if isinstance(low, dict) else {'mode': low}, **k}


def text(name, x, y, size, font, color='$text', **k): return L(name, 'text', x, y, size, color, font=font, align=k.pop('align', 'center'), **k)
def time(x, y, size, font, color='$text', fmt='HH:mm', name='时间', **k): return text(name, x, y, size, font, color, bind='time.now', format=fmt, **k)
def date(x, y, size=20, color='$muted', fmt='M月d日 EEE', name='日期', font='label', **k): return text(name, x, y, size, font, color, bind='time.now', format=fmt, **k)
def tap(what, x, y, w, h): return {'open': what, 'area': [x, y, w, h]}
def steps(x, y, size, font, color='$text', caption=None, fmt='{value:,}', w=112, h=72, **k): return text('步数', x, y, size, font, color, bind='activity.steps', format=fmt, empty='--', caption=caption, tap=tap('dailyActivity', x - w // 2, y - size, w, h), **k)
def heart(x, y, size, font, color='$text', caption=None, **k): return text('心率', x, y, size, font, color, bind='heart.last', format='{value}', empty='--', caption=caption, tap=tap('heartRate', x - 50, y - size, 100, 72), **k)
def battery(x, y, size, font, color='$text', caption=None, fmt='{value}%', **k): return text('电量', x, y, size, font, color, bind='battery.percent', format=fmt, empty='--', caption=caption, **k)
def path(name, d, color, vw=372, vh=430, x=0, y=0, **k): return L(name, 'shape', x, y, 0, color, shape='path', d=d, vw=vw, vh=vh, w=vw, h=vh, **k)
def rect(name, x, y, w, h, color, radius=0, **k): return L(name, 'shape', x, y, 0, color, shape='rect', w=w, h=h, radius=radius, **k)
def oval(name, cx, cy, r, color, **k): return L(name, 'shape', cx - r, cy - r, 0, color, shape='ellipse', w=2 * r, h=2 * r, **k)


def race():
    return dict(bg='#08090A', accent='#FF2E38', accent2='#FF7A1A', accent3='#FFD23C', text='#FFFFFF', muted='#A3A7AF', line='#26282C'), [
        L('弧线', 'arc', 186, 208, 160, '$line', **{'from': -132, 'to': 132}, thickness=12, cap='butt', bind=None),
        L('红区', 'arc', 186, 208, 160, '$accent', **{'from': 88, 'to': 132}, thickness=12, cap='butt', bind=None),
        L('刻度', 'dial', 186, 208, 150, '#7B7F87', **{'from': -132, 'to': 132}, count=60, length=10, majorEvery=10, majorLength=22, thickness=2, majorThickness=4, majorColor='$text', hotFrom=51, hotColor='$accent', bind=None),
        L('刻度数字', 'numerals', 186, 208, 107, '$text', **{'from': -132, 'to': 132}, labels=['0', '10', '20', '30', '40', '50', '60'], font='saira', textSize=27, hotFrom=6, hotColor='$accent'),
        L('秒针', 'pointer', 186, 208, 158, '$accent', **{'from': -132, 'to': 132}, inner=84, thickness=7, bind='time.second', max=60),
        time(186, 236, 80, 'sairax'), date(186, 268, 18),
        steps(112, 362, 40, 'saira', caption='步数'), battery(260, 362, 40, 'saira', caption='电量'),
        rect('分隔线', 185, 334, 2, 56, '$line', low='hide')]


def dusk():
    return dict(bg='#1B2350', accent='#F0795A', accent2='#7D3F78', accent3='#FFC078', text='#FFFFFF', muted='#FBE6DC', line='#27183A', card='#512A52', sun='#FFE3AD'), [
        rect('天空', 0, 0, 372, 430, '$bg', gradient=['$bg', '$accent2', '$accent', '$accent3']),
        oval('太阳', 262, 262, 44, '$sun'),
        path('远山', 'M0 50C60 6 96 0 140 30C184 60 220 68 262 38C303 8 340 0 372 18L372 168L0 168Z', '$accent2', vh=168, y=262),
        path('中山', 'M0 36C48 6 104 2 152 24C200 46 256 56 300 28C335 6 350 8 372 14L372 114L0 114Z', '$card', vh=114, y=316),
        path('近山', 'M0 28C70 -2 130 4 190 20C250 36 310 34 372 4L372 62L0 62Z', '$line', vh=62, y=368),
        time(186, 158, 112, 'outfit'), date(186, 196, 24)]


def pilot():
    return dict(bg='#0C0E10', accent='#FF8A1F', accent2='#8FE3C0', accent3='#F2B134', text='#F3F1E8', muted='#9B9DA0', line='#8B8D8F'), [
        L('刻度', 'dial', 186, 215, 170, '$line', screen=True, inset=12, radius=58, count=60, length=12, majorEvery=5, majorLength=24, thickness=2.5, majorThickness=6, majorColor='$text', bind=None),
        path('十二点标记', 'M0 0L42 0L21 36Z', '$text', vw=42, vh=36, x=165, y=13),
        L('数字', 'numerals', 186, 215, 130, '$text', screen=True, inset=60, radius=70, labels=['', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'], font='b612', textSize=42),
        date(186, 146, 20, fmt='d EEE'), battery(186, 318, 20, 'b612', '$muted', low='hide'),
        L('指针', 'hands', 186, 215, 162, '$text', style='pilot', secondColor='$accent', showSecond=True, bind='time.hands')]


def rings():
    r = lambda name, size, bind, top, colors, off: L(name, 'arc', 186, 206, size, off, thickness=24, bind=bind, max=top, activeColor=colors[0], gradient=colors, gradientAngle=45)
    return dict(bg='#000000', accent='#FF2D6F', accent2='#A6E63B', accent3='#38B9FF', text='#FFFFFF', muted='#B8BAC0', line='#1E2024'), [
        r('步数环', 152, 'activity.steps', 8000, ['$accent', '#FF8A5C'], '#33101B'), r('电量环', 122, 'battery.percent', 100, ['$accent2', '#5FD63A'], '#1F2B0E'), r('心率环', 92, 'heart.last', 180, ['$accent3', '#3C7DFF'], '#0B2436'),
        time(186, 216, 50, 'outfitb', low={'mode': 'override', 'size': 104, 'y': 246}), date(186, 244, 18, fmt='EEE d'),
        steps(72, 406, 20, 'label', '$accent', fmt='{value:,} 步', w=110, h=56), battery(192, 406, 20, 'label', '$accent2', fmt='电 {value}%'), text('心率', 304, 406, 20, 'label', '$accent3', bind='heart.last', format='心 {value}', empty='心 --', tap=tap('heartRate', 250, 366, 108, 60))]


def stack():
    return dict(bg='#000000', accent='#FF4D6D', accent2='#FF9A3C', accent3='#B03BFF', text='#F7F5F2', muted='#B9B6B2', line='#2A2A2C'), [
        time(172, 210, 232, 'anton', fmt='HH', name='小时', low={'mode': 'override', 'size': 186, 'x': 186, 'y': 204}),
        time(172, 408, 232, 'anton', '$accent', fmt='mm', name='分钟', gradient=['$accent2', '$accent', '$accent3'], gradientAngle=12, low={'mode': 'override', 'size': 186, 'x': 186, 'y': 374}),
        date(338, 222, 21, rotate=90)]


def brush():
    return dict(bg='#100E0C', accent='#B7281F', accent2='#D9A441', accent3='#6F8F7A', text='#F2E9D8', muted='#A3988A', line='#3A342C'), [
        time(258, 34, 84, 'brush', fmt='ah点', name='时', cn=True, vertical=True, h=360), time(152, 78, 84, 'brush', fmt='mm分', name='分', cn=True, vertical=True, h=316),
        date(74, 66, 28, fmt='M月d日', font='brush', cn=True, vertical=True, h=244),
        rect('印章', 52, 324, 44, 66, '$accent', 6, low='hide'), date(74, 329, 27, '$text', fmt='EEE', name='星期', font='brush', vertical=True, h=60),
        time(186, 250, 120, 'brush', name='轻智能时间', low='only')]


def lcd():
    s = dict(low='hide')
    return dict(bg='#B4BF9B', accent='#1D2418', accent2='#5A6B3C', accent3='#8C3B2A', text='#1D2418', muted='#1D2418', line='#1D2418'), [
        rect('上横线', 24, 122, 324, 4, '$line'), rect('下横线', 24, 290, 324, 4, '$line'),
        date(44, 98, 46, '$text', fmt='MM-dd', font='dseg', align='left'), date(328, 96, 38, '$text', fmt='EEE', name='星期', align='right'),
        text('底影', 186, 244, 92, 'dseg', '$text', text='88:88', opacity=.07), time(186, 244, 92, 'dseg'),
        text('步数字样', 60, 330, 20, 'label', '$text', text='步数', align='left', **s), text('步数', 60, 384, 40, 'dseg', bind='activity.steps', format='{value}', empty='----', align='left', tap=tap('dailyActivity', 44, 306, 140, 88)),
        text('电量字样', 312, 330, 20, 'label', '$text', text='电量', align='right', **s), battery(312, 384, 40, 'dseg', fmt='{value}', align='right')]


def dive():
    return dict(bg='#0B2F52', accent='#FF7A1F', accent2='#8FF0C8', accent3='#FFE0C4', text='#FFFFFF', muted='#9FB9CF', line='#8FB3D3', card='#04111F'), [
        rect('表盘底', 46, 46, 280, 338, '$card', 46),
        L('外圈刻度', 'dial', 186, 215, 170, '$line', screen=True, inset=8, radius=62, count=60, length=14, majorEvery=5, majorLength=26, thickness=2.5, majorThickness=6, majorColor='$text', skip=10, bind=None),
        path('十二点标记', 'M0 0L32 0L16 28Z', '$accent2', vw=32, vh=28, x=170, y=12),
        L('外圈数字', 'numerals', 186, 215, 160, '$text', screen=True, inset=25, radius=50, labels=['', '10', '20', '30', '40', '50'], font='chakra', textSize=26),
        L('夜光点', 'dial', 186, 215, 120, '$accent2', screen=True, inset=74, radius=34, count=12, majorEvery=0, skip=3, dot=9, bind=None),
        *[rect(f'{h}点夜光', x, y, w, k, '$accent2', 4) for h, x, y, w, k in ((12, 180, 60, 12, 32), (3, 282, 209, 32, 12), (6, 180, 338, 12, 32), (9, 58, 209, 32, 12))],
        heart(186, 318, 34, 'chakra'), date(186, 150, 26, fmt='d', font='chakra'),
        L('指针', 'hands', 186, 215, 146, '$text', style='lume', minuteColor='$accent', insertColor='$accent2', secondColor='$text', showSecond=True, bind='time.hands')]


def panel():
    return dict(bg='#000000', accent='#46D7A0', accent2='#FF4B5C', accent3='#5B9DFF', text='#FFFFFF', muted='#9EA1A8', line='#2A2F36', card='#17191C', warm='#FFB020'), [
        rect('时间底板', 14, 14, 344, 174, '$card', 54, low={'mode': 'override', 'y': 128}), time(40, 142, 118, 'sairax', align='left', low={'mode': 'override', 'x': 186, 'y': 256, 'align': 'center'}), date(330, 76, 25, '$warm', fmt='EEE', name='星期', align='right'), date(330, 142, 60, '$text', fmt='d', font='sairax', align='right'),
        rect('心率底板', 14, 200, 166, 100, '$card', 28, low='hide'), text('心率字样', 36, 232, 18, 'label', '$accent2', text='心率', align='left', low='hide'), text('心率', 36, 284, 48, 'sairax', bind='heart.last', format='{value}', empty='--', align='left', tap=tap('heartRate', 14, 200, 166, 100)),
        path('心跳线', 'M0 20L12 20L19 0L31 40L40 14L46 20L64 20', '$accent2', vw=64, vh=40, x=100, y=242, stroke=4, low='hide'),
        rect('步数底板', 192, 200, 166, 216, '$card', 28, low='hide'), L('步数环', 'arc', 275, 288, 56, '$line', thickness=14, bind='activity.steps', max=8000, activeColor='$accent'),
        steps(275, 302, 42, 'sairax', fmt='{value:k}', w=166, h=200), text('千步', 275, 388, 20, 'label', '$accent', text='千步', low='hide'),
        rect('电量底板', 14, 312, 166, 104, '$card', 28, low='hide'), text('电量字样', 48, 346, 18, 'label', '$accent3', text='电量', align='left', low='hide'), battery(48, 394, 46, 'sairax', fmt='{value}', align='left'),
        L('电量格', 'bar', 108, 361, 0, '$line', w=52, h=32, count=5, gap=4, radius=3, bind='battery.percent', max=100, activeColor='$accent3')]


def geo():
    return dict(bg='#EFE6D2', accent='#D8412F', accent2='#F2B134', accent3='#1F4E8C', text='#16181A', muted='#EFE6D2', line='#16181A'), [
        rect('左下色块', 0, 215, 186, 215, '$accent3'), rect('右上色块', 186, 0, 186, 215, '$accent2'), oval('圆盘', 186, 215, 128, '$bg'),
        path('四分之一圆', 'M0 0C70.7 0 128 57.3 128 128L0 128Z', '$accent', vw=128, vh=128, x=186, y=87),
        L('圆点刻度', 'dial', 186, 215, 111, '$line', count=12, majorEvery=0, dot=5, bind=None), date(40, 398, 52, '$bg', fmt='d', font='outfitb', align='left'),
        L('指针', 'hands', 186, 215, 130, '$text', style='block', secondColor='$accent2', showSecond=False, bind='time.hands')]


def orbit():
    star = [(40, 90, 1.6), (330, 60, 2), (300, 380, 1.6), (70, 370, 2), (210, 40, 1.4), (28, 240, 1.6), (346, 250, 1.4), (120, 60, 1.2)]
    return dict(bg='#060A16', accent='#FF7EA8', accent2='#6F8CFF', accent3='#FFC46B', text='#FFFFFF', muted='#8EA2D8', line='#2B3A66'), [
        path('星星', ''.join(f'M{x - r} {y}C{x - r} {y - r * 1.3:.1f} {x + r} {y - r * 1.3:.1f} {x + r} {y}C{x + r} {y + r * 1.3:.1f} {x - r} {y + r * 1.3:.1f} {x - r} {y}Z' for x, y, r in star), '$muted'),
        L('分钟轨道', 'arc', 186, 215, 150, '$line', thickness=2, bind=None), L('小时轨道', 'arc', 186, 215, 94, '$line', thickness=2, bind=None),
        L('小时轨迹', 'arc', 186, 215, 94, 'none', thickness=3, bind='time.hour', max=12, activeColor='$accent2'), L('分钟轨迹', 'arc', 186, 215, 150, 'none', thickness=3, bind='time.minute', max=60, activeColor='$accent'),
        oval('太阳', 186, 215, 40, '$accent3', gradient=['#FFE29A', '#FF9D4D'], low='hide'), date(186, 223, 22, '#4A2408', fmt='EEE', name='星期'),
        L('小时', 'pointer', 186, 215, 94, '$accent2', dot=32, format='H', font='outfitb', textSize=36, textColor='$text', bind='time.hour', max=12),
        L('分钟', 'pointer', 186, 215, 150, '$accent', dot=32, format='mm', font='outfitb', textSize=36, textColor='#2A0714', bind='time.minute', max=60),
        time(186, 232, 52, 'outfitb', name='轻智能时间', low='only')]


def roman():
    return dict(bg='#0C211B', accent='#DCBC84', accent2='#A88F66', accent3='#7FB69A', text='#F1DCAE', muted='#A88F66', line='#DCBC84'), [
        rect('外框', 14, 14, 344, 402, '$line', 54, stroke=2.5), rect('内框', 22, 22, 328, 386, '$line', 46, stroke=1),
        L('刻度', 'dial', 186, 215, 150, '$line', screen=True, inset=34, radius=48, count=12, majorEvery=0, length=34, thickness=3, skip=3, bind=None),
        text('XII', 186, 84, 46, 'cinzel', '$accent', text='XII'), text('VI', 186, 390, 46, 'cinzel', '$accent', text='VI'), text('III', 338, 231, 46, 'cinzel', '$accent', text='III', align='right'), text('IX', 34, 231, 46, 'cinzel', '$accent', text='IX', align='left'),
        date(186, 306, 26, fmt='d', font='brush', cn=True),
        L('指针', 'hands', 186, 215, 160, '$text', style='leaf', secondColor='$accent', showSecond=False, bind='time.hands')]


def photo():
    return dict(bg='#15181D', accent='#FFFFFF', accent2='#FFB020', accent3='#5B9DFF', text='#FFFFFF', muted='#E6E8EC', line='#5A5F68'), [time(186, 330, 112, 'outfit'), date(186, 372, 24, '$muted')]


def blank(): return dict(bg='#000000', accent='#FF7A1A', accent2='#46D7A0', accent3='#5B9DFF', text='#FFFFFF', muted='#9EA1A8', line='#34373D'), []


FACES = [('01-race', '赛道', '数字', race), ('02-dusk', '暮山', '数字', dusk), ('03-pilot', '飞行', '指针', pilot), ('04-rings', '三环', '运动', rings), ('05-stack', '叠字', '数字', stack), ('06-brush', '墨时', '中文', brush),
         ('07-lcd', '液晶', '复古', lcd), ('08-dive', '潜水', '指针', dive), ('09-panel', '面板', '运动', panel), ('10-geo', '几何', '指针', geo), ('11-orbit', '轨道', '创意', orbit), ('12-roman', '罗马', '指针', roman),
         ('blank', '新表盘', '', blank), ('photo', '照片表盘', '', photo)]


def main():
    global n
    for folder, name, tag, make in FACES:
        n = 0; theme, layers = make(); used = {l['font'] for l in layers if 'font' in l} | {'label'}
        face = {'schemaVersion': 1, 'id': '', 'name': name, 'author': '', 'package': '', 'model': 'OW20W2', 'build': 0, 'tag': tag, 'canvas': {'width': 372, 'height': 430, 'cornerRadius': 68, 'safeInset': 20},
                'theme': {'card': '#17191C', **theme}, 'fonts': {k: f'fonts/{FONTS[k]}.ttf' for k in FONTS if k in used}, 'background': {'type': 'color', 'color': '$bg', 'dim': 0}, 'layers': layers}
        (OUT / folder).mkdir(exist_ok=True); (OUT / folder / 'face.json').write_text(json.dumps(face, ensure_ascii=False, indent=1), 'utf-8')
    print(len(FACES), 'templates')


if __name__ == '__main__': main()
