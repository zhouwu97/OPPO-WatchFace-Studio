"""Pack low-power (MCU) watch face resources. Pure byte work: every picture is drawn by the editor."""
import hashlib, io, pathlib, struct, zipfile
from PIL import Image, ImageDraw

TEMPLATE_SHA = '20a3811ec35a3c577ead6e62b2b160271dea4b4ae8d978fc26c811ce40c64e60'
SCREEN, PREVIEW = (372, 430), (268, 308)
STATIC, ROTATION, INDICATOR = 1, 2, 3
SOURCES = {'hour10': 2, 'hour1': 3, 'minute10': 10, 'minute1': 11, 'hourHand': 1, 'minuteHand': 9, 'secondHand': 13}
MAX_STYLE = 1_000_000  # The largest layout shipped with the watch is about this size.


def uid(package):
    return hashlib.md5(package.encode(), usedforsecurity=False).hexdigest().encode()


def rgb565(im):
    d = im.convert('RGB').tobytes()
    return b''.join(struct.pack('<H', (d[i] >> 3) << 11 | (d[i+1] >> 2) << 5 | d[i+2] >> 3) for i in range(0, len(d), 3))


def rgba4444(im):
    d, out = im.convert('RGBA').tobytes(), bytearray()
    for i in range(0, len(d), 4):
        a = d[i+3]
        r, g, b = (round(d[i+k] * a / 255 / 17) for k in range(3))
        out += struct.pack('<H', r << 12 | g << 8 | b << 4 | round(a / 17))
    return bytes(out)


def picture(im, alpha):
    data = rgba4444(im) if alpha else rgb565(im)
    return struct.pack('<HHHHI', *im.size, 6 if alpha else 4, 0, len(data) + 4) + b'\0' * 4 + data


def head(kind, source, size, index):
    return struct.pack('<IIIHH', kind, source, 0, size, index)


def style(background, widgets, images):
    """widgets: [{kind:'digit'|'hand', source, x, y, images:[i], rx, ry}]. images: PIL RGBA list."""
    blobs = [picture(background.convert('RGB').resize(SCREEN), False)] + [picture(i, True) for i in images]
    at, offset = [], 0
    for b in blobs:
        at.append(offset); offset += len(b)
    elements = [head(STATIC, 0, 40, 0) + struct.pack('<IIhhHHII', 0, 0, 0, 0, 0xFFFF, 0, at[0], 0)]
    for n, w in enumerate(widgets, 1):
        src, pos = SOURCES[w['source']], struct.pack('<IIhhHH', 0, 0, int(w['x']), int(w['y']), 0xFFFF, 0)
        refs = [at[1 + i] for i in w['images']]
        if w['kind'] == 'digit':
            need = {'hour10': 3, 'minute10': 6}.get(w['source'], 10)
            if len(refs) != need:
                raise ValueError(f"{w['source']} needs {need} pictures")
            elements.append(head(INDICATOR, src, 36 + 4 * need, n) + pos + struct.pack(f'<I{need}I', need, *refs))
        else:
            elements.append(head(ROTATION, src, 44, n) + pos + struct.pack('<HHHHI', int(w['rx']), int(w['ry']), 0, 360, refs[0]))
    body = b''.join(elements)
    if offset + len(body) + 24 > MAX_STYLE:
        raise ValueError('轻智能图片太大，请缩小时间字号或指针')
    return struct.pack('<6I', 0x12345678, len(elements), len(body), offset, 0, 24 + len(body)) + body + b''.join(blobs)


def parse(b):
    """Read a layout back. Used by the tests and by the build check."""
    magic, count, size, length, _, _ = struct.unpack_from('<6I', b)
    assert magic == 0x12345678 and 24 + size + length == len(b), 'layout length'
    base, o, out = 24 + size, 24, []
    for _ in range(count):
        kind, src, _, n, index = struct.unpack_from('<IIIHH', b, o)
        x, y = struct.unpack_from('<hh', b, o + 24)
        if kind == STATIC: refs = struct.unpack_from('<I', b, o + 32)
        elif kind == ROTATION: refs = struct.unpack_from('<I', b, o + 40)
        elif kind != INDICATOR: refs = ()  # Official faces use more kinds than we write.
        else: refs = struct.unpack_from('<%dI' % struct.unpack_from('<I', b, o + 32)[0], b, o + 36)
        pics = []
        for r in refs:
            w, h, fmt, _, ln = struct.unpack_from('<HHHHI', b, base + r)
            assert ln == w * h * 2 + 4 and base + r + 12 + ln <= len(b), 'picture bounds'
            pics.append((w, h, fmt))
        out.append({'kind': kind, 'source': src, 'x': x, 'y': y, 'pics': pics})
        o += n
    assert o == base, 'element length'
    return out


def frame(im):
    im = im.convert('RGB').resize(PREVIEW, Image.Resampling.LANCZOS)
    mask = Image.new('L', PREVIEW, 0)
    ImageDraw.Draw(mask).rounded_rectangle((1, 1, 266, 306), 49, fill=255)
    out = Image.new('RGB', PREVIEW)
    out.paste(im, mask=mask)
    ImageDraw.Draw(out).rounded_rectangle((1, 1, 266, 306), 49, outline='#555555', width=3)
    return out


def write(template, dest, package, title, build_no, background, preview, widgets, images):
    raw = pathlib.Path(template).read_bytes()
    if hashlib.sha256(raw).hexdigest() != TEMPLATE_SHA:
        raise ValueError('参考表盘版本不同，不能生成轻智能资源')
    dest = pathlib.Path(dest); dest.mkdir(parents=True, exist_ok=True)
    name = title.encode('utf-8')
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        read = lambda n: z.read(f'assets/mcu-430x372/{n}.bin')
        meta = bytearray(read('setting'))
        assert len(meta) == 256 and meta[16:48] == uid('com.heytap.wearable.watchface.activity')
        meta[16:48] = uid(package)
        # A new version makes the watch fetch the new pictures.
        meta[48:52] = f'{1 + build_no // 10 % 9}.{build_no % 10}'.encode() + b'\0'
        meta[52] = 1
        (dest / 'setting.bin').write_bytes(meta)
        for n in ('font_cn0', 'font_cn1', 'font_cn2', 'font_en'):
            table = read(n); size, start = struct.unpack_from('<II', table, 24)
            assert start == 32 and len(table) == start + size
            (dest / f'{n}.bin').write_bytes(table[:24] + struct.pack('<II', len(name), start) + name)
        original = read('preview'); pixels = rgb565(frame(preview))
        assert struct.unpack_from('<HH', original) == PREVIEW and len(original) == 16 + len(pixels)
        (dest / 'preview.bin').write_bytes(original[:16] + pixels)
    data = style(background, widgets, images)
    parse(data)
    (dest / 'style0.bin').write_bytes(data)
    return data
