"""Talk to the watch through adb. Only acts on an OPPO Watch 2 (OW20W2)."""
import os, re, shutil, subprocess, time

MODEL = 'OW20W2'
NOWINDOW = getattr(subprocess, 'CREATE_NO_WINDOW', 0)


class WatchError(Exception):
    pass


def adb(*args, timeout=20):
    exe = shutil.which('adb') or shutil.which('adb', path=os.path.join(os.environ.get('ANDROID_HOME', ''), 'platform-tools'))
    if not exe: raise WatchError('电脑上没有找到 adb')
    try:
        r = subprocess.run([exe, *args], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=timeout, stdin=subprocess.DEVNULL, creationflags=NOWINDOW)
    except subprocess.TimeoutExpired:
        raise WatchError('手表没有响应，请重新插拔数据线再试')
    return r.returncode, (r.stdout + r.stderr).strip()


def status():
    try:
        _, out = adb('devices', '-l', timeout=8)
    except WatchError as e:
        return {'state': 'missing', 'message': str(e)}
    waiting = other = False
    found = []
    for line in out.splitlines()[1:]:
        p = line.split()
        if len(p) < 2: continue
        if p[1] == 'unauthorized': waiting = True
        elif p[1] == 'device':
            if f'model:{MODEL}' in line: found.append(p[0])
            else: other = True
    if found:
        found.sort(key=lambda s: ':' in s)  # Prefer the cable.
        return {'state': 'ready', 'serial': found[0], 'link': 'Wi-Fi' if ':' in found[0] else '数据线', 'message': f'{MODEL} 已连接'}
    if waiting: return {'state': 'waiting', 'message': '请在手表上允许调试'}
    return {'state': 'none', 'message': '连接的不是 OPPO Watch 2' if other else '手表未连接'}


def serial():
    s = status()
    if s['state'] != 'ready': raise WatchError(s['message'])
    return s['serial']


def install(apk, package, say):
    s = serial()
    _, before = adb('-s', s, 'shell', 'pm', 'path', package)
    existed = before.startswith('package:')
    say('传到手表并安装')
    code, out = adb('-s', s, 'install', '-r', str(apk), timeout=150)
    if code or 'Success' not in out:
        m = re.search(r'INSTALL_\w+', out)
        raise WatchError('手表拒绝安装：' + (m.group(0) if m else out[-200:]))
    return s, existed


def preview(apk, package, say):
    """True when the preview can be seen, False when the charging screen lies on top of it."""
    s, existed = install(apk, package, say)
    say('在手表上打开预览')
    _, mark = adb('-s', s, 'shell', 'date', '+%m-%d\\ %H:%M:%S.000')
    adb('-s', s, 'shell', 'input', 'keyevent', 'KEYCODE_WAKEUP')
    adb('-s', s, 'shell', 'am', 'start', '-n', f'{package}/studio.engine.PreviewActivity')
    for _ in range(12):
        time.sleep(.5)
        _, log = adb('-s', s, 'logcat', '-d', '-T', mark, '-s', 'Studio', 'AndroidRuntime')
        if 'preview failed' in log or 'FATAL EXCEPTION' in log and package in log:
            if not existed: adb('-s', s, 'uninstall', package)
            raise WatchError('预览没能打开' + ('，已从手表移除' if not existed else ''))
        if 'preview ready' in log:
            _, windows = adb('-s', s, 'shell', 'dumpsys', 'window')
            return not re.search(r'mCurrentFocus=.*SysUI\.Charging', windows)
    raise WatchError('没有等到预览打开，请看一下手表屏幕')


def remove(package):
    code, out = adb('-s', serial(), 'uninstall', package, timeout=60)
    if code: raise WatchError('移除失败：' + out[-200:])


def wifi(on):
    """The watch must already be on the same Wi-Fi. This never switches Wi-Fi on by itself."""
    s = serial()
    if not on:
        if ':' in s: adb('-s', s, 'usb'); adb('disconnect', s)
        return
    if ':' in s: return
    _, out = adb('-s', s, 'shell', 'ip', '-f', 'inet', 'addr', 'show', 'wlan0')
    m = re.search(r'inet (\d+\.\d+\.\d+\.\d+)', out)
    if not m: raise WatchError('手表还没连 Wi-Fi。请先在手表上连到和电脑相同的 Wi-Fi')
    adb('-s', s, 'tcpip', '5555'); time.sleep(2)
    _, out = adb('connect', f'{m[1]}:5555')
    if 'connected' not in out: raise WatchError('无线连接失败：' + out[-160:])
