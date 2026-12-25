from PIL import Image
from pathlib import Path
r=Path('build/nres')
lines=[]
for i in range(4):
 name='corner'+str(i)
 Image.new('RGBA',(2,2),(0,0,0,0)).save(r/'drawable-nodpi'/(name+'.png'))
 lines.append(f'<public type="drawable" name="{name}" id="0x7f07007{i+3}"/>')
(r/'values/public.xml').write_text('<resources>'+''.join(lines)+'</resources>')
