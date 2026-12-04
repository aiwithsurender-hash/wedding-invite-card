#!/usr/bin/env python3
"""Make one family photo small enough for the invite (the whole page must stay under ~2 MB; ~300 KB for ALL photos together).

    python3 scripts/shrink_photo.py IN.jpg OUT.jpg [--max 720] [--kb 75]

Keeps the picture's shape (the page crops it); only the longest side is limited to --max pixels and the JPEG quality is lowered
until the file is <= --kb KB. Targets per photo (references/01-intake.md section 6): portrait ~75, each window photo ~60,
mehendi game photo ~100 (use --max 973 for it). Tries, in order: Python Pillow (if importable) -> ImageMagick (`magick` or
`convert`) -> macOS `sips`. If none exists it exits 3 with one line: then tell the maker, never build with a big photo.
Exit codes: 0 done and within --kb; 1 done but still over --kb (a WARN: lower --max or --kb and run again); 3 no tool; 2 usage.
This script only READS IN and WRITES OUT; build.py stays standard-library only and never calls it.
"""
import os, shutil, subprocess, sys, tempfile


def kb(p):
    return os.path.getsize(p) / 1024.0


def with_pillow(src, dst, mx, target):
    from PIL import Image, ImageOps          # ImportError = try the next tool
    im = ImageOps.exif_transpose(Image.open(src)).convert('RGB')
    q, side = 82, mx
    while True:
        w, h = im.size
        s = min(1.0, side / float(max(w, h)))
        r = im.resize((max(1, int(w * s)), max(1, int(h * s))), Image.LANCZOS) if s < 1 else im
        r.save(dst, 'JPEG', quality=q, optimize=True, progressive=True)
        if kb(dst) <= target or (q <= 30 and side <= 360):
            return
        if q > 30:
            q -= 8
        else:
            side = int(side * 0.85)


def with_cmd(tool, src, dst, mx, target):
    q, side = 80, mx
    while True:
        if tool == 'sips':
            cmd = ['sips', '-Z', str(side), '-s', 'format', 'jpeg', '-s', 'formatOptions', str(q), src, '--out', dst]
        else:
            cmd = ([tool] if tool == 'convert' else [tool, 'convert']) + [src + '[0]', '-auto-orient', '-resize', '%dx%d>' % (side, side), '-strip', '-quality', str(q), dst]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if kb(dst) <= target or (q <= 30 and side <= 360):
            return
        if q > 30:
            q -= 10
        else:
            side = int(side * 0.85)


def main():
    a = sys.argv[1:]
    mx, target = 720, 75
    for flag in ('--max', '--kb'):
        if flag in a:
            i = a.index(flag)
            try:
                v = int(a[i + 1])
            except Exception:
                print('usage: shrink_photo.py IN OUT [--max PX] [--kb KB]'); return 2
            del a[i:i + 2]
            if flag == '--max':
                mx = v
            else:
                target = v
    if len(a) != 2 or not os.path.isfile(a[0]):
        print('usage: shrink_photo.py IN OUT [--max PX] [--kb KB]'); return 2
    src, dst = a
    tmp = tempfile.mkdtemp(prefix='shrink-')
    out = os.path.join(tmp, 'o.jpg')
    used = None
    try:
        try:
            with_pillow(src, out, mx, target); used = 'Pillow'
        except ImportError:
            pass
        if not used:
            for tool in ('magick', 'convert', 'sips'):
                if shutil.which(tool):
                    try:
                        with_cmd(tool, src, out, mx, target); used = tool; break
                    except Exception:
                        continue
        if not used:
            print('no image tool here (Pillow, ImageMagick, sips): cannot shrink %s. Tell the maker; do not build with a big photo.' % os.path.basename(src))
            return 3
        shutil.copyfile(out, dst)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    n = kb(dst)
    print('%s -> %s: %.0f KB (target <= %d KB) with %s' % (os.path.basename(src), os.path.basename(dst), n, target, used))
    return 0 if n <= target else 1


if __name__ == '__main__':
    sys.exit(main())
