import zipfile,pathlib,sys
root=pathlib.Path('build/tide-low/assets')
with zipfile.ZipFile(sys.argv[1]) as z:
 assert z.testzip() is None
 for f in root.rglob('*'):
  if f.is_file():assert f.read_bytes()==z.read('assets/'+f.relative_to(root).as_posix())
 assert b'subscribed' in z.read('classes.dex')
 assert b'getStepCounts' in z.read('classes.dex')
 assert b'getLatestHR' in z.read('classes.dex')
 assert 'classes2.dex' in z.namelist()
print('Verified config, health callbacks and local assets')

with zipfile.ZipFile(sys.argv[1]) as z:
 base='assets/mcu-430x372/'
 h=z.read(base+'setting.bin')
 assert h[16:48]==b'40ed7dcc273abdc78c23d0ae4842eb18'
 assert h[52]==1 and [n for n in z.namelist() if n.startswith(base+'style')]==[base+'style0.bin']
 assert len(z.read(base+'style0.bin'))==320240
 assert len(z.read(base+'preview.bin'))==165104
 print('Tide low-power identity, layout count, dimensions verified')
import struct
with zipfile.ZipFile(sys.argv[1]) as z:
 for name in ('font_cn0','font_cn1','font_cn2','font_en'):
  table=z.read(base+name+'.bin')
  size,start=struct.unpack_from('<II',table,24)
  assert start==32 and size+start==len(table) and table[start:]==b'Tide Lab'
 print('All four MCU labels verified')
