"""Turn a design folder into a signed APK. TideLab is only read from, never changed."""
import base64, hashlib, io, json, os, pathlib, re, shutil, subprocess, sys, zipfile
from xml.sax.saxutils import quoteattr
from PIL import Image
import lowpower

FROZEN = getattr(sys, 'frozen', False)  # True inside the packaged exe.


def home():
    """The folder that holds TideLab, Projects and Output. The exe may have been moved, so look around first."""
    if not FROZEN: return pathlib.Path(__file__).resolve().parents[2]
    here = pathlib.Path(sys.executable).resolve().parent
    built = pathlib.Path((pathlib.Path(sys._MEIPASS) / 'home.txt').read_text('utf-8'))
    return next((p for p in (here, *here.parents, built) if (p / 'TideLab').is_dir()), here)


ROOT = pathlib.Path(sys._MEIPASS) if FROZEN else pathlib.Path(__file__).resolve().parents[1]
HOME = home()
TIDE = HOME / 'TideLab'
WORK = HOME / 'Output' / '.build'
SERVICE = 'studio.engine.FaceService'
NOWINDOW = getattr(subprocess, 'CREATE_NO_WINDOW', 0)


class BuildError(Exception):
    pass


def run(cmd, what, cwd=None):
    r = subprocess.run([str(c) for c in cmd], cwd=cwd, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=120, creationflags=NOWINDOW)
    if r.returncode:
        raise BuildError(f'{what}失败\n' + (r.stderr or r.stdout)[-1500:])
    return r.stdout


def sdk():
    base = os.environ.get('ANDROID_HOME') or r'E:\Android\Sdk'
    tools, jar = pathlib.Path(base) / 'build-tools/35.0.0', pathlib.Path(base) / 'platforms/android-33/android.jar'
    if not tools.exists() or not jar.exists():
        raise BuildError('没有找到 Android 打包工具（需要 build-tools 35.0.0 和 android-33）')
    return tools, jar


def engine():
    """Compile the drawing engine once; rebuild only when its source changes."""
    if FROZEN: return ROOT / 'engine/classes.dex'
    tools, jar = sdk()
    src, stubs = sorted((ROOT / 'engine/src').rglob('*.java')), sorted((ROOT / 'engine/stubs').rglob('*.java'))
    mark = hashlib.sha256(b''.join(p.read_bytes() for p in src + stubs)).hexdigest()
    out = WORK / 'engine'; dex, stamp = out / 'classes.dex', out / 'source.sha256'
    if dex.exists() and stamp.exists() and stamp.read_text() == mark:
        return dex
    shutil.rmtree(out, ignore_errors=True)
    for d in ('stubs', 'classes'): (out / d).mkdir(parents=True)
    run(['javac', '-encoding', 'UTF-8', '--release', '8', '-nowarn', '-cp', jar, '-d', out / 'stubs', *stubs], '编译接口')
    run(['javac', '-encoding', 'UTF-8', '--release', '8', '-nowarn', '-cp', f'{jar}{os.pathsep}{out / "stubs"}', '-d', out / 'classes', *src], '编译绘制引擎')
    run([tools / 'd8.bat', '--min-api', '27', '--lib', jar, '--classpath', out / 'stubs', '--output', out, *(out / 'classes').rglob('*.class')], '转换绘制引擎')
    stamp.write_text(mark)
    return dex


def picture(data_url):
    head, _, body = data_url.partition(',')
    if head != 'data:image/png;base64':
        raise BuildError('图片格式不对')
    im = Image.open(io.BytesIO(base64.b64decode(body)))
    if im.width > 1000 or im.height > 1000:
        raise BuildError('图片太大')
    return im.convert('RGBA')


def used_files(face):
    need = {'label'} | {l.get('font') for l in face['layers']}
    files = [f for k, f in face.get('fonts', {}).items() if k in need]
    bg = face.get('background', {})
    if bg.get('type') in ('image', 'video') and bg.get('file'): files.append(bg['file'])
    files += [l['file'] for l in face['layers'] if l.get('file')]
    return sorted(set(files))


def build(folder, art, build_no, say=lambda s: None):
    """art: {preview, low:{background, preview, widgets, images}} drawn by the editor."""
    tools, jar = sdk()
    face = json.loads((folder / 'face.json').read_text('utf-8'))
    package, title = face['package'], face['name'].strip()
    if not re.fullmatch(r'local\.ow2\.[a-z][a-z0-9]{1,30}', package) or package == 'local.ow2.tide':
        raise BuildError('表盘标识不合法')
    key, runtime, template = TIDE / 'build/local.jks', TIDE / 'build/classes2.dex', TIDE / 'build/activity.apk'
    for f in (key, runtime, template):
        if not f.exists(): raise BuildError(f'缺少 {f.name}，请先在 TideLab 里成功运行一次 native.ps1')
    say('准备绘制引擎')
    dex = engine()
    work = WORK / package; shutil.rmtree(work, ignore_errors=True)
    for d in ('res/drawable-nodpi', 'res/values', 'assets/configs', 'assets/face'): (work / d).mkdir(parents=True)
    say('整理图片和字体')
    (work / 'assets/face/face.json').write_text(json.dumps(face, ensure_ascii=False), 'utf-8')
    for name in used_files(face):
        source = (folder / name).resolve()
        if folder.resolve() not in source.parents or not source.is_file():
            raise BuildError(f'找不到素材 {name}')
        target = work / 'assets/face' / name; target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)
    picture(art['preview']).convert('RGB').resize((372, 430)).save(work / 'res/drawable-nodpi/face_preview.png')
    lines = []
    for i in range(4):  # The watch runtime looks these up by fixed id.
        Image.new('RGBA', (2, 2)).save(work / f'res/drawable-nodpi/corner{i}.png')
        lines.append(f'<public type="drawable" name="corner{i}" id="0x7f07007{i + 3}"/>')
    (work / 'res/values/public.xml').write_text('<resources>' + ''.join(lines) + '</resources>')
    label = quoteattr(title)
    (work / 'res/values/strings.xml').write_text('<resources><string name="face_name">' + label[1:-1].replace("'", "\\'") + '</string></resources>', 'utf-8')
    config = {'mGlobal': {'mWatchFaceName': 'face_name', 'mWatchFacePreview': 'face_preview'}, 'mStyles': [{'mIndex': 0, 'mStyleName': 'face', 'mFromSdcard': False, 'mPreviewResName': 'face_preview', 'mEditBackground': 'face_preview', 'mColor': '#FF000000', 'mComplicationConfigs': []}]}
    (work / f'assets/configs/{SERVICE}.json').write_text(json.dumps(config))
    say('生成轻智能画面')
    low = art['low']
    try:
        style = lowpower.write(template, work / 'assets/mcu-430x372', package, title, build_no, picture(low['background']), picture(low['preview']), low['widgets'], [picture(i) for i in low['images']])
    except ValueError as e:
        raise BuildError(str(e))
    (work / 'AndroidManifest.xml').write_text(f'''<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="{package}" android:versionCode="{build_no}" android:versionName="1.{build_no}">
 <uses-sdk android:minSdkVersion="27" android:targetSdkVersion="27"/>
 <uses-feature android:name="android.hardware.type.watch" android:required="false"/>
 <application android:label={label} android:theme="@android:style/Theme.Material.NoActionBar.Fullscreen" android:allowBackup="false">
  <activity android:name="studio.engine.PreviewActivity" android:exported="true"/>
  <service android:name="{SERVICE}" android:exported="false" android:label={label}>
   <meta-data android:name="heytap.wearable.watchface.PREVIEW" android:resource="@drawable/face_preview"/>
   <intent-filter><action android:name="heytap.wearable.intent.action.watchface.WATCH_FACE_SERVICE"/><category android:name="heytap.wearable.intent.category.WATCH_FACE"/></intent-filter>
  </service>
 </application>
</manifest>''', 'utf-8')
    say('打包并签名')
    raw, signed = work / 'raw.apk', work / 'signed.apk'
    run([tools / 'aapt.exe', 'package', '-f', '-0', 'mp4', '-M', work / 'AndroidManifest.xml', '-S', work / 'res', '-A', work / 'assets', '-I', jar, '-F', raw], '打包')
    shutil.copyfile(dex, work / 'classes.dex'); shutil.copyfile(runtime, work / 'classes2.dex')
    run([tools / 'aapt.exe', 'add', raw, 'classes.dex', 'classes2.dex'], '加入引擎', cwd=work)
    run([tools / 'apksigner.bat', 'sign', '--ks', key, '--ks-pass', 'pass:localTide', '--out', signed, raw], '签名')
    say('检查安装包')
    run([tools / 'apksigner.bat', 'verify', signed], '签名检查')
    with zipfile.ZipFile(signed) as z:
        if z.testzip(): raise BuildError('安装包损坏')
        have = set(z.namelist())
        need = {'classes.dex', 'classes2.dex', 'assets/face/face.json', f'assets/configs/{SERVICE}.json', 'assets/mcu-430x372/style0.bin'} | {'assets/face/' + f for f in used_files(face)}
        if need - have: raise BuildError('安装包缺少 ' + '、'.join(sorted(need - have)))
        if z.read('assets/mcu-430x372/style0.bin') != style: raise BuildError('轻智能画面校验不一致')
        if z.read('assets/mcu-430x372/setting.bin')[16:48] != lowpower.uid(package): raise BuildError('轻智能标识不一致')
    safe = re.sub(r'[\\/:*?"<>|\s]+', '_', title)[:40] or 'face'
    final = HOME / 'Output' / f'{safe}-{package.rsplit(".", 1)[1]}.apk'
    shutil.copyfile(signed, final)
    return final, signed  # adb and aapt need a plain path; the named copy is for people.
