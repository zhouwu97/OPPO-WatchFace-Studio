"""Pack the editor into one exe:  python build_exe.py   (needs pyinstaller and pillow; run npm run build first)"""
import pathlib, shutil, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent / 'backend'))
import builder
from PIL import Image, ImageDraw
import PyInstaller.__main__

ROOT, OUT = builder.ROOT, builder.WORK / 'exe'


def icon(path):
    im = Image.new('RGBA', (512, 512)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((72, 40, 440, 472), 120, fill='#0b0b0c', outline='#3a3d44', width=14)
    d.line((256, 256, 256, 130), fill='#ff7a1a', width=36); d.line((256, 256, 346, 310), fill='#f4f4f2', width=36)
    for x, y in ((256, 130), (346, 310), (256, 256)): d.ellipse((x - 18, y - 18, x + 18, y + 18), fill='#ff7a1a' if y < 300 else '#f4f4f2')
    im.save(path, sizes=[(n, n) for n in (16, 24, 32, 48, 64, 128, 256)])


def main():
    if not (ROOT / 'frontend/dist/index.html').is_file(): raise SystemExit('先在 frontend 目录运行 npm run build')
    shutil.rmtree(OUT, ignore_errors=True); OUT.mkdir(parents=True)
    icon(OUT / 'app.ico'); (OUT / 'home.txt').write_text(str(builder.HOME), 'utf-8')
    data = [(builder.engine(), 'engine'), (OUT / 'home.txt', '.'), (ROOT / 'frontend/dist', 'frontend/dist'), (ROOT / 'library/fonts', 'library/fonts'), (ROOT / 'templates', 'templates')]
    PyInstaller.__main__.run(['--noconfirm', '--clean', '--log-level', 'WARN', '--onefile', '--windowed', '--name', 'WatchFaceStudio', '--icon', str(OUT / 'app.ico'),
        '--distpath', str(OUT / 'dist'), '--workpath', str(OUT / 'work'), '--specpath', str(OUT), '--paths', str(ROOT / 'backend'),
        '--exclude-module', 'tkinter', '--exclude-module', 'numpy', *[x for a, b in data for x in ('--add-data', f'{a};{b}')], str(ROOT / 'backend/server.py')])
    final = builder.HOME / '表盘设计器.exe'
    shutil.copyfile(OUT / 'dist/WatchFaceStudio.exe', final); print(final, round(final.stat().st_size / 1e6, 1), 'MB')


if __name__ == '__main__': main()
