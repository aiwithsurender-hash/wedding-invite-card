#!/usr/bin/env python3
"""Check a BUILT wedding invite before anyone sees it.

Usage:
    python3 qa_check.py path/to/index.html [--json out.json] [--max-kb N] [--hosted] [--strict-date]
                        [--layout off|quick|full] [--vps WxH,...] [--langs hi,en] [--sizes normal|big] [--layout-out DIR] [--sandbox] [--allow-demo-photos]

    --json         also write every check's status + detail and a summary line to this JSON file
    --max-kb       size limit in KB (default 2000; WARN above 1600)
    --hosted       the page will be put online with its own link: require og:title / og:description / og:image
                   (absolute https) within the first 300 KB and before the first embedded picture
    --strict-date  a wedding more than a day in the past = FAIL (default: WARN)
    --layout       quick (default) = the layout audit in hi + en, normal text, 360x800 + 402x758 (4 runs, ~4-5 min);
                   full = hi + en x normal + A+ x 4 phone sizes (16 runs, ~17 min); off = skip it.
                   Needs Node + Playwright; when they are missing the row says SKIP (never PASS).
    --vps / --langs / --sizes  narrow the layout audit to these phone sizes / languages / text sizes (normal, big = A+)
                   (e.g. --vps 360x800 --langs hi = ONE run, ~1 min);
                   the claude.ai short path runs one size per command (SKILL.md step 6). Sizes: 360x800, 402x758, 393x873, 320x700.
    --sandbox      last resort (the audit uses the skill's own font copies when Google Fonts is blocked): a
                   "web fonts" FAIL becomes a WARN that says the layout was measured in fallback fonts. On a normal computer a font
                   FAIL means connect and run again.
    --layout-out   folder for the layout audit's audit.json + screenshots of findings (default: a new temp folder, removed
                   again when the audit finds nothing)
    --allow-demo-photos  test builds only: photos copied from examples/photos/ do not fail the
                   "demo content" row. NEVER for a real family's invite.

Exit code 0 = no FAIL (WARN and SKIP rows allowed, and named in the summary), 1 = at least one FAIL, 2 = usage error.
Python 3.8+ standard library only. Base64 pictures are stripped before every text scan (speed, no false hits).
The config rules come from build.py's validate(), so build and check never disagree.
"""
import argparse, datetime, html as htmlmod, json, os, re, shutil, subprocess, sys, tempfile, time
from html.parser import HTMLParser
from urllib.parse import quote, urlsplit

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True  # keep the skill folder clean (no __pycache__)
import build  # noqa: E402  (one copy of the config rules)

B64 = re.compile(r'data:([\w/+.-]+);base64,([A-Za-z0-9+/=]+)')
DEV_DIGITS = re.compile('[०-९]')
SCRIPT_RE = re.compile(r'<script\b([^>]*)>(.*?)</script\s*>', re.S | re.I)
STYLE_RE = re.compile(r'<style\b[^>]*>(.*?)</style\s*>', re.S | re.I)
CFG_RE = re.compile(r'/\*@CONFIG\*/\s*var CONFIG = (.*?);\s*/\*@END CONFIG\*/', re.S)
PAINT_RE = re.compile(r'/\*@PAINT\*/\s*var PAINT = (.*?);\s*/\*@END PAINT\*/', re.S)
URL_RE = re.compile(r'''https?://[^\s"'<>`)\\]+''')
TEXT_INPUTS = {'', 'text', 'email', 'tel', 'url', 'number', 'search', 'password', 'date', 'datetime-local', 'time', 'month', 'week', 'file'}


def allowed_url(u):
    """The only outside addresses an invite may hold (fixed rule: Maps directions + WhatsApp; plus fonts + XML namespaces)."""
    p = urlsplit(u)
    host = (p.hostname or '').lower()
    if p.scheme == 'https' and host == 'www.google.com' and p.path.startswith('/maps/dir/'):
        return 'Google Maps directions'
    if p.scheme == 'https' and host == 'wa.me':
        return 'WhatsApp'
    if p.scheme == 'https' and host in ('fonts.googleapis.com', 'fonts.gstatic.com'):
        return 'Google Fonts'
    if host == 'www.w3.org':
        return 'XML namespace'
    return None


class Tags(HTMLParser):
    """Counts element start tags in the static HTML (script / style bodies are not parsed as tags) and keeps the tags we inspect."""
    def __init__(self):
        HTMLParser.__init__(self, convert_charrefs=True)
        self.count, self.tags, self.title, self._in_title, self.text = 0, [], '', False, []
        self._skip = 0

    def handle_starttag(self, tag, attrs):
        self.count += 1
        self.tags.append((tag, dict((k, v if v is not None else '') for k, v in attrs), self.getpos()[0]))
        if tag == 'title':
            self._in_title = True
        if tag in ('script', 'style'):
            self._skip += 1

    def handle_startendtag(self, tag, attrs):
        self.count += 1
        self.tags.append((tag, dict((k, v if v is not None else '') for k, v in attrs), self.getpos()[0]))

    def handle_endtag(self, tag):
        if tag == 'title':
            self._in_title = False
        if tag in ('script', 'style') and self._skip:
            self._skip -= 1

    def handle_data(self, data):
        if self._in_title:
            self.title += data
        elif not self._skip:
            self.text.append(data)


class QA:
    def __init__(self):
        self.rows = []

    def add(self, name, status, detail):
        self.rows.append({'check': name, 'status': status, 'detail': detail})


def line_of(text, i):
    return text.count('\n', 0, i) + 1


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('html')
    ap.add_argument('--json')
    ap.add_argument('--max-kb', type=int, default=2000)
    ap.add_argument('--hosted', action='store_true')
    ap.add_argument('--strict-date', action='store_true')
    ap.add_argument('--layout', choices=['off', 'quick', 'full'], default='quick')
    ap.add_argument('--layout-out')
    ap.add_argument('--vps', help='phone sizes for the layout audit, e.g. 360x800 or 360x800,402x758 (default: the mode\'s own)')
    ap.add_argument('--langs', help='languages for the layout audit: hi, en or hi,en (default: both)')
    ap.add_argument('--sizes', help='text sizes for the layout audit: normal, big (= A+) or normal,big (default: the mode\'s own)')
    ap.add_argument('--sandbox', action='store_true', help="claude.ai sandbox: blocked web fonts = WARN, not FAIL (say so to the maker)")
    ap.add_argument('--allow-demo-photos', action='store_true', help='test builds only: example photos do not fail the demo-content row')
    a = ap.parse_args()
    if not os.path.isfile(a.html):
        print('file not found: %s' % a.html)
        sys.exit(2)

    raw = open(a.html, 'rb').read()
    full = raw.decode('utf-8', errors='replace')
    pic_bytes = sum(len(m.group(2)) for m in B64.finditer(full) if m.group(1).startswith('image/'))
    first_pic = re.search(r'data:image/[\w.+-]+;base64,', full)
    S = B64.sub(lambda m: 'data:%s;base64,B64' % m.group(1), full)  # base64 stripped; line numbers unchanged
    scripts = [(m.group(1), m.group(2), line_of(S, m.start())) for m in SCRIPT_RE.finditer(S)]
    js_all = '\n'.join(s[1] for s in scripts)
    css_all = '\n'.join(STYLE_RE.findall(S))
    P = Tags()
    try:
        P.feed(S)
        P.close()
    except Exception as e:  # malformed markup: report, keep going
        P.tags.append(('?', {}, 0))
        print('note: HTML parser stopped early: %s' % e)
    q = QA()

    # 1 digits --------------------------------------------------------------------------------------
    hits = [m for m in DEV_DIGITS.finditer(S)]
    if hits:
        q.add('digits', 'FAIL', '%d Devanagari digit(s), first "%s" on line %d: "%s"' % (
            len(hits), hits[0].group(), line_of(S, hits[0].start()), S[max(0, hits[0].start() - 30):hits[0].start() + 10].replace('\n', ' ')))
    else:
        q.add('digits', 'PASS', 'no Devanagari digits (0-9 only)')

    # 2 outside links -------------------------------------------------------------------------------
    meta_urls = set()
    for tag, at, ln in P.tags:
        if tag == 'meta' and re.match(r'(og|twitter):', at.get('property', '') or at.get('name', '')):
            meta_urls.add(at.get('content', ''))
    bad, kinds = [], set()
    for m in URL_RE.finditer(S):
        u = m.group().rstrip('.,;')
        if u in meta_urls:
            kinds.add('preview tag'); continue
        k = allowed_url(u)
        if k:
            kinds.add(k)
        else:
            bad.append('%s (line %d)' % (u, line_of(S, m.start())))
    forbidden = []
    if re.search(r'<form\b', S, re.I):
        forbidden.append('<form>')
    for tag, at, ln in P.tags:
        if tag == 'input' and at.get('type', '').lower() in TEXT_INPUTS:
            forbidden.append('<input type="%s"> line %d' % (at.get('type', ''), ln))
        if tag == 'textarea':
            forbidden.append('<textarea> line %d' % ln)
        if 'download' in at:
            forbidden.append('download attribute on <%s> line %d' % (tag, ln))
    for pat, what in ((r'\.download\s*=|setAttribute\(\s*[\'"]download', 'download set in JS'), (r'\.ics\b', '.ics file'),
                      (r'''(?i)(?:href\s*=\s*["']?\s*|["'`])(?:webcal|mailto|tel):''', 'webcal: / mailto: / tel: link')):
        mm = re.search(pat, S)
        if mm:
            forbidden.append('%s (line %d)' % (what, line_of(S, mm.start())))
    if bad or forbidden:
        q.add('outside links', 'FAIL', '; '.join((['not allowed: ' + ', '.join(bad[:5])] if bad else []) + forbidden[:5]))
    else:
        q.add('outside links', 'PASS', 'only: %s; no form, text input, download, .ics, mailto, tel' % ', '.join(sorted(kinds)))
    if a.hosted:
        og = {}
        for tag, at, ln in P.tags:
            pr = at.get('property', '')
            if tag == 'meta' and pr in ('og:title', 'og:description', 'og:image') and pr not in og:
                og[pr] = at.get('content', '')
        probs = []
        for pr in ('og:title', 'og:description', 'og:image'):
            mm = re.search(r'<meta[^>]+property\s*=\s*["\']%s["\']' % re.escape(pr), full)
            if pr not in og or not og[pr].strip() or not mm:
                probs.append('%s missing' % pr); continue
            byte_at = len(full[:mm.start()].encode('utf-8'))
            if byte_at > 300 * 1024:
                probs.append('%s at %d KB (must be in the first 300 KB)' % (pr, byte_at // 1024))
            if first_pic and mm.start() > first_pic.start():
                probs.append('%s comes after the first embedded picture' % pr)
        img = og.get('og:image', '')
        if img and not (urlsplit(img).scheme == 'https' and urlsplit(img).hostname):
            probs.append('og:image must be an absolute https URL (now "%s")' % img[:60])
        q.add('preview tags', 'FAIL' if probs else 'PASS', '; '.join(probs) if probs else 'og:title, og:description, og:image (https) early in the file')

    # 3 fonts ---------------------------------------------------------------------------------------
    fams, probs = [], []
    for tag, at, ln in P.tags:
        href, src = at.get('href', ''), at.get('src', '')
        if tag == 'link':
            rel = at.get('rel', '').lower()
            host = (urlsplit(href).hostname or '').lower()
            if 'stylesheet' in rel:
                if host == 'fonts.googleapis.com':
                    fams += re.findall(r'family=([^&:]+)', htmlmod.unescape(href))
                else:
                    probs.append('stylesheet %s (line %d)' % (href[:60], ln))
            elif re.match(r'(https?:)?//', href) and host not in ('fonts.googleapis.com', 'fonts.gstatic.com'):
                probs.append('<link %s> to %s (line %d)' % (rel, href[:60], ln))
        if tag == 'script' and src:
            probs.append('external script %s (line %d)' % (src[:60], ln))
        for k in ('src', 'href', 'xlink:href', 'poster', 'srcset', 'data'):
            v = at.get(k, '')
            if tag not in ('a', 'link') and re.match(r'\s*(https?:)?//', v):
                probs.append('<%s %s="%s"> (line %d)' % (tag, k, v[:50], ln))
    for pat, what in ((r'@import\b', '@import'), (r'url\(\s*["\']?\s*(https?:)?//', 'url(http...)')):
        mm = re.search(pat, css_all + '\n' + js_all, re.I)
        if mm:
            probs.append(what)
    if len(set(fams)) > 2:
        probs.append('%d font families (max 2): %s' % (len(set(fams)), ', '.join(sorted(set(f.replace('+', ' ') for f in fams)))))
    q.add('fonts', 'FAIL' if probs else 'PASS', '; '.join(probs) if probs else
          '%d Google Fonts famil%s (%s); nothing else loads from outside' % (len(set(fams)), 'y' if len(set(fams)) == 1 else 'ies', ', '.join(f.replace('+', ' ') for f in fams)))

    # 4 size ----------------------------------------------------------------------------------------
    kb = len(raw) / 1024.0
    share = 100.0 * pic_bytes / max(1, len(raw))
    st = 'FAIL' if kb > a.max_kb else 'WARN' if kb > 1600 else 'PASS'
    q.add('size', st, '%d KB (limit %d, warn above 1600); pictures = %d%% of the file' % (round(kb), a.max_kb, round(share)))

    # 5 nodes ---------------------------------------------------------------------------------------
    q.add('nodes', 'WARN' if P.count > 1100 else 'PASS',
          '%d element tags in the static HTML (warn above 1100); the DOM at rest is measured by the layout audit' % P.count)

    # 6 reduced motion ------------------------------------------------------------------------------
    css_rm = bool(re.search(r'@media[^{]*prefers-reduced-motion', css_all))
    js_rm = bool(re.search(r'''matchMedia\(\s*['"]\(\s*prefers-reduced-motion''', js_all))
    q.add('reduced motion', 'PASS' if css_rm and js_rm else 'FAIL',
          'CSS rule %s, JS matchMedia read %s' % ('found' if css_rm else 'MISSING', 'found' if js_rm else 'MISSING'))

    # 7 config + date / countdown -------------------------------------------------------------------
    cfg = None
    mm = CFG_RE.search(full)
    if not mm:
        q.add('config', 'FAIL', 'no /*@CONFIG*/ var CONFIG = {...}; /*@END CONFIG*/ block')
    else:
        try:
            cfg = json.loads(mm.group(1))
        except ValueError as e:
            q.add('config', 'FAIL', 'CONFIG is not valid JSON: %s' % e)
    if cfg is not None:
        errs, warns = build.validate(cfg, base=None, paintings=build.load_paintings())
        warns = [w for w in warns if not w.startswith('date: the wedding')]  # reported by the date row
        # the two outside links exactly as a guest's phone opens them, for a human to read
        wa = cfg.get('whatsapp') if isinstance(cfg.get('whatsapp'), dict) else {}
        num = build.wa_number(wa.get('number'))[0] if isinstance(wa.get('number'), (str, int)) else ''
        v = cfg.get('venue') if isinstance(cfg.get('venue'), dict) else {}
        city = cfg.get('city') if isinstance(cfg.get('city'), dict) else {}
        dest = v.get('mapsDestination') or ('%s, %s' % (((v.get('name') or {}).get('en') or ''), city.get('en') or ''))
        links = 'WhatsApp: %s · Maps: https://www.google.com/maps/dir/?api=1&destination=%s' % (
            ('wa.me/' + num) if num else 'wa.me/ (no number: the guest picks the chat)', quote(str(dest), safe=''))
        if errs:
            q.add('config', 'FAIL', '%d problem(s): %s · %s' % (len(errs), ' | '.join(errs[:4]), links))
        elif warns:
            q.add('config', 'WARN', ' | '.join(warns[:4]) + ' · ' + links)
        else:
            q.add('config', 'PASS', 'every key passes build.py validate() · ' + links)
        # demo content left in a real family's invite
        demo, left = build.demo_content(cfg)
        if a.allow_demo_photos:
            left = [x for x in left if not x.startswith('photos.')]
        if demo:
            q.add('demo content', 'WARN', 'this is the demo invite (the couple\'s names are the example\'s, Rohan & Meera)')
        elif left:
            q.add('demo content', 'FAIL', 'still the example\'s: ' + ' | '.join(left))
        else:
            q.add('demo content', 'PASS', 'no photo or line of the example invite%s' % (' (example photos allowed: --allow-demo-photos, test builds only)' if a.allow_demo_photos else ''))
        w = build.wedding_moment(cfg)
        d = cfg.get('date') if isinstance(cfg.get('date'), dict) else {}
        if w is None:
            q.add('date / countdown', 'FAIL', 'date.iso does not parse as YYYY-MM-DDTHH:MM:SS+05:30')
        else:
            same = (w.year, w.month, w.day, w.hour, w.minute) == tuple(d.get(k) for k in ('year', 'month', 'day', 'hour', 'minute'))
            now = datetime.datetime.now(datetime.timezone.utc)
            days = (w - now).total_seconds() / 86400.0
            when = '%s IST' % w.strftime('%a %d %b %Y, %I:%M %p').replace(' 0', ' ')
            if not same:
                q.add('date / countdown', 'FAIL', 'iso %s does not match day/month/year/hour/minute' % w.strftime('%Y-%m-%d %H:%M'))
            elif days < -1:
                q.add('date / countdown', 'FAIL' if a.strict_date else 'WARN', 'countdown target %s was %d days ago' % (when, int(-days)))
            else:
                q.add('date / countdown', 'PASS', 'countdown target %s, %s; iso = the five numbers' % (
                    when, 'in %d days' % int(days) if days >= 1 else 'today (or just passed)'))

    # 8 date strings --------------------------------------------------------------------------------
    mm = re.search(r'\btoLocale(?:Date|Time)?String\b|\bIntl\s*\.\s*DateTimeFormat\b', js_all)
    if mm:
        q.add('date strings', 'FAIL', '%s in a script: dates must be written by the template (digits 0-9, fixed words)' % mm.group())
    else:
        q.add('date strings', 'PASS', 'no toLocale*String / Intl.DateTimeFormat in the scripts')

    # 9 build hygiene -------------------------------------------------------------------------------
    probs = []
    if '@slot:' in S:
        probs.append('@slot: marker left (line %d): build with build.py' % line_of(S, S.index('@slot:')))
    pm = PAINT_RE.search(full)
    paint = None
    if not pm:
        probs.append('no /*@PAINT*/ block')
    else:
        try:
            paint = json.loads(pm.group(1))
        except ValueError:
            probs.append('PAINT block is not valid JSON')
    if isinstance(paint, dict):
        if not paint:
            probs.append('PAINT block is empty (paintings not embedded)')
        empty = [n for n, v in paint.items() if not (isinstance(v, dict) and re.match(r'data:image/[\w.+-]+;base64,.', v.get('src', '')))]
        if empty:
            probs.append('paintings without src: %s' % ', '.join(empty[:6]))
        used = set(re.findall(r'data-paint="([\w-]+)"', S))
        missing = sorted(n for n in used if n not in paint)
        if missing:
            probs.append('paintings used but not embedded: %s' % ', '.join(missing[:6]))
    if isinstance(cfg, dict):
        ph = cfg.get('photos') or {}
        emp = [k for k, v in ph.items() if not (isinstance(v, str) and re.match(r'data:image/[\w.+-]+;base64,.', v))]
        if emp:
            probs.append('photos not embedded: %s' % ', '.join(emp))
        c = cfg.get('couple') or {}
        tl = 'en' if cfg.get('lang') == 'en' else 'hi'   # an English-first invite has the English names in its title
        names = [((c.get(w) or {}).get(tl) or '') for w in ('groom', 'bride')]
        if not all(n and n in P.title for n in names):
            probs.append('<title> "%s" does not hold both names' % P.title.strip()[:60])
    if not any(t == 'html' and at.get('lang') for t, at, ln in P.tags):
        probs.append('<html lang> missing')
    if not any(t == 'meta' and at.get('name', '').lower() == 'viewport' for t, at, ln in P.tags):
        probs.append('viewport meta missing')
    q.add('build hygiene', 'FAIL' if probs else 'PASS', '; '.join(probs) if probs else
          'no slot markers; %d paintings + %d photos embedded; title, lang, viewport present' % (len(paint or {}), len((cfg or {}).get('photos') or {})))

    # 10 forbidden words / UI -----------------------------------------------------------------------
    vis = re.sub(r'<!--.*?-->', ' ', S, flags=re.S)
    vis = re.sub(r'/\*.*?\*/', ' ', vis, flags=re.S)
    probs = []
    mm = re.search(r'(?i)\brsvp\b', vis)
    if mm:
        probs.append('"RSVP" (line %d)' % line_of(vis, mm.start()))
    mm = re.search(r'(?i)add[\s_-]*to[\s_-]*(?:google\s*|apple\s*|your\s*)?calendar|addtocalendar|calendar\s+invite|कैलेंडर', vis)
    if mm:
        probs.append('add-to-calendar wording "%s" (line %d)' % (mm.group(), line_of(vis, mm.start())))
    q.add('forbidden words', 'FAIL' if probs else 'PASS', '; '.join(probs) if probs else 'no RSVP, no add-to-calendar wording')

    # 11 script syntax ------------------------------------------------------------------------------
    node = shutil.which('node')
    inline = [(at, body, ln) for at, body, ln in scripts if 'src=' not in at.lower() and body.strip()]
    if not node:
        q.add('script syntax', 'SKIP', 'node not on PATH: inline scripts not syntax-checked')
    else:
        bad = []
        tmp = tempfile.mkdtemp(prefix='invite-js-')
        try:
            for i, (at, body, ln) in enumerate(inline):
                p = os.path.join(tmp, 's%d.js' % i)
                with open(p, 'w', encoding='utf-8') as f:
                    f.write(body)
                r = subprocess.run([node, '--check', p], stdout=subprocess.PIPE, stderr=subprocess.PIPE, universal_newlines=True)
                if r.returncode:
                    msg = [x for x in r.stderr.splitlines() if 'Error' in x]
                    bad.append('script %d (line %d): %s' % (i + 1, ln, (msg[0] if msg else r.stderr.strip()[:120])))
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
        q.add('script syntax', 'FAIL' if bad else 'PASS', '; '.join(bad) if bad else '%d inline scripts parse (node --check)' % len(inline))

    # 12 layout -------------------------------------------------------------------------------------
    layout = None
    if a.layout == 'off':
        q.add('layout', 'SKIP', 'layout audit not run: --layout off')
    elif not node:
        q.add('layout', 'SKIP', 'layout audit not run: Node / Playwright not available here')
    else:
        out = a.layout_out or tempfile.mkdtemp(prefix='invite-layout-')
        own_tmp = not a.layout_out
        cmd = [node, os.path.join(HERE, 'layout_audit.mjs'), os.path.abspath(a.html), '--out', out, '--clean', 'none']
        if a.layout == 'quick':
            cmd.append('--quick')
        if a.vps:
            cmd += ['--vps', a.vps]
        if a.langs:
            cmd += ['--langs', a.langs]
        if a.sizes:
            cmd += ['--sizes', a.sizes]
        if shutil.which('nice'):
            cmd = ['nice', '-n', '10'] + cmd
        t0 = time.time()
        if a.vps or a.langs or a.sizes:
            desc = 'narrowed: %s, %s, %s' % (a.vps or 'default phone sizes', a.langs or 'hi,en', a.sizes or 'normal text')
        else:
            desc = '4 runs, ~4-5 min' if a.layout == 'quick' else '16 runs, ~17 min'
        print('running the layout audit (%s, %s) ...' % (a.layout, desc), flush=True)
        r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, universal_newlines=True)
        secs = time.time() - t0
        jp = os.path.join(out, 'audit.json')
        if r.returncode == 3:
            q.add('layout', 'SKIP', 'layout audit not run: Node / Playwright not available here (%s)' % (r.stderr.strip().splitlines() or [''])[-1][:100])
        elif r.returncode != 0 or not os.path.isfile(jp):
            q.add('layout', 'FAIL', 'layout audit crashed (exit %d): %s' % (r.returncode, (r.stderr.strip().splitlines() or ['no output'])[-1][:140]))
        else:
            layout = json.load(open(jp, encoding='utf-8'))
            c = layout.get('counts', {})
            per = ', '.join('%s %d' % (p['combo'], p['findings']) for p in c.get('perRun', []))
            bits = ['%d runs in %d s' % (c.get('runs', 0), secs), 'findings per run: %s' % per]
            if c.get('unique'):
                bits.append('%d unique %s' % (c['unique'], json.dumps(c.get('byCheck', {}))))
            if c.get('pageErrors'):
                bits.append('%d page errors' % c['pageErrors'])
            if c.get('stateErrors'):
                bits.append('%d states could not be driven' % c['stateErrors'])
            if c.get('domArrivedMax'):
                bits.append('DOM at rest %d nodes' % c['domArrivedMax'])
            bits.append('report: %s' % jp)
            st = 'FAIL' if (c.get('raw') or c.get('unique') or c.get('pageErrors')) else 'WARN' if c.get('stateErrors') else 'PASS'
            if st == 'PASS' and own_tmp:   # nothing to look at = no temp folder left behind
                shutil.rmtree(out, ignore_errors=True)
                bits[-1] = 'report: removed (temp folder, no findings)'
            q.add('layout', st, '; '.join(bits))
            # did the page's two web fonts really load in the audit's browser? (FAIL = the geometry was measured in fallback fonts)
            fo = c.get('fonts')
            if not fo:
                q.add('web fonts', 'SKIP', 'not checked: this layout audit has no web-font check')
            else:
                fams = ', '.join('%s = %s %s' % (x.get('role'), x.get('family'), x.get('weight')) for x in fo.get('families', []))
                if fo.get('status') == 'PASS':
                    q.add('web fonts', 'PASS', '%s loaded in all %d runs' % (fams, fo.get('runs', 0)))
                elif a.sandbox:
                    q.add('web fonts', 'WARN', 'NOT loaded in %d of %d runs (--sandbox: the fonts are blocked here): the layout row was measured in FALLBACK fonts, so text widths can differ from the real page; tell the maker; a real-font check needs a normal computer' % (fo.get('fontsNotLoaded', 0), fo.get('runs', 0)))
                else:
                    q.add('web fonts', 'FAIL', 'NOT loaded in %d of %d runs: %s; the layout row above was measured in fallback fonts (offline?): connect and run again' % (fo.get('fontsNotLoaded', 0), fo.get('runs', 0), '; '.join(fo.get('missing', []))[:200]))

    # table + summary -------------------------------------------------------------------------------
    w = max(len(r['check']) for r in q.rows)
    print('%-*s  %-6s %s' % (w, 'check', 'status', 'detail'))
    for r in q.rows:
        print('%-*s  %-6s %s' % (w, r['check'], r['status'], r['detail']))
    fails = [r['check'] for r in q.rows if r['status'] == 'FAIL']
    warns = [r['check'] for r in q.rows if r['status'] == 'WARN']
    skips = [r['check'] for r in q.rows if r['status'] == 'SKIP']
    if fails:
        summary = 'FAIL: %s' % ', '.join(fails)
    else:
        summary = 'PASS'
        extra = []
        if warns:
            extra.append('%d warning%s: %s' % (len(warns), '' if len(warns) == 1 else 's', ', '.join(warns)))
        if skips:
            extra.append('%d check%s skipped: %s' % (len(skips), '' if len(skips) == 1 else 's', ', '.join(skips)))
        if extra:
            summary += ' (%s)' % '; '.join(extra)
    if fails and (warns or skips):
        summary += ' (also WARN: %s; SKIP: %s)' % (', '.join(warns) or 'none', ', '.join(skips) or 'none')
    print(summary)
    if a.json:
        with open(a.json, 'w', encoding='utf-8') as f:
            json.dump({'file': os.path.abspath(a.html), 'at': datetime.datetime.now(datetime.timezone.utc).isoformat(),
                       'checks': q.rows, 'summary': summary, 'layout_counts': (layout or {}).get('counts')}, f, ensure_ascii=False, indent=1)
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
