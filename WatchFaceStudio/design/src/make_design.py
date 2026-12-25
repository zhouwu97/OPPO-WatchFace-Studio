"""Draw the editor design as SVG. The watch preview is drawn from examples/orange-tick/face.json."""
import json, math, base64, pathlib
from html import escape
HERE=pathlib.Path(__file__).resolve().parent; ROOT=HERE.parents[1]
EX=ROOT/'examples/orange-tick'; FACE=json.loads((EX/'face.json').read_text('utf-8'))
MOCK={'time.second':36,'battery.percent':82,'heart.last':78,'activity.steps':'6,420'}
INK,SUB,LINE,PANEL,STAGE,BLUE,SOFT='#17191D','#626872','#DCDFE4','#FFFFFF','#E9EBEE','#1F5EFF','#F3F4F6'
OK,WARN='#157347','#9A5B00'
out=[]
def add(s):out.append(s)
def rect(x,y,w,h,fill='none',r=0,stroke=None,sw=1,extra=''):
    add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"'+(f' stroke="{stroke}" stroke-width="{sw}"' if stroke else '')+f' {extra}/>')
def text(x,y,s,size=14,fill=INK,w=400,anchor='start',cls='ui',extra=''):
    add(f'<text x="{x}" y="{y}" class="{cls}" font-size="{size}" font-weight="{w}" fill="{fill}" text-anchor="{anchor}" {extra}>{escape(str(s))}</text>')
def path(d,stroke=INK,sw=1.6,fill='none',extra=''):
    add(f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" {extra}/>')
def col(v):return FACE['theme'][v[1:]] if v.startswith('$') else v

def ring_points(inset,r,n):
    # Walk the rounded rectangle clockwise from top centre; return point + inward normal.
    W,H=FACE['canvas']['width'],FACE['canvas']['height']; x0,y0,x1,y1=inset,inset,W-inset,H-inset
    q=math.pi*r/2; a=(x1-x0)/2-r; b=y1-y0-2*r; c=x1-x0-2*r
    segs=[('l',a,(W/2,y0),(1,0)),('c',q,(x1-r,y0+r),-90),('l',b,(x1,y0+r),(0,1)),('c',q,(x1-r,y1-r),0),('l',c,(x1-r,y1),(-1,0)),('c',q,(x0+r,y1-r),90),('l',b,(x0,y1-r),(0,-1)),('c',q,(x0+r,y0+r),180),('l',a,(x0+r,y0),(1,0))]
    total=sum(s[1] for s in segs)
    for i in range(n):
        d=total*i/n
        for kind,L,p,v in segs:
            if d<=L:break
            d-=L
        if kind=='l': yield p[0]+v[0]*d,p[1]+v[1]*d,-v[1],v[0]
        else:
            t=math.radians(v+90*d/L); yield p[0]+r*math.cos(t),p[1]+r*math.sin(t),-math.cos(t),-math.sin(t)

def value(l,bind):
    if bind=='time.now':return {'HH:mm':'15:08','M月d日 EEE':'12月25日 周五'}[l['format']]
    return l.get('format','{value}').replace('{value}',str(MOCK[bind]))
def resolve(l,low):
    l=dict(l); o=l.pop('low',{'mode':'same'})
    if low:
        if o['mode']=='hide':return None
        if o['mode']=='override':l.update({k:v for k,v in o.items() if k!='mode'})
    return l
def face(x,y,scale,low=False,uid='f'):
    c=FACE['canvas']
    add(f'<g id="{uid}" transform="translate({x} {y}) scale({scale})">')
    rect(-9,-9,c['width']+18,c['height']+18,'#2A2D32',c['cornerRadius']+9)
    rect(0,0,c['width'],c['height'],col('$bg'),c['cornerRadius'])
    for raw in FACE['layers']:
        l=resolve(raw,low)
        if not l:continue
        add(f'<g id="{uid}-{l["id"]}">')
        if l['type']=='tickRing':
            for i,(px,py,nx,ny) in enumerate(ring_points(l['inset'],l['radius'],l['count'])):
                n=l['majorLength'] if i%l['majorEvery']==0 else l['length']
                on=l['bind'] and i<=MOCK[l['bind']]
                add(f'<line x1="{px:.1f}" y1="{py:.1f}" x2="{px+nx*n:.1f}" y2="{py+ny*n:.1f}" stroke="{col(l["activeColor"] if on else l["color"])}" stroke-width="{l["thickness"]}"/>')
        else:
            an={'left':'start','center':'middle','right':'end'}[l['align']]
            text(l['x'],l['y'],value(l,l['bind']),l['size'],col(l['color']),700 if l['font']=='digits' else 500,an,l['font'])
            if 'caption' in l:text(l['x'],l['y']+32,l['caption'],20,col('$muted'),400,an,'label')
        add('</g>')
    add('</g>')

def button(x,y,w,label,primary=False,h=36):
    rect(x,y,w,h,BLUE if primary else PANEL,8,None if primary else LINE)
    text(x+w/2,y+h/2+5,label,14,'#FFFFFF' if primary else INK,500,'middle')
def segmented(x,y,labels,active,w,h=34):
    rect(x,y,w*len(labels),h,SOFT,8,LINE)
    for i,s in enumerate(labels):
        if i==active:rect(x+i*w+2,y+2,w-4,h-4,PANEL,6,'#C5CAD2')
        text(x+i*w+w/2,y+h/2+5,s,14,INK if i==active else SUB,600 if i==active else 400,'middle')
def field(x,y,w,label,val,unit=''):
    text(x,y,label,13,SUB); rect(x,y+8,w,34,PANEL,7,'#C5CAD2'); text(x+11,y+30,val,14)
    if unit:text(x+w-11,y+30,unit,13,SUB,400,'end')
def chevron(x,y):path(f'M{x} {y}l4 4l4 -4',SUB)
def dot(x,y,c):add(f'<circle cx="{x}" cy="{y}" r="4" fill="{c}"/>')

def frame(pro,name=None):
    rect(0,0,1440,900,STAGE); rect(0,0,1440,56,PANEL); rect(0,55,1440,1,LINE)
    path('M26 21l-7 7l7 7'); text(38,33,'我的表盘',14,SUB); text(114,33,name or FACE['name'],16,INK,600); text(158,33,'已自动保存',13,SUB)
    segmented(632,11,['简易','专业'],1 if pro else 0,88)
    dot(1041,28,OK); text(1052,33,'OW20W2 已连接',13,INK)
    button(1166,10,118,'在手表上预览'); button(1294,10,126,'安装到手表',True)
    rect(0,56,264,844,PANEL); rect(263,56,1,844,LINE); rect(1136,56,304,844,PANEL); rect(1136,56,1,844,LINE)
def bottom(slider,label):
    rect(264,844,872,56,PANEL); rect(264,844,872,1,LINE)
    path('M296 866h10a6 6 0 0 1 0 12h-6M296 866l5 -5M296 866l5 5'); path('M348 866h-10a6 6 0 0 0 0 12h6M348 866l-5 -5M348 866l-5 5')
    rect(368,860,1,24,LINE); text(386,877,'模拟时间',13,SUB)
    rect(450,870,190,4,'#C5CAD2',2); rect(450,870,slider,4,BLUE,2); add(f'<circle cx="{450+slider}" cy="872" r="8" fill="#fff" stroke="{BLUE}" stroke-width="2"/>')
    text(656,877,'15:08:36',13); rect(738,860,1,24,LINE); text(756,877,'数据',13,SUB)
    segmented(796,857,['正常','无数据','极长'],0,62,30); text(1112,877,label,13,SUB,400,'end')

def simple_left(active=1):
    for i,s in enumerate(['模板','组件','素材']):
        text(44+i*88,88,s,14,INK if i==active else SUB,600 if i==active else 400,'middle')
    rect(0,103,263,1,LINE); rect(20+active*88,101,48,3,BLUE,1)
    text(20,132,'拖到表盘上，或点一下添加',13,SUB)
    tiles=[('时间','15:08','digits',38),('指针',None,None,0),('日期','25 周五','label',22),('电量','82%','digits',34),('步数','6,420','digits',34),('心率','78','digits',38),('刻度环',None,None,0),('图片',None,None,0),('视频',None,None,0),('动效',None,None,0)]
    for i,(n,v,cls,sz) in enumerate(tiles):
        x=20+(i%2)*116; y=146+(i//2)*100; rect(x,y,108,68,'#0B0B0C',12); cx,cy=x+54,y+34
        if v:text(cx,cy+sz*.36,v,sz,'#F4F4F2' if n!='时间' else '#FF7A1A',700,'middle',cls)
        elif n=='指针':
            add(f'<circle cx="{cx}" cy="{cy}" r="28" fill="none" stroke="#3A3A3C" stroke-width="2"/>'); path(f'M{cx} {cy}L{cx-12} {cy-10}','#F4F4F2',4); path(f'M{cx} {cy}L{cx+18} {cy-14}','#F4F4F2',3); path(f'M{cx} {cy}L{cx-6} {cy+24}','#FF7A1A',1.5)
        elif n=='刻度环':
            for k in range(30):
                t=math.radians(k*12-90); add(f'<line x1="{cx+24*math.cos(t):.1f}" y1="{cy+24*math.sin(t):.1f}" x2="{cx+31*math.cos(t):.1f}" y2="{cy+31*math.sin(t):.1f}" stroke="{"#FF7A1A" if k<18 else "#4A4A4E"}" stroke-width="2.5"/>')
        elif n=='视频':
            rect(cx-27,cy-19,54,38,'none',7,'#F4F4F2',2); path(f'M{cx-6} {cy-9}l14 9l-14 9z','#FF7A1A',2,'#FF7A1A')
        elif n=='动效':
            for k,o in enumerate((.3,.6,1)):add(f'<circle cx="{cx-20+k*20}" cy="{cy+8-k*8}" r="{4+k*2}" fill="#FF7A1A" opacity="{o}"/>')
        else:
            path(f'M{cx-26} {cy+18}l15 -20l11 13l9 -9l17 16z','#F4F4F2',2); add(f'<circle cx="{cx+13}" cy="{cy-14}" r="5" fill="#F4F4F2"/>')
        text(cx,y+87,n,13,INK,400,'middle')
    rect(20,650,223,1,LINE); text(20,680,'整体换色',14,INK,600); text(20,702,'所有跟随主题的组件一起变',13,SUB)
    for i,(a,b) in enumerate([('#FF7A1A','#F4F4F2'),('#70F6CD','#F5F7FF'),('#4DA3FF','#F4F4F2'),('#FF5468','#FFE9E2'),('#E8E8E8','#9A9AA0')]):
        x=20+i*46; rect(x,718,38,38,'#0B0B0C',10,BLUE if i==0 else None,2.5); add(f'<circle cx="{x+14}" cy="737" r="6" fill="{a}"/><circle cx="{x+26}" cy="737" r="4" fill="{b}"/>')
    button(20,784,223,'用一句话让 AI 起稿'); text(131,842,'生成后每个组件都能再改',13,SUB,400,'middle')
def simple():
    frame(False); simple_left()
    segmented(580,72,['全智能','轻智能'],0,120)
    s=1.6; fx,fy=700-186*s,128; face(fx,fy,s,False,'watch-full')
    # selected layer
    bx,by,bw,bh=fx+42*s,fy+154*s,288*s,106*s
    add(f'<line x1="700" y1="{fy}" x2="700" y2="{fy+430*s}" stroke="#FF3EA5" stroke-width="1.5" stroke-dasharray="5 4"/>')
    rect(bx,by,bw,bh,'none',0,'#5C8BFF',2)
    for hx in(bx,bx+bw):
        for hy in(by,by+bh):rect(hx-5,hy-5,10,10,'#fff',2,BLUE,2)
    rect(bx,by-27,46,22,BLUE,5); text(bx+23,by-11,'时间',13,'#fff',500,'middle')
    rect(704,fy+430*s-60,66,22,'#C2136F',5); text(737,fy+430*s-44,'左右居中',13,'#fff',500,'middle')
    bottom(114,'缩放 160%')
    X=1156; text(X,90,'时间',18,INK,600); path('M1404 80l12 12M1416 80l-12 12',SUB)
    text(X,126,'样式',13,SUB)
    for i,(cls,w) in enumerate([('digits',700),('label',500),('serif',400)]):
        x=X+i*90; rect(x,136,82,54,'#0B0B0C',9,BLUE if i==0 else None,2.5); text(x+41,171,'15:08',26,'#FF7A1A',w,'middle',cls)
    text(X,222,'时间制',13,SUB); segmented(X,232,['24 小时','12 小时'],0,131)
    text(X,298,'颜色',13,SUB); text(1418,298,'跟随主题',13,BLUE,500,'end')
    for i,c in enumerate(['#FF7A1A','#F4F4F2','#9A9AA0','#70F6CD','#4DA3FF']):
        rect(X+i*45,308,36,36,c,18,'#C5CAD2'); 
        if i==0:rect(X-4,304,44,44,'none',22,BLUE,2.5)
    rect(X+5*45,308,36,36,PANEL,18,'#C5CAD2'); path(f'M{X+243} 320v12M{X+237} 326h12',SUB)
    text(X,382,'大小',13,SUB); text(1418,382,'126',13,INK,400,'end'); rect(X,400,262,4,'#C5CAD2',2); rect(X,400,188,4,BLUE,2); add(f'<circle cx="{X+188}" cy="402" r="9" fill="#fff" stroke="{BLUE}" stroke-width="2"/>')
    text(X,444,'放在哪',13,SUB)
    for r in range(3):
        for c in range(3):
            on=(r,c)==(1,1); rect(X+c*36,454+r*32,32,28,BLUE if on else SOFT,5,None if on else LINE); add(f'<circle cx="{X+c*36+16}" cy="{468+r*32}" r="3" fill="{"#fff" if on else "#8A909A"}"/>')
    text(X+124,474,'点格子快速对齐，',13,SUB); text(X+124,494,'方向键每次移 1 格，',13,SUB); text(X+124,514,'按住 Shift 移 10 格',13,SUB)
    text(X,586,'点一下打开',13,SUB); rect(X,596,262,36,PANEL,7,'#C5CAD2'); text(X+12,619,'不打开',14); chevron(X+240,612)
    rect(1137,656,303,1,LINE); text(X,688,'安装前检查',14,INK,600)
    for i,(c,a,b) in enumerate([(OK,'文字都在屏幕内',''),(OK,'点击区域够大',''),(WARN,'心率、电量不会出现在轻智能','查看')]):
        dot(X+5,713+i*30,c); text(X+18,718+i*30,a,13); 
        if b:text(1418,718+i*30,b,13,BLUE,500,'end')

def pro():
    frame(True)
    for i,s in enumerate(['图层','组件','素材']):text(44+i*88,88,s,14,INK if i==0 else SUB,600 if i==0 else 400,'middle')
    rect(0,103,263,1,LINE); rect(20,101,48,3,BLUE,1)
    state={'steps':('单独调整',WARN),'heart':('已隐藏',SUB),'time':('转成图片数字',WARN),'date':('单独调整',WARN),'battery':('已隐藏',SUB),'ring':('变成静态背景',OK)}
    for i,l in enumerate(reversed(FACE['layers'])):
        y=116+i*58; hide=l['low']['mode']=='hide'
        if l['id']=='steps':rect(8,y,247,52,'#E8EFFF',8)
        for a in(0,1):
            for b in(0,1,2):add(f'<circle cx="{22+a*5}" cy="{y+20+b*6}" r="1.3" fill="#8A909A"/>')
        rect(38,y+9,34,34,'#0B0B0C',7); k=l['id']
        if k=='ring':
            for q in range(12):
                t=math.radians(q*30); add(f'<line x1="{55+8*math.cos(t):.1f}" y1="{y+26+8*math.sin(t):.1f}" x2="{55+12*math.cos(t):.1f}" y2="{y+26+12*math.sin(t):.1f}" stroke="#8A8A8E" stroke-width="1.6"/>')
        else:text(55,y+31,{'time':'15','date':'25','battery':'82','heart':'78','steps':'6k'}[k],15,'#6A6A6E' if hide else ('#FF7A1A' if k=='time' else '#F4F4F2'),700,'middle','digits')
        text(84,y+23,l['name'],14,SUB if hide else INK,500); s,c=state[k]; text(84,y+42,s,13,c)
        path(f'M222 {y+26}q9 -9 18 0q-9 9 -18 0z',SUB if hide else INK,1.4); add(f'<circle cx="231" cy="{y+26}" r="2.4" fill="{SUB if hide else INK}"/>')
        if hide:path(f'M223 {y+34}l16 -16',SUB,1.4)
    rect(20,478,223,1,LINE); text(20,508,'轻智能转换结果',14,INK,600)
    for i,(c,a,b) in enumerate([(OK,'手表上试过','换背景图（刻度环画在里面）'),(WARN,'有官方样例，手表上还没试','时间、日期、步数'),(SUB,'先不带过去','心率、电量、点击、秒刻度动画')]):
        dot(25,532+i*48,c); text(38,537+i*48,a,13,INK,500); text(38,557+i*48,b,13,SUB)
    rect(20,690,223,80,SOFT,8); text(32,714,'轻智能由省电芯片显示，',13,SUB); text(32,734,'图片只能用 65536 色，',13,SUB); text(32,754,'渐变可能出现色带。',13,SUB); 
    segmented(580,72,['全智能','轻智能'],1,120)
    s=1.6; fx,fy=700-186*s,128; face(fx,fy,s,True,'watch-low')
    bx,by,bw,bh=fx+134*s,fy+288*s,104*s,78*s; rect(bx,by,bw,bh,'none',0,'#5C8BFF',2)
    for hx in(bx,bx+bw):
        for hy in(by,by+bh):rect(hx-4,hy-4,8,8,'#fff',1,BLUE,2)
    rect(bx+bw/2-49,by+bh+8,98,22,BLUE,5); text(bx+bw/2,by+bh+24,'X 186  Y 326',13,'#fff',500,'middle')
    # compact comparison
    face(1032,132,.24,False,'watch-thumb'); text(1077,262,'全智能对照',13,SUB,400,'middle')
    bottom(114,'缩放 160%')
    X=1156; text(X,90,'步数',18,INK,600); text(1418,90,'轻智能',13,SUB,400,'end')
    text(X,124,'这个组件在轻智能里',13,SUB)
    for i,(a,b) in enumerate([('跟全智能一样',False),('单独调整',True),('不显示',False)]):
        y=148+i*28; add(f'<circle cx="{X+8}" cy="{y}" r="7" fill="#fff" stroke="{BLUE if b else "#8A909A"}" stroke-width="{5 if b else 1.5}"/>'); text(X+24,y+5,a,14,INK,500 if b else 400)
    rect(1137,232,303,1,LINE); text(X,262,'位置',14,INK,600)
    field(X,286,125,'X','186','px'); field(X+137,286,125,'Y','326','px')
    text(X,354,'对齐',13,SUB); segmented(X,363,['左','中','右'],1,87)
    rect(1137,416,303,1,LINE); text(X,446,'文字',14,INK,600)
    field(X,470,262,'字体','Roboto Condensed Bold'); chevron(X+240,494)
    field(X,536,125,'字号','44','px'); field(X+137,536,125,'颜色','文字色'); rect(X+235,554,16,16,'#F4F4F2',4,'#8A909A')
    rect(1137,598,303,1,LINE); text(X,628,'数据',14,INK,600)
    field(X,652,262,'来源','今日步数'); chevron(X+240,676)
    field(X,718,125,'显示格式','6,420'); field(X+137,718,125,'没数据时','--')
    rect(X,782,262,48,'#FFF4E0',8); text(X+12,802,'步数编号是对照官方表盘推出来的，',13,'#6B4000'); text(X+12,820,'装到手表后请核对一次。',13,'#6B4000')

def scene(uid):
    # Vector stand-in for the user's own clip: drawn in watch coordinates.
    add(f'<defs><linearGradient id="{uid}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0D1B3E"/><stop offset=".55" stop-color="#7A3B69"/><stop offset="1" stop-color="#F08A4B"/></linearGradient></defs>')
    rect(0,0,372,430,f'url(#{uid}s)'); add('<circle cx="262" cy="262" r="46" fill="#FFD9A0"/>')
    add('<path d="M0 300l70 -62l48 40l66 -84l74 92l44 -34l70 60v118h-372z" fill="#3A2350"/><path d="M0 356q90 -40 190 -8t182 -22v104h-372z" fill="#1A1230"/>')
def video():
    frame(False,'暮山'); simple_left()
    segmented(580,72,['全智能','轻智能'],0,120)
    s=1.6; fx,fy=700-186*s,128
    add(f'<g transform="translate({fx} {fy}) scale({s})">'); rect(-9,-9,390,448,'#2A2D32',77)
    add('<clipPath id="scr"><rect width="372" height="430" rx="68"/></clipPath><g clip-path="url(#scr)">'); scene('v'); rect(0,0,372,430,'#000',0,None,1,'opacity=".35"'); add('</g>')
    text(186,96,'12月25日 周五',26,'#fff',500,'middle','label'); text(186,212,'15:08',126,'#fff',700,'middle','digits')
    text(118,340,'78',44,'#fff',700,'middle','digits'); text(118,372,'心率',20,'#fff',400,'middle','label'); text(254,340,'6,420',44,'#fff',700,'middle','digits'); text(254,372,'步数',20,'#fff',400,'middle','label'); add('</g>')
    rect(fx-2,fy-2,372*s+4,430*s+4,'none',68*s+2,'#5C8BFF',3); rect(fx+40,fy-4,86,24,BLUE,5); text(fx+83,fy+13,'视频背景',13,'#fff',500,'middle')
    bottom(114,'缩放 160%')
    X=1156; text(X,90,'背景',18,INK,600); segmented(X,106,['纯色','图片','视频','动效'],2,65)
    text(X,170,'截取哪一段',13,SUB); text(1418,170,'6.0 秒',13,INK,400,'end')
    add(f'<clipPath id="strip"><rect x="{X}" y="180" width="262" height="54" rx="7"/></clipPath><g clip-path="url(#strip)">')
    for i in range(6):
        add(f'<g transform="translate({X+i*44} 180) scale(.126)">'); scene(f't{i}'); add('</g>')
    rect(X,180,44,54,'#fff',0,None,1,'opacity=".72"'); rect(X+206,180,56,54,'#fff',0,None,1,'opacity=".72"'); add('</g>')
    rect(X+44,180,162,54,'none',5,BLUE,3); rect(X+40,192,8,30,BLUE,4); rect(X+202,192,8,30,BLUE,4)
    button(X,246,126,'换一段视频',h=34); button(X+136,246,126,'调整画面',h=34)
    text(X,310,'压暗画面，让字更清楚',13,SUB); text(1418,310,'35%',13,INK,400,'end'); rect(X,326,262,4,'#C5CAD2',2); rect(X,326,92,4,BLUE,2); add(f'<circle cx="{X+92}" cy="328" r="9" fill="#fff" stroke="{BLUE}" stroke-width="2"/>')
    text(X,370,'亮屏时',13,SUB); segmented(X,380,['播一遍停住','一直循环'],0,131)
    text(X,436,'播一遍停在最后一帧，比循环省电',13,SUB)
    rect(1137,460,303,1,LINE); text(X,490,'轻智能显示哪一帧',14,INK,600); text(X,511,'轻智能不能放视频，用一张图代替',13,SUB)
    for i in range(3):
        x=X+i*90; add(f'<clipPath id="k{i}"><rect x="{x}" y="524" width="82" height="95" rx="15"/></clipPath><g clip-path="url(#k{i})"><g transform="translate({x} 524) scale(.2205)">'); scene(f'k{i}s'); add('</g></g>')
        if i==2:rect(x,524,82,95,'none',15,BLUE,3)
    text(X+41,638,'第一帧',13,SUB,400,'middle'); text(X+131,638,'中间',13,SUB,400,'middle'); text(X+221,638,'最后一帧',13,INK,500,'middle')
    rect(1137,656,303,1,LINE); text(X,688,'安装前检查',14,INK,600)
    for i,(c,a) in enumerate([(OK,'已自动转成手表能播的格式'),(OK,'声音已去掉'),(WARN,'视频背景比静态图更耗电')]):
        dot(X+5,713+i*30,c); text(X+18,718+i*30,a,13)

def save(name,title,fn):
    out.clear(); fn()
    f=lambda n:base64.b64encode((EX/'fonts'/n).read_bytes()).decode()
    css=f"""@font-face{{font-family:FD;src:url(data:font/ttf;base64,{f('RobotoCondensed-Bold.ttf')})}}@font-face{{font-family:FL;src:url(data:font/ttf;base64,{f('Roboto-Medium.ttf')})}}
.ui{{font-family:'Noto Sans SC','Microsoft YaHei UI','Microsoft YaHei',sans-serif}}.digits{{font-family:FD,'Noto Sans SC','Microsoft YaHei'}}.label{{font-family:FL,'Noto Sans SC','Microsoft YaHei'}}.serif{{font-family:'Noto Serif',serif}}"""
    p=HERE.parent/name
    p.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900" viewBox="0 0 1440 900"><title>{title}</title><style>{css}</style>\n'+'\n'.join(out)+'\n</svg>','utf-8'); print(p)
save('方案A-v2-简易-全智能.svg','表盘设计器 简易模式',simple)
save('方案A-v2-专业-轻智能.svg','表盘设计器 专业模式',pro)
save('方案A-v2-简易-视频背景.svg','表盘设计器 视频背景',video)
