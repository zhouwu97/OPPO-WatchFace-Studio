"""Run: python -m unittest test_backend   (never touches the watch)"""
import io, json, os, pathlib, tempfile, threading, unittest, urllib.error, urllib.request, zipfile
os.environ['STUDIO_PORT'] = '8798'; TMP = tempfile.TemporaryDirectory(); os.environ['STUDIO_PROJECTS'] = TMP.name
from PIL import Image
from unittest import mock
import lowpower, server, watch

U = 'http://127.0.0.1:8798'


def call(path, method='GET', data=None, headers=None):
    r = urllib.request.Request(U + path, method=method, data=data, headers={'X-Studio': '1'} if headers is None else headers)
    try:
        with urllib.request.urlopen(r) as f: return f.status, f.read()
    except urllib.error.HTTPError as e: return e.code, e.read()


class LowPower(unittest.TestCase):
    def test_layout_round_trip(self):
        digits = [Image.new('RGBA', (60, 90), (255, 122, 26, 255)) for _ in range(10)]
        hand = Image.new('RGBA', (18, 180), (255, 255, 255, 128))
        w = [{'kind': 'digit', 'source': s, 'x': 20 + i * 70, 'y': 100, 'images': list(range(n))} for i, (s, n) in enumerate([('hour10', 3), ('hour1', 10), ('minute10', 6), ('minute1', 10)])]
        w.append({'kind': 'hand', 'source': 'secondHand', 'x': 177, 'y': 35, 'rx': 9, 'ry': 180, 'images': [10]})
        got = lowpower.parse(lowpower.style(Image.new('RGB', (372, 430)), w, digits + [hand]))
        self.assertEqual([g['source'] for g in got], [0, 2, 3, 10, 11, 13])
        self.assertEqual([len(g['pics']) for g in got], [1, 3, 10, 6, 10, 1])
        self.assertEqual((got[4]['x'], got[4]['y'], got[4]['pics'][0]), (230, 100, (60, 90, 6)))

    def test_pixels(self):
        self.assertEqual(lowpower.rgb565(Image.new('RGB', (1, 1), (255, 0, 0))), b'\x00\xf8')
        self.assertEqual(lowpower.rgba4444(Image.new('RGBA', (1, 1), (255, 0, 0, 255))), b'\x0f\xf0')
        self.assertEqual(lowpower.rgba4444(Image.new('RGBA', (1, 1), (255, 255, 255, 0))), b'\0\0')

    def test_official_layouts_parse(self):
        with zipfile.ZipFile(server.builder.TIDE / 'build/sports.apk') as z:
            got = lowpower.parse(z.read('assets/mcu-430x372/style0.bin'))
        self.assertEqual([g['source'] for g in got if g['kind'] == 3], [2, 3, 10, 11])


class Service(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.s = server.Server(('127.0.0.1', 8798), server.Handler); threading.Thread(target=cls.s.serve_forever, daemon=True).start()
    @classmethod
    def tearDownClass(cls): cls.s.shutdown(); cls.s.server_close(); TMP.cleanup()

    def make(self): return json.loads(call('/api/faces', 'POST', b'{"template":"01-race"}')[1])

    def test_other_sites_are_refused(self):
        self.assertEqual(call('/api/faces', headers={'Host': 'evil.example'})[0], 403)
        self.assertEqual(call('/api/faces', 'POST', b'{}', {'X-Studio': '1', 'Origin': 'http://evil.example'})[0], 403)
        self.assertEqual(call('/api/faces', 'POST', b'{}', {})[0], 403)

    def test_paths_stay_inside(self):
        f = self.make()
        for p in ('../face.json', '..%2f..%2fbackend/server.py', '%2e%2e/%2e%2e/x'):
            self.assertIn(call(f'/files/{f["id"]}/{p}')[0], (400, 404))
        f['background'] = {'type': 'image', 'file': '../../TideLab/build/local.jks'}
        self.assertEqual(call(f'/api/faces/{f["id"]}', 'PUT', json.dumps(f).encode())[0], 400)

    def test_identity_cannot_be_changed(self):
        f = self.make(); changed = dict(f, package='local.ow2.tide', name='新名字')
        self.assertEqual(call(f'/api/faces/{f["id"]}', 'PUT', json.dumps(changed).encode())[0], 200)
        now = json.loads(call(f'/api/faces/{f["id"]}')[1]); self.assertEqual((now['package'], now['name']), (f['package'], '新名字'))

    def test_export_import_copy_delete(self):
        f = self.make(); code, z = call(f'/api/faces/{f["id"]}/export'); self.assertEqual(code, 200)
        g = json.loads(call('/api/import', 'POST', z)[1]); self.assertNotEqual(g['package'], f['package']); self.assertEqual(g['layers'], f['layers'])
        self.assertTrue((pathlib.Path(TMP.name) / g['id'] / 'fonts/SairaExtraCondensed-Bold.ttf').exists())
        self.assertEqual(call('/api/import', 'POST', b'nope')[0], 400)
        c = json.loads(call(f'/api/faces/{f["id"]}/copy', 'POST', b'')[1]); self.assertEqual(c['name'], '赛道 副本')
        self.assertEqual(call(f'/api/faces/{c["id"]}', 'DELETE')[0], 200); self.assertEqual(call(f'/api/faces/{c["id"]}')[0], 404)
        self.assertTrue(any((pathlib.Path(TMP.name) / '.trash').iterdir()))

    def test_every_template_opens(self):
        for t in json.loads(call('/api/templates')[1]):
            f = json.loads(call('/api/faces', 'POST', json.dumps({'template': t['id']}).encode())[1]); p = pathlib.Path(TMP.name) / f['id']
            self.assertNotIn('tag', f); self.assertEqual(len({l['id'] for l in f['layers']}), len(f['layers']))
            for n in server.builder.used_files(f): self.assertTrue((p / n).is_file(), (t['id'], n))
            for l in f['layers']: self.assertIn(l.get('font', 'label'), f['fonts'])

    def test_old_and_broken_files_do_not_break_the_list(self):
        import shutil
        old, bad = pathlib.Path(TMP.name) / 'fold1', pathlib.Path(TMP.name) / 'fbad1'; shutil.copytree(server.ROOT / 'examples/orange-tick', old); bad.mkdir(); (bad / 'face.json').write_text('[]')
        got = {x['face']['name']: x['face'] for x in json.loads(call('/api/faces')[1])}
        self.assertEqual(got['橙刻']['background']['type'], 'color'); shutil.rmtree(old); shutil.rmtree(bad)

    def test_unused_fonts_are_not_packed(self):
        f = self.make(); f['fonts']['brush'] = 'fonts/MaShanZheng-Regular.ttf'
        self.assertNotIn('fonts/MaShanZheng-Regular.ttf', server.builder.used_files(f))

    def test_bad_uploads(self):
        f = self.make()
        self.assertEqual(call(f'/api/faces/{f["id"]}/assets?name=a.png', 'POST', b'not a picture')[0], 400)
        self.assertEqual(call(f'/api/faces/{f["id"]}/assets?name=a.exe', 'POST', b'MZ')[0], 400)


class Preview(unittest.TestCase):
    def shown(self, focus):
        def adb(*a, timeout=20): return 0, 'preview ready' if 'logcat' in a else f'  mCurrentFocus=Window{{1 u0 {focus}}}' if 'window' in a else ''
        with mock.patch.object(watch, 'adb', adb), mock.patch.object(watch, 'install', lambda *a: ('x', True)), mock.patch.object(watch.time, 'sleep'):
            return watch.preview('a.apk', 'local.ow2.fx', lambda s: None)

    def test_tells_when_the_charging_screen_covers_it(self):
        self.assertTrue(self.shown('local.ow2.fx/studio.engine.PreviewActivity')); self.assertFalse(self.shown('SysUI.Charging'))


if __name__ == '__main__': unittest.main()
