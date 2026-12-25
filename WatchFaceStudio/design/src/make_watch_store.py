"""Design of the watch-side face library. Four 372x430 screens; face pictures come from the editor's own renderer."""
import json, math, pathlib, sys
from html import escape
T = json.load(open(sys.argv[1])); o = []; B = '#5B8DFF'; S = '#A6A9B0'
def t(x, y, s, n=26, c='#fff', w=400, a='middle'): o.append(f'<text x="{x}" y="{y}" font-size="{n}" fill="{c}" font-weight="{w}" text-anchor="{a}">{escape(s)}</text>')
def face(i, x, y, w, op=1, ring=None):
    h, r = w * 430 / 372, w * 68 / 372; k = f'c{len(o)}'
    o.append(f'<clipPath id="{k}"><rect x="{x}" y="{y}" width="{w}" height="{h:.1f}" rx="{r:.1f}"/></clipPath><image href="{T[i]}" x="{x}" y="{y}" width="{w}" height="{h:.1f}" clip-path="url(#{k})" opacity="{op}"/><rect x="{x}" y="{y}" width="{w}" height="{h:.1f}" rx="{r:.1f}" fill="none" stroke="{ring or "#4A4D54"}" stroke-width="{5 if ring else 2}" opacity="{op}"/>')
def button(x, y, w, s, fill, c='#fff'): o.append(f'<rect x="{x}" y="{y}" width="{w}" height="80" rx="40" fill="{fill}"/>'); t(x + w / 2, y + 50, s, 30, c, 600)
def screen(n, title, note, fn):
    x = 60 + n * 440
    o.append(f'<g transform="translate({x} 90)"><rect x="-11" y="-11" width="394" height="452" rx="79" fill="#2A2D32"/><clipPath id="s{n}"><rect width="372" height="430" rx="68"/></clipPath><g clip-path="url(#s{n})"><rect width="372" height="430" fill="#000"/>'); fn(); o.append('</g>')
    t(186, 500, title, 24, '#17191D', 600); [t(186, 536 + i * 28, l, 18, '#626872') for i, l in enumerate(note)]; o.append('</g>')
def library():
    face(0, -150, 92, 190, .45); face(2, 332, 92, 190, .45); face(1, 82, 54, 208, 1, B)
    t(186, 338, '经典指针', 32, '#fff', 600); t(186, 376, '正在使用', 24, B)
    for i in range(4): o.append(f'<circle cx="{153 + i * 22}" cy="402" r="{5 if i == 1 else 4}" fill="{"#fff" if i == 1 else "#5A5D64"}"/>')
def detail():
    face(2, 126, 24, 120); t(186, 202, '大字', 32, '#fff', 600); button(36, 222, 300, '使用', '#2F66E8'); button(66, 312, 240, '删除', '#24262B', '#FF9A8F')
def receive():
    face(3, 111, 74, 150, .9); r = 128
    o.append(f'<circle cx="186" cy="161" r="{r}" fill="none" stroke="#24262B" stroke-width="10"/><path d="M186 {161 - r}A{r} {r} 0 1 1 {186 + r * math.sin(math.radians(223)):.1f} {161 - r * math.cos(math.radians(223)):.1f}" fill="none" stroke="{B}" stroke-width="10" stroke-linecap="round"/>')
    t(186, 340, '正在接收“照片”', 28, '#fff', 600); t(186, 380, '62%', 28, S)
def empty():
    o.append(f'<g fill="none" stroke="{B}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><rect x="146" y="70" width="80" height="92" rx="24"/><path d="M186 94v40M170 119l16 16l16 -16"/></g>')
    t(186, 214, '还没有表盘', 34, '#fff', 600); t(186, 256, '在电脑的设计器里', 26, S); t(186, 290, '点“传到手表”', 26, S); button(76, 320, 220, '开始接收', '#2F66E8')
screen(0, '1 表盘库', ['左右滑动挑选，点一下查看', '蓝框是正在使用的'], library); screen(1, '2 表盘详情', ['点“使用”马上换上', '删除前会再问一次'], detail)
screen(2, '3 接收新表盘', ['电脑或手机传过来', '断开后可以重新接收'], receive); screen(3, '4 第一次打开', ['没有表盘时显示'], empty)
p = pathlib.Path(__file__).resolve().parent.parent / '手表表盘库-v1.svg'
p.write_text('<svg xmlns="http://www.w3.org/2000/svg" width="1812" height="680" viewBox="0 0 1812 680"><style>text{font-family:"Noto Sans SC","Microsoft YaHei",sans-serif}</style><rect width="1812" height="680" fill="#F3F4F6"/>' + '\n'.join(o) + '</svg>', 'utf-8')
