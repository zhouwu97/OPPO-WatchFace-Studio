"""Build watch face resources only, without sending any hardware commands."""
import hashlib, pathlib, struct, zipfile, xml.etree.ElementTree as ET
from PIL import Image,ImageDraw,ImageFont

P=pathlib.Path
src=P('build/activity.apk')
if hashlib.sha256(src.read_bytes()).hexdigest()!='20a3811ec35a3c577ead6e62b2b160271dea4b4ae8d978fc26c811ce40c64e60':
    raise SystemExit('Different reference layout')
pkg=ET.parse('AndroidManifest.xml').getroot().attrib['package']
assert pkg=='local.ow2.tide'
def uid(package):
    return hashlib.md5(package.encode(),usedforsecurity=False).hexdigest().encode()
dest=P('build/tide-low/assets/mcu-430x372')
dest.mkdir(exist_ok=True,parents=True)

def render(preview):
    # Black OLED background. Four activity tracks, with the lower third
    # reserved for the MCU's live time and date fields.
    im=Image.new('RGB',(372,430))
    draw=ImageDraw.Draw(im)
    def label(x,y,s,sz,col):
        f=ImageFont.truetype('arial.ttf',sz)
        draw.text((x,y),s,anchor='mm',font=f,fill=col)
    label(186,32,'T I D E',18,'#70f6cd')
    for i in range(43):
        x=39+i*7
        h=8 if i%7 else 14
        draw.rounded_rectangle((x,61,x+3,61+h),1,fill='#70f6cd' if i<26 else '#214441')
    for a,b,color in [((147,177),(35,68),'#3fd98a'),((225,177),(337,68),'#bae32c'),((147,253),(35,362),'#ff7144'),((225,253),(337,362),'#439dff')]:
        p=tuple(round(i*0.72+j*0.28) for i,j in zip(a,b))
        q=tuple(round(i*0.46+j*0.54) for i,j in zip(a,b))
        draw.line([a,q],color if preview else '#111a21',27)
        for x,y in (a,q):
            draw.ellipse((x-13,y-13,x+13,y+13),fill=color if preview else '#111a21')
        draw.ellipse((p[0]-4,p[1]-4,p[0]+4,p[1]+4),fill=color)
    if preview:
        label(186,345,'09:30',46,'white')
        label(186,396,'MON  06',22,'#70f6cd')
        im=im.resize((268,308),Image.Resampling.LANCZOS)
        ImageDraw.Draw(im).rounded_rectangle((1,1,266,306),radius=49,outline='#555555',width=3)
    return im

def rgb565(im):
    return b''.join(struct.pack('<H',((r>>3)<<11)|((g>>2)<<5)|(b>>3)) for r,g,b in im.getdata())

with zipfile.ZipFile(src) as z:
    def read(name):return z.read('assets/mcu-430x372/'+name+'.bin')
    def emit(name,b): (dest/(name+'.bin')).write_bytes(b)
    meta=bytearray(read('setting'))
    assert len(meta)==256 and meta[16:48]==uid('com.heytap.wearable.watchface.activity')
    assert meta[52:54]==bytes([2,2])
    meta[16:48]=uid(pkg)
    assert meta[48:52]==b'1.0\x00'
    meta[48:52]=b'1.1\x00'
    meta[52]=1
    emit('setting',meta)
    # This layout uses four name-only language tables, not rendered glyphs.
    title=ET.parse('AndroidManifest.xml').getroot().find('application').attrib['{http://schemas.android.com/apk/res/android}label'].encode('utf-8')
    assert title==b'Tide Lab'
    for n in ('font_cn0','font_cn1','font_cn2','font_en'):
        table=read(n)
        size,start=struct.unpack_from('<II',table,24)
        assert start==32 and len(table)==start+size
        emit(n,table[:24]+struct.pack('<II',len(title),start)+title)
    for n in ('style0','preview'):
        orig=read(n)
        offset=0 if n=='preview' else struct.unpack_from('<I',orig,20)[0]
        im=render(n=='preview')
        assert struct.unpack_from('<HH',orig,offset)==im.size
        pixels=rgb565(im)
        assert len(orig)==offset+16+len(pixels)
        emit(n,orig[:offset+16]+pixels)
        im.save('build/tide-'+n+'.png')
