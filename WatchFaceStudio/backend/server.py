"""Local service for the watch face editor. Listens on this computer only."""
import io, json, mimetypes, os, pathlib, re, secrets, shutil, subprocess, sys, threading, time, webbrowser, zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, quote, unquote, urlsplit
import builder, watch

ROOT = builder.ROOT
FACES = pathlib.Path(os.environ.get('STUDIO_PROJECTS') or builder.HOME / 'Projects')
DIST, LIBRARY, TEMPLATES = ROOT / 'frontend/dist', ROOT / 'library', ROOT / 'templates'
DEVICE_FONTS = builder.HOME / 'WatchFaceStudio/library/preview-only'  # Taken from the watch, so never packed into the exe.
PORT = int(os.environ.get('STUDIO_PORT', '8765'))
IMAGE, VIDEO, FONT = {'.png', '.jpg', '.jpeg', '.webp'}, {'.mp4', '.mov', '.webm', '.mkv', '.m4v', '.gif'}, {'.ttf', '.otf'}
MAX_BODY = 300 * 1024 * 1024
jobs, job_lock, save_lock = {}, threading.Lock(), threading.Lock()


class Bad(Exception):
    def __init__(self, message, code=400):
        super().__init__(message); self.code = code


def folder(face_id):
    if not re.fullmatch(r'[a-z][a-z0-9]{1,30}', face_id): raise Bad('表盘不存在', 404)
    p = FACES / face_id
    if not (p / 'face.json').is_file(): raise Bad('表盘不存在', 404)
    return p


def complete(face):
    """Fill in what early files leave out, so one of them cannot break the whole list."""
    if not isinstance(face.get('background'), dict): face['background'] = {'type': 'color', 'color': '$bg', 'dim': 0}
    for i, l in enumerate(face.get('layers', [])):
        if not isinstance(l.get('low'), dict): l['low'] = {'mode': 'same'}
        for k, v in (('id', f'l{i}'), ('name', '组件'), ('x', 186), ('y', 215), ('size', 0), ('color', '$text')): l.setdefault(k, v)
    return face


def read_face(p): return complete(json.loads((p / 'face.json').read_text('utf-8')))


def check(face):
    """Reject anything that is not a plain design. Files must stay inside the folder."""
    if not isinstance(face, dict) or face.get('schemaVersion') != 1: raise Bad('不是有效的表盘文件')
    if not isinstance(face.get('layers'), list) or len(face['layers']) > 60 or not all(isinstance(l, dict) for l in face['layers']): raise Bad('图层内容不对')
    if not isinstance(face.get('theme'), dict) or not isinstance(face.get('fonts'), dict): raise Bad('表盘文件不完整')
    if not isinstance(face.get('name'), str) or not 1 <= len(face['name'].strip()) <= 20: raise Bad('名字需要 1 到 20 个字')
    if not isinstance(face.get('background', {}), dict): raise Bad('背景内容不对')
    names = list(face['fonts'].values()) + [face.get('background', {}).get(k) for k in ('file', 'poster')] + [l.get('file') for l in face['layers']]
    for n in names:
        if n and not (isinstance(n, str) and re.fullmatch(r'(fonts|images|videos)/[\w\-]+\.(png|jpg|webp|mp4|ttf|otf)', n, re.A)): raise Bad('素材路径不对')
    return complete(face)


def write_face(p, face):
    with save_lock:
        tmp = p / 'face.json.tmp'
        tmp.write_text(json.dumps(face, ensure_ascii=False, indent=1), 'utf-8'); os.replace(tmp, p / 'face.json')


def new_id():
    while True:
        i = 'f' + secrets.token_hex(4)
        if not (FACES / i).exists(): return i


def adopt(face, i):
    face.update(id=i, package='local.ow2.' + i, build=0)
    return face


def bundled_fonts(face, p):
    for n in face['fonts'].values():
        t = p / n
        if not t.exists() and (LIBRARY / n).is_file(): t.parent.mkdir(exist_ok=True); shutil.copyfile(LIBRARY / n, t)


def create(template):
    if not re.fullmatch(r'[a-z0-9\-]+', template): raise Bad('模板不存在', 404)
    source = TEMPLATES / template
    if not (source / 'face.json').is_file(): raise Bad('模板不存在', 404)
    i = new_id(); shutil.copytree(source, FACES / i)
    face = adopt(check(read_face(FACES / i)), i); face.pop('tag', None); bundled_fonts(face, FACES / i); write_face(FACES / i, face)
    return face


def summary(p):
    f = read_face(p)
    return {'face': f, 'modified': int((p / 'face.json').stat().st_mtime)}


def asset(p, name, data):
    ext = pathlib.PurePosixPath(name).suffix.lower(); tag = secrets.token_hex(4)
    if ext in IMAGE:
        from PIL import Image, ImageOps
        try: im = ImageOps.exif_transpose(Image.open(io.BytesIO(data))); im.load()
        except Exception: raise Bad('这张图片打不开')
        im.thumbnail((1116, 1290)); (p / 'images').mkdir(exist_ok=True)
        out = f'images/{tag}.png'; im.convert('RGBA').save(p / out)
        return {'file': out, 'w': im.width, 'h': im.height}
    if ext in FONT:
        from PIL import ImageFont
        try: ImageFont.truetype(io.BytesIO(data), 20)
        except Exception: raise Bad('这个字体打不开')
        (p / 'fonts').mkdir(exist_ok=True); out = f'fonts/{tag}{ext}'; (p / out).write_bytes(data)
        return {'file': out}
    raise Bad('不支持这种文件')


def video(p, name, data, start, seconds):
    """Cut, crop to the screen, drop the sound, and take the last frame for low-power mode."""
    exe = shutil.which('ffmpeg')
    if not exe: raise Bad('电脑上没有 ffmpeg，暂时不能处理视频')
    if pathlib.PurePosixPath(name).suffix.lower() not in VIDEO: raise Bad('不支持这种视频')
    tag = secrets.token_hex(4); (p / 'videos').mkdir(exist_ok=True); (p / 'images').mkdir(exist_ok=True)
    source = p / f'videos/{tag}.upload'; source.write_bytes(data)
    out, poster = f'videos/{tag}.mp4', f'images/{tag}.png'
    fit = 'scale=372:430:force_original_aspect_ratio=increase,crop=372:430,fps=24'
    try:
        r = subprocess.run([exe, '-v', 'error', '-y', '-ss', str(start), '-i', source, '-t', str(seconds), '-an', '-vf', fit, '-c:v', 'libx264', '-profile:v', 'main', '-pix_fmt', 'yuv420p', '-crf', '24', '-maxrate', '1500k', '-bufsize', '3000k', '-movflags', '+faststart', p / out], capture_output=True, timeout=100, stdin=subprocess.DEVNULL, creationflags=builder.NOWINDOW)
        if r.returncode or not (p / out).exists() or (p / out).stat().st_size < 1000: raise Bad('这段视频转换失败，换一段试试')
        subprocess.run([exe, '-v', 'error', '-y', '-sseof', '-0.2', '-i', p / out, '-update', '1', p / poster], capture_output=True, timeout=30, stdin=subprocess.DEVNULL, creationflags=builder.NOWINDOW)
        if not (p / poster).exists(): raise Bad('没能取出视频画面')
    except subprocess.TimeoutExpired: raise Bad('视频处理太久，请先剪短')
    finally: source.unlink(missing_ok=True)
    return {'file': out, 'poster': poster, 'size': (p / out).stat().st_size}


def pack(p):
    face, o = read_face(p), io.BytesIO()
    with zipfile.ZipFile(o, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('face.json', json.dumps(face, ensure_ascii=False, indent=1))
        poster = face.get('background', {}).get('poster')
        for n in builder.used_files(face) + ([poster] if poster else []):
            if (p / n).is_file() and n not in z.namelist(): z.write(p / n, n)
    return face, o.getvalue()


def unpack(data):
    try: z = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile: raise Bad('这不是表盘文件')
    items = z.infolist()
    if len(items) > 200 or sum(i.file_size for i in items) > 100 * 1024 * 1024: raise Bad('表盘文件太大')
    try: face = check(json.loads(z.read('face.json')))
    except (KeyError, ValueError): raise Bad('里面没有表盘内容')
    i = new_id(); p = FACES / i; p.mkdir(parents=True)
    names = set(z.namelist())
    for n in builder.used_files(face) + [face.get('background', {}).get('poster')]:
        if n and n in names: (p / n).parent.mkdir(exist_ok=True); (p / n).write_bytes(z.read(n))
    write_face(p, adopt(face, i))
    return face


def start_job(face_id, art, action):
    p = folder(face_id)
    if not job_lock.acquire(blocking=False): raise Bad('还有一个任务没做完', 409)
    jid = secrets.token_hex(6); job = jobs[jid] = {'state': 'running', 'step': '开始', 'message': ''}
    def say(s): job['step'] = s
    def work():
        try:
            face = read_face(p); face['build'] = int(face.get('build', 0)) + 1; write_face(p, face)
            if action != 'build': watch.serial()
            named, apk = builder.build(p, art, face['build'], say); job['apk'] = str(named)
            if action == 'preview': seen = watch.preview(apk, face['package'], say); job['message'] = '已在手表上打开预览' if seen else '预览已打开，但被充电画面盖住了。3 分钟内把手表从充电座上拿下来就能看到'
            elif action == 'install': watch.install(apk, face['package'], say); job['message'] = '已安装。在手表上长按表盘，找到“%s”并选中' % face['name']
            else: job['message'] = '安装包已生成'
            job['state'] = 'done'
        except (builder.BuildError, watch.WatchError) as e: job.update(state='failed', message=str(e))
        except Exception as e:
            import traceback; traceback.print_exc(); job.update(state='failed', message=f'出错了：{e}')
        finally: job_lock.release()
    threading.Thread(target=work, daemon=True).start()
    return {'job': jid}


class Server(ThreadingHTTPServer):
    allow_reuse_address = False  # On Windows, reuse would let two copies share the port.
    daemon_threads = True


class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass

    def reply(self, data, code=200, kind='application/json; charset=utf-8', extra=()):
        body = data if isinstance(data, bytes) else json.dumps(data, ensure_ascii=False).encode()
        self.send_response(code); self.send_header('Content-Type', kind); self.send_header('Content-Length', str(len(body)))
        self.send_header('X-Content-Type-Options', 'nosniff'); self.send_header('Cache-Control', 'no-cache')
        for k, v in extra: self.send_header(k, v)
        self.end_headers()
        if self.command != 'HEAD': self.wfile.write(body)

    def file(self, base, name):
        p = (base / name).resolve()
        if base.resolve() not in p.parents or not p.is_file(): raise Bad('找不到文件', 404)
        kind = {'.js': 'text/javascript', '.ttf': 'font/ttf', '.otf': 'font/otf', '.webp': 'image/webp'}.get(p.suffix) or mimetypes.guess_type(p.name)[0] or 'application/octet-stream'
        size, rng = p.stat().st_size, re.fullmatch(r'bytes=(\d+)-(\d*)', self.headers.get('Range', ''))
        if rng and int(rng[1]) < size:  # Video seeking needs ranges.
            a, b = int(rng[1]), min(int(rng[2] or size - 1), size - 1)
            with p.open('rb') as f: f.seek(a); data = f.read(b - a + 1)
            return self.reply(data, 206, kind, [('Content-Range', f'bytes {a}-{b}/{size}'), ('Accept-Ranges', 'bytes')])
        self.reply(p.read_bytes(), 200, kind, [('Accept-Ranges', 'bytes')])

    def body(self):
        try: n = int(self.headers.get('Content-Length', '0'))
        except ValueError: raise Bad('请求不对')
        if not 0 <= n <= MAX_BODY: self.close_connection = True; raise Bad('文件太大，最多 300 MB', 413)
        return self.rfile.read(n)

    def handle_any(self):
        data = b''
        try:
            # Other websites must not be able to drive the watch through this service.
            allowed = {f'127.0.0.1:{PORT}', f'localhost:{PORT}'}
            if self.headers.get('Host') not in allowed: self.close_connection = True; raise Bad('拒绝访问', 403)
            origin = self.headers.get('Origin')
            if origin and origin not in {'http://' + a for a in allowed}: self.close_connection = True; raise Bad('拒绝访问', 403)
            if self.command not in ('GET', 'HEAD'):
                if self.headers.get('X-Studio') != '1': self.close_connection = True; raise Bad('拒绝访问', 403)
                data = self.body()
            u = urlsplit(self.path); parts = [unquote(x) for x in u.path.split('/') if x]; q = {k: v[0] for k, v in parse_qs(u.query).items()}
            self.route('GET' if self.command == 'HEAD' else self.command, parts, q, data)
        except Bad as e: self.reply({'error': str(e)}, e.code)
        except (builder.BuildError, watch.WatchError) as e: self.reply({'error': str(e)}, 400)
        except (ConnectionError, TimeoutError): pass
        except Exception as e:
            import traceback; traceback.print_exc(); self.reply({'error': f'出错了：{e}'}, 500)
    do_GET = do_HEAD = do_POST = do_PUT = do_DELETE = handle_any

    def route(self, m, s, q, data):
        if s[:1] != ['api']:
            if m != 'GET': raise Bad('不支持', 405)
            if s[:1] == ['files'] and len(s) >= 3: return self.file(folder(s[1]), '/'.join(s[2:]))
            if s[:2] == ['library', 'preview-only']: return self.file(DEVICE_FONTS, '/'.join(s[2:]))
            if s[:1] == ['library']: return self.file(LIBRARY, '/'.join(s[1:]))
            if s[:1] == ['templates'] and len(s) >= 3: return self.file(TEMPLATES, '/'.join(s[1:]))
            if not (DIST / 'index.html').exists(): raise Bad('界面还没有生成，请在 frontend 目录运行 npm run build', 500)
            return self.file(DIST, '/'.join(s) if s and (DIST / '/'.join(s)).is_file() else 'index.html')
        s = s[1:]
        if s == ['state'] and m == 'GET': return self.reply({'watch': watch.status(), 'video': bool(shutil.which('ffmpeg'))})
        if s == ['templates'] and m == 'GET': return self.reply([dict(json.loads((d / 'face.json').read_text('utf-8')), id=d.name) for d in sorted(TEMPLATES.iterdir()) if (d / 'face.json').is_file()])
        if s == ['faces'] and m == 'GET':
            out = []
            for d in FACES.iterdir():
                if re.fullmatch(r'[a-z][a-z0-9]{1,30}', d.name) and (d / 'face.json').is_file():
                    try: out.append(summary(d))
                    except (ValueError, AttributeError): pass
            return self.reply(sorted(out, key=lambda x: -x['modified']))
        if s == ['faces'] and m == 'POST': return self.reply(create(json.loads(data).get('template', '')))
        if s == ['import'] and m == 'POST': return self.reply(unpack(data))
        if s == ['wifi'] and m == 'POST': watch.wifi(bool(json.loads(data).get('on'))); return self.reply(watch.status())
        if len(s) == 2 and s[0] == 'jobs' and m == 'GET':
            if s[1] not in jobs: raise Bad('任务不存在', 404)
            return self.reply(jobs[s[1]])
        if len(s) >= 2 and s[0] == 'faces':
            p = folder(s[1])
            if len(s) == 2 and m == 'GET': return self.reply(read_face(p))
            if len(s) == 2 and m == 'PUT':
                face, old = check(json.loads(data)), read_face(p)
                face.update(id=old['id'], package=old['package'], build=old.get('build', 0)); bundled_fonts(face, p); write_face(p, face)
                return self.reply({'ok': True})
            if len(s) == 2 and m == 'DELETE':
                bin_ = FACES / '.trash'; bin_.mkdir(exist_ok=True); shutil.move(str(p), str(bin_ / f'{s[1]}-{int(time.time())}'))
                return self.reply({'ok': True})
            if s[2:] == ['copy'] and m == 'POST':
                i = new_id(); shutil.copytree(p, FACES / i); face = adopt(read_face(FACES / i), i); face['name'] = (face['name'][:17] + ' 副本')[:20]; write_face(FACES / i, face)
                return self.reply(face)
            if s[2:] == ['export'] and m == 'GET':
                face, z = pack(p)
                return self.reply(z, 200, 'application/zip', [('Content-Disposition', "attachment; filename*=UTF-8''" + quote(face['name'] + '.zip'))])
            if s[2:] == ['assets'] and m == 'POST': return self.reply(asset(p, q.get('name', ''), data))
            if s[2:] == ['video'] and m == 'POST':
                try: a, n = max(0, float(q.get('start', 0))), min(10, max(1, float(q.get('seconds', 5))))
                except ValueError: raise Bad('时间不对')
                return self.reply(video(p, q.get('name', ''), data, a, n))
            if len(s) == 3 and s[2] in ('build', 'preview', 'install') and m == 'POST': return self.reply(start_job(s[1], json.loads(data), s[2]))
        raise Bad('没有这个功能', 404)


def open_window(url):
    """An app-style window: the same page, without tabs or an address bar. Returns its process, if we own it."""
    profile = pathlib.Path(os.environ.get('LOCALAPPDATA') or builder.HOME) / 'WatchFaceStudio/window'
    for base in ('ProgramFiles', 'ProgramFiles(x86)', 'LocalAppData'):
        for rel in (r'Google\Chrome\Application\chrome.exe', r'Microsoft\Edge\Application\msedge.exe'):
            exe = pathlib.Path(os.environ.get(base, '')) / rel
            if exe.is_file():
                # Its own profile keeps this window separate from the browser, so closing it can end the program.
                return subprocess.Popen([str(exe), f'--app={url}', f'--user-data-dir={profile}', '--window-size=1440,940', '--no-first-run', '--no-default-browser-check', '--disable-background-mode', '--disable-sync'])
    webbrowser.open(url)


def fail(message):
    if builder.FROZEN:
        import ctypes
        ctypes.windll.user32.MessageBoxW(None, message, '表盘设计器', 0x10)
    else: print(message, flush=True)


def ours(url):
    """Is the program already holding the port another copy of this one?"""
    import urllib.request
    try:
        with urllib.request.urlopen(url + 'api/templates', timeout=3) as r: return isinstance(json.loads(r.read()), list)
    except (OSError, ValueError): return False


def main():
    url, window = f'http://127.0.0.1:{PORT}/', '--no-window' not in sys.argv
    try: FACES.mkdir(parents=True, exist_ok=True)
    except OSError: return fail(f'不能在这里保存表盘：{FACES}')
    try: server = Server(('127.0.0.1', PORT), Handler)
    except OSError:
        if not ours(url): return fail(f'端口 {PORT} 被别的程序占用了，请关掉它再试')
        if window: open_window(url)  # Already running: just bring up its window.
        return
    print('表盘设计器已启动，关闭设计器窗口就会退出。', flush=True)
    if not window:
        try: server.serve_forever()
        except KeyboardInterrupt: pass
        return
    threading.Thread(target=server.serve_forever, daemon=True).start()
    shown = open_window(url)
    try:
        if shown is None: threading.Event().wait()
        shown.wait()
    except KeyboardInterrupt: pass
    job_lock.acquire(timeout=180)  # Let an install that is under way finish.
    server.shutdown()


if __name__ == '__main__':
    main()
