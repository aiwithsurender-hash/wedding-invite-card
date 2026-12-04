#!/usr/bin/env python3
"""Build one wedding invite from the master template.

Usage:
    python3 build.py CONFIG.json [--out DIR] [--template PATH] [--date dial|dhol|scratch] [--cards filled|paper]
                     [--shutters sage|honey] [--music shagun|bhoopali|yaman|m0|none] [--photo KEY=FILE ...]
                     [--base-url https://name.example/] [--all-paintings]

    CONFIG.json   the invite's details (same shape as the CONFIG block in assets/invite.html;
                  see examples/rohan-meera.config.json). "photos" maps a key to a .jpg/.jpeg/.png/.webp file
                  path (relative to the config file) or to a ready data:image URI.
    --out DIR     folder for index.html (default: ./dist next to the config file)
    --template    master template (default: ../assets/invite.html next to this script)
    --date        overrides options.dateVariant for this build
    --cards       overrides options.cardStyle (paper = the default look)
    --shutters    overrides options.shutters (sage = default)
    --music       overrides options.music: shagun = the default; m0 = the older short tune (the music
                  engine is left out of the file); none = no tune at all (engine left out; the small sounds still play and the
                  music button becomes a sound on / off switch); bhoopali | yaman | shagun = a code-made santoor piece (engine kept)
    --photo       overrides one photo, e.g. --photo portrait=me.jpg
    --base-url    the address the page will live at (https, ending in "/"), e.g. https://rohan-meera.pages.dev/
                  Adds the link-preview tags right after <meta charset> (og:title, og:description, og:image =
                  BASE-URL + cover.jpg at 1200x630, og:url, twitter:card, description) so WhatsApp shows a card-like
                  preview; put cover.jpg (scripts/sending_kit.mjs) next to index.html on the host.
                  Without it the page is exactly as before (no preview tags).
    --all-paintings  embed EVERY painting in assets/paintings/manifest.json, not only the ones this build uses, so a function
                  with any icon can be added to the built page later without the skill folder (the export template; ~+170 KB)

What it does (Python 3.8+ standard library only):
    1. reads the config, fills the option defaults (dateVariant dial, cardStyle paper, moments windows, map baraat,
       dialLine pandit, shutters sage, music shagun; greetings {} when missing);
    2. VALIDATES it: every problem is printed as one plain line naming the key and what to write, all together,
       and the build stops with exit code 2; warnings are printed and the build goes on (validate() below holds
       the rules; scripts/qa_check.py imports the same function, so there is ONE copy of them);
    3. embeds every photo as base64 (already-compressed files go in as they are);
    4. replaces the CONFIG block between /*@CONFIG*/ and /*@END CONFIG*/ in the template;
    5. embeds as data URIs only the paintings (assets/paintings/*.webp) the kept blocks use;
    6. keeps only the chosen variant of every slot  (<!-- @slot:NAME variant:X --> ... <!-- @end -->
       in HTML and /* @slot:NAME variant:X */ ... /* @end */ in CSS / JS) and deletes the other blocks;
    7. sets the page title (and, with --base-url, the preview tags) and writes DIR/index.html, then prints its size;
    8. always writes DIR/share-text.txt: the ready WhatsApp messages the HOST family sends with the link (Hindi and
       English, short and full), with {LINK} where the link goes (filled in when --base-url is given).
Next step after every build: python3 qa_check.py DIR/index.html
Then, for the preview image and the still cards (needs Node + Playwright): node sending_kit.mjs DIR/index.html
"""
import argparse, base64, datetime, hashlib, html as htmlmod, json, mimetypes, os, re, shlex, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
# slot names / variants are lower-case words (date, dial, ...): an upper-case example such as "@slot:NAME variant:X" in a comment is never a slot
SLOT_HTML = re.compile(r'<!-- @slot:([a-z][a-z0-9-]*) variant:([a-z][a-z0-9-]*) -->\n?(.*?)<!-- @end -->\n?', re.S)
SLOT_CODE = re.compile(r'/\* @slot:([a-z][a-z0-9-]*) variant:([a-z][a-z0-9-]*) \*/\n?(.*?)/\* @end \*/\n?', re.S)
CFG = re.compile(r'/\*@CONFIG\*/.*?/\*@END CONFIG\*/', re.S)
PNT = re.compile(r'/\*@PAINT\*/.*?/\*@END PAINT\*/', re.S)

# photo types the page can show on every phone browser (explicit: older Pythons' mimetypes do not know .webp)
IMAGE_TYPES = {'.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp'}

# option -> allowed values (default first); see references/05-themes.md
OPTION_VALUES = {
    'dateVariant': ('dial', 'dhol', 'scratch'),
    'cardStyle': ('paper', 'filled'),
    'shutters': ('sage', 'honey'),
    'music': ('shagun', 'bhoopali', 'yaman', 'm0', 'none'),
    'dialLine': ('pandit', 'neutral'),
    'moments': ('windows',),
    'map': ('baraat',),
}
DEFAULT_ORDER = ('dateVariant', 'cardStyle', 'moments', 'map', 'dialLine', 'shutters', 'music')
IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
DEV_DIGITS = re.compile('[०-९]')
ISO_RE = re.compile(r'^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?\+05:30$')
DAY_RE = re.compile(r'^\d{4}-\d{2}-\d{2}$')
COLOUR_RE = re.compile(r'^#[0-9A-Fa-f]{6}$')
GREET_KEY_RE = re.compile(r'^[a-z0-9-]+$')
TEXT_HINT = '{"hi": "...", "en": "..."}'
# a ready photo data URI must be one of the picture types the page shows everywhere (no svg: it can carry script)
DATA_IMG_RE = re.compile(r'^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=\s]+$')
# a Maps share link or any web address is not a place: venue.mapsDestination must be the place name and city as text
MAPS_URL_RE = re.compile(r'(?i)(://|^\s*(https?:|www\.)|maps\.app\.goo\.gl|goo\.gl/|google\.[a-z.]+/maps|^\s*(?:[\w-]+\.)+[a-z]{2,}(?:[/:?#]\S*)?\s*$)')
EXAMPLE = os.path.join(HERE, '..', 'examples', 'rohan-meera.config.json')
# the measured lengths (characters as len() counts them; references/02-wording-deck.md section 3, the venue / landmark / names from the
# example config). Longer only WARNS: run the layout audit (qa_check.py) before you promise it fits.
# (parents, families, from: the longer lines of a minimal-wording test config, layout audit 0 findings)
# (who: the example's own "कॉलेज के दोस्त" / "College friends" = 14 / 15; layout audit full 0 findings)
CAPS = {'parents': (53, 44), 'families': (25, 30), 'from': (34, 45), 'greeting': (23, 34), 'fun': (45, 51), 'dress': (17, 16),
        'tag': (14, 12), 'cap': (14, 15), 'who': (14, 15), 'blessing': (20, 31), 'whatsapp': (81, 105), 'venue': (40, 40),
        'landmark': (13, 15), 'name': (9, 9)}


def apply_defaults(cfg):
    """Fill the option defaults in place (a correct config's values are never changed)."""
    opts = cfg.setdefault('options', {})
    if isinstance(opts, dict):
        for k in DEFAULT_ORDER:
            opts.setdefault(k, OPTION_VALUES[k][0])
    cfg.setdefault('greetings', {})  # the template also copes without it; {} keeps the built CONFIG explicit
    return cfg


def load_paintings(template=None):
    pdir = os.path.join(os.path.dirname(os.path.abspath(template or os.path.join(HERE, '..', 'assets', 'invite.html'))), 'paintings')
    try:
        with open(os.path.join(pdir, 'manifest.json'), encoding='utf-8') as f:
            return set(json.load(f))
    except (OSError, ValueError):
        return None


def wedding_moment(cfg):
    """The wedding start as an aware datetime (India time) from date.iso, or None if it does not parse."""
    d = cfg.get('date') if isinstance(cfg, dict) else None
    m = ISO_RE.match(d.get('iso', '')) if isinstance(d, dict) and isinstance(d.get('iso'), str) else None
    if not m:
        return None
    try:
        return datetime.datetime(int(m.group(1)), int(m.group(2)), int(m.group(3)), int(m.group(4)), int(m.group(5)),
                                 int(m.group(6) or 0), tzinfo=IST)
    except ValueError:
        return None


def _is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def wa_number(raw):
    """(digits for wa.me, warning or None, error or None) for whatsapp.number.

    wa.me reads the FIRST digits as the country code, so a 10-digit Indian mobile typed without 91 ("9812345678") would open
    country 98. Rules: "+" or "00" in front = the country code follows (kept); a single leading 0 (the trunk 0 of "09812345678")
    is dropped; exactly 10 digits left = an Indian mobile: 91 is added (with a warning); under 10 or over 15 digits = an error."""
    s = str(raw if raw is not None else '').strip()
    digits = re.sub(r'\D', '', s)
    if not digits:
        return '', None, None
    intl = s.startswith('+') or digits.startswith('00')
    if digits.startswith('00'):
        digits = digits[2:]
    elif not intl and digits.startswith('0'):
        digits = digits.lstrip('0')
    note = None
    if not intl and len(digits) == 10:
        digits = '91' + digits
        note = ('whatsapp.number: "%s" has no country code; added India\'s 91 (wa.me/%s). If this is not an Indian number, '
                'write it with its country code, e.g. "+44 7700 900123".' % (s, digits))
    if len(digits) < 10 or len(digits) > 15:
        return digits, None, ('whatsapp.number: "%s" gives %d digits; write the country code + number, e.g. "919812345678" or "+91 98123 45678" '
                              '(or "" for no number).' % (s, len(digits)))
    return digits, note, None


_EXAMPLE_FP = None


def example_fingerprint():
    """The example invite's own values (examples/rohan-meera.config.json) + the sha256 of every examples/photos/* file."""
    global _EXAMPLE_FP
    if _EXAMPLE_FP is None:
        fp = {'cfg': {}, 'photos': {}}
        try:
            with open(EXAMPLE, encoding='utf-8') as f:
                fp['cfg'] = json.load(f)
        except (OSError, ValueError):
            pass
        pdir = os.path.join(os.path.dirname(EXAMPLE), 'photos')
        try:
            for n in sorted(os.listdir(pdir)):
                if os.path.splitext(n)[1].lower() in IMAGE_TYPES:
                    with open(os.path.join(pdir, n), 'rb') as f:
                        fp['photos'][hashlib.sha256(f.read()).hexdigest()] = n
        except OSError:
            pass
        _EXAMPLE_FP = fp
    return _EXAMPLE_FP


def photo_bytes(v, base=None):
    """The raw bytes of one photos entry (a data URI or a file path), or None."""
    if not isinstance(v, str) or not v:
        return None
    if v.startswith('data:'):
        try:
            return base64.b64decode(v.split(',', 1)[1])
        except (ValueError, IndexError):
            return None
    path = v if os.path.isabs(v) else os.path.join(base or '.', v)
    try:
        with open(path, 'rb') as f:
            return f.read()
    except OSError:
        return None


def demo_content(cfg, base=None):
    """(is_demo, [what is still the example's]) for one config.

    is_demo = the couple's names are the example's (then this IS the demo invite). Otherwise every leftover is named: a photo that
    is byte-identical to a file in examples/photos/, or greetings / blessings / landmarks / venue / whatsapp.text (and families,
    from, parents) still holding the example's values."""
    fp = example_fingerprint()
    ex = fp['cfg'] if isinstance(fp['cfg'], dict) else {}
    if not ex or not isinstance(cfg, dict):
        return False, []
    def names(c):
        c = c.get('couple') if isinstance(c.get('couple'), dict) else {}
        return [(c.get(w) or {}).get(l) for w in ('groom', 'bride') for l in ('hi', 'en') if isinstance(c.get(w), dict)]
    mine, theirs = names(cfg), names(ex)
    if mine and any(a and a in theirs for a in mine):
        return True, []
    left = []
    ph = cfg.get('photos') if isinstance(cfg.get('photos'), dict) else {}
    for k in sorted(ph):
        b = photo_bytes(ph[k], base)
        if b is not None and hashlib.sha256(b).hexdigest() in fp['photos']:
            left.append('photos.%s = examples/photos/%s (the demo couple)' % (k, fp['photos'][hashlib.sha256(b).hexdigest()]))
    def items(v):
        return v if isinstance(v, list) else list(v.items()) if isinstance(v, dict) else [v] if v else []
    for key in ('greetings', 'blessings', 'landmarks'):
        same = [x for x in items(cfg.get(key)) if x in items(ex.get(key))]
        if same:
            left.append('%s: %d of the example\'s %s' % (key, len(same), 'entries' if key == 'greetings' else 'items'))
    v, xv = cfg.get('venue') or {}, ex.get('venue') or {}
    if isinstance(v, dict) and isinstance(xv, dict) and (v.get('name') == xv.get('name') or (v.get('mapsDestination') and v.get('mapsDestination') == xv.get('mapsDestination'))):
        left.append('venue: the example\'s venue (%s)' % ((xv.get('name') or {}).get('en') or xv.get('mapsDestination')))
    w, xw = (cfg.get('whatsapp') or {}), (ex.get('whatsapp') or {})
    if isinstance(w, dict) and isinstance(xw, dict) and isinstance(w.get('text'), dict) and isinstance(xw.get('text'), dict):
        if any(w['text'].get(l) and w['text'].get(l) == xw['text'].get(l) for l in ('hi', 'en')):
            left.append('whatsapp.text: the example\'s wish (it names Rohan and Meera)')
    for key in ('families', 'from'):
        if cfg.get(key) and cfg.get(key) == ex.get(key):
            left.append('%s: the example\'s line' % key)
    pa, xp = cfg.get('parents') or {}, ex.get('parents') or {}
    if isinstance(pa, dict) and isinstance(xp, dict):
        for who in ('groom', 'bride'):
            if pa.get(who) and pa.get(who) == xp.get(who):
                left.append('parents.%s: the example\'s line' % who)
    return False, left


def validate(cfg, base=None, paintings=None, now=None):
    """Check a config. Returns (errors, warnings): lists of one-line, plain-English messages.

    base       folder the photo paths are relative to (None = photos must already be data:image URIs, as in a built file)
    paintings  set of painting names from assets/paintings/manifest.json (None = read the default manifest)
    now        an aware datetime for the "in the past" warning (default: the current time)
    """
    E, W = [], []
    if not isinstance(cfg, dict):
        return ['the config must be one JSON object { ... } (start from examples/rohan-meera.config.json).'], []
    if paintings is None:
        paintings = load_paintings()

    def text(v, key, required=True, warn_missing=None):
        if v is None:
            if required:
                E.append('%s: missing. Write %s (Hindi and English).' % (key, TEXT_HINT))
            elif warn_missing:
                W.append('%s: missing; %s' % (key, warn_missing))
            return
        if not isinstance(v, dict):
            E.append('%s: must be %s with both languages, not %s.' % (key, TEXT_HINT, json.dumps(v, ensure_ascii=False)[:40]))
            return
        for lang, word in (('hi', 'Hindi (Devanagari)'), ('en', 'English')):
            s = v.get(lang)
            if not isinstance(s, str) or not s.strip():
                E.append('%s.%s: missing or empty. Write the %s text.' % (key, lang, word))

    def obj(key):
        v = cfg.get(key)
        return v if isinstance(v, dict) else {}

    # --- names and family lines ---
    if not isinstance(cfg.get('couple'), dict):
        E.append('couple: missing. Write {"groom": %s, "bride": %s}.' % (TEXT_HINT, TEXT_HINT))
    else:
        for who in ('groom', 'bride'):
            text(cfg['couple'].get(who), 'couple.%s' % who)
    # parents: optional (the couple may host); a missing or empty line leaves the hero with no blank line or gap
    par = cfg.get('parents')
    if par is not None and not isinstance(par, dict):
        E.append('parents: must be {"groom": %s, "bride": %s} (or leave it out when the couple hosts).' % (TEXT_HINT, TEXT_HINT))
    else:
        par = par or {}
        for who in ('groom', 'bride'):
            v = par.get(who)
            empty = v is None or (isinstance(v, dict) and not any(isinstance(v.get(l), str) and v.get(l).strip() for l in ('hi', 'en')))
            if empty:
                W.append('parents.%s: none given; the guest sees no parents\' line under the %s\'s name (fine when the couple hosts).'
                         % (who, 'groom' if who == 'groom' else 'bride'))
            else:
                text(v, 'parents.%s' % who)
    for key in ('families', 'from', 'city', 'defaultGreeting'):
        text(cfg.get(key), key)
    venue = cfg.get('venue')
    if not isinstance(venue, dict):
        E.append('venue: missing. Write {"name": %s, "mapsDestination": "Venue name, City"}.' % TEXT_HINT)
    else:
        text(venue.get('name'), 'venue.name')
        md = venue.get('mapsDestination')
        if md is not None and (not isinstance(md, str) or not md.strip()):
            E.append('venue.mapsDestination: write the text that finds the venue in Google Maps, e.g. "Gulmohar Bagh, Jaipur" (or leave the key out).')
        elif isinstance(md, str) and MAPS_URL_RE.search(md):
            E.append('venue.mapsDestination: "%s" is a link, not a place. Write the place name and city as text, e.g. "Gulmohar Bagh, Jaipur" '
                     '(a Maps share link breaks the directions button).' % md.strip()[:60])
    if 'lang' in cfg and cfg['lang'] not in ('hi', 'en'):
        E.append('lang: %s is not a choice; write "hi" (Hindi first) or "en".' % json.dumps(cfg['lang'], ensure_ascii=False))

    # --- date ---
    d = cfg.get('date')
    if not isinstance(d, dict):
        E.append('date: missing. Write {"iso": "2026-12-11T19:00:00+05:30", "day": 11, "month": 12, "year": 2026, "hour": 19, "minute": 0}.')
    else:
        ok = True
        for k, ex in (('day', 11), ('month', 12), ('year', 2026), ('hour', 19), ('minute', 0)):
            v = d.get(k)
            if not isinstance(v, int) or isinstance(v, bool):
                E.append('date.%s: must be a whole number without quotes, e.g. %d (now: %s).' % (k, ex, json.dumps(v, ensure_ascii=False)))
                ok = False
        if ok:
            if not 1 <= d['month'] <= 12:
                E.append('date.month: %d is not a month; write 1-12.' % d['month']); ok = False
            if not 0 <= d['hour'] <= 23:
                E.append('date.hour: %d is not an hour; write 0-23 (7 PM = 19).' % d['hour']); ok = False
            if not 0 <= d['minute'] <= 59:
                E.append('date.minute: %d is not a minute; write 0-59.' % d['minute']); ok = False
        if ok:
            try:
                datetime.date(d['year'], d['month'], d['day'])
            except ValueError:
                E.append('date: %d-%02d-%02d is not a real day; check day, month and year.' % (d['year'], d['month'], d['day'])); ok = False
        iso = d.get('iso')
        if not isinstance(iso, str) or not iso.strip():
            E.append('date.iso: missing. Write the same moment in India time, e.g. "2026-12-11T19:00:00+05:30".'); ok = False
        elif not iso.endswith('+05:30'):
            E.append('date.iso: must end in +05:30 (India time), e.g. "2026-12-11T19:00:00+05:30" (now: "%s").' % iso); ok = False
        elif wedding_moment(cfg) is None:
            E.append('date.iso: "%s" is not in the form "YYYY-MM-DDTHH:MM:SS+05:30", e.g. "2026-12-11T19:00:00+05:30".' % iso); ok = False
        if ok:
            w = wedding_moment(cfg)
            if (w.year, w.month, w.day, w.hour, w.minute) != (d['year'], d['month'], d['day'], d['hour'], d['minute']):
                E.append('date.iso: says %s but day/month/year/hour/minute say %d-%02d-%02d %02d:%02d; make them the same moment '
                         '(the countdown follows iso, every date word follows the numbers).'
                         % (w.strftime('%Y-%m-%d %H:%M'), d['year'], d['month'], d['day'], d['hour'], d['minute']))
            else:
                now = now or datetime.datetime.now(datetime.timezone.utc)
                if w < now:
                    W.append('date: the wedding (%s IST) is in the past; the countdown and its title leave the page (the date card stays).' % w.strftime('%d %b %Y, %H:%M'))
                if d['hour'] < 4:
                    dw = date_words(cfg)
                    prev = datetime.date(d['year'], d['month'], d['day']) - datetime.timedelta(days=1)
                    W.append('date: %d:%02d is after midnight, so the invite says "%s, %s" (%s). If the family means the night of %d %s, '
                             'that is right; if they mean the evening, use the evening hour instead.'
                             % (d['hour'], d['minute'], dw['hi']['time'], dw['hi']['date'], dw['en']['date'], prev.day, MONTH_EN[prev.month - 1]))

    # --- places ---
    lm = cfg.get('landmarks')
    if lm is not None and not isinstance(lm, list):
        E.append('landmarks: must be a list of up to 3 short places on the way [%s, ...] (or leave it out).' % TEXT_HINT)
    elif not lm:
        W.append('landmarks: none; the map shows the painted town and the venue tag, with no landmark tags on the way.')
    elif len(lm) < 3:
        W.append('landmarks: %d of 3; the map shows only %s (the painted town stays the same).'
                 % (len(lm), 'that tag' if len(lm) == 1 else 'those 2 tags'))
    elif len(lm) > 3:
        E.append('landmarks: has %d items; the map has 3 tag places: keep the 3 that help most (a 4th would never be drawn).' % len(lm))
    if isinstance(lm, list):
        for i, v in enumerate(lm):
            text(v, 'landmarks[%d]' % i)

    # --- functions ---
    fns = cfg.get('functions')
    if not isinstance(fns, list) or not fns:
        E.append('functions: empty. Add at least one function card {"id", "icon", "date", "colour", "name", "time", "dress", "fun"} (references/01-intake.md section 4).')
        fns = []
    days, ids = [], set()
    for i, f in enumerate(fns):
        k = 'functions[%d]' % i
        if not isinstance(f, dict):
            E.append('%s: must be { ... } with id, date, name, time.' % k); continue
        fid = f.get('id')
        if not isinstance(fid, str) or not fid.strip():
            E.append('%s.id: missing. Write a short English id, e.g. "haldi".' % k)
        elif fid in ids:
            E.append('%s.id: "%s" is used twice; give every function its own id.' % (k, fid))
        else:
            ids.add(fid)
        fd = f.get('date')
        okd = isinstance(fd, str) and DAY_RE.match(fd)
        if okd:
            try:
                datetime.date(*map(int, fd.split('-')))
                days.append(fd)
            except ValueError:
                okd = False
        if not okd:
            E.append('%s.date: write the day as YYYY-MM-DD, e.g. "2026-12-09" (now: %s).' % (k, json.dumps(fd, ensure_ascii=False)))
        text(f.get('name'), k + '.name')
        text(f.get('time'), k + '.time')
        text(f.get('dress'), k + '.dress', required=False, warn_missing='the card shows an empty dress line.')
        text(f.get('fun'), k + '.fun', required=False, warn_missing='the card shows no fun line.')
        tags = f.get('tags')
        if tags is not None:
            if not isinstance(tags, list):
                E.append('%s.tags: must be a list [%s, ...].' % (k, TEXT_HINT))
            else:
                for j, t in enumerate(tags):
                    text(t, '%s.tags[%d]' % (k, j))
        col = f.get('colour')
        if not isinstance(col, str) or not COLOUR_RE.match(col):
            E.append('%s.colour: write a colour as #RRGGBB (6 hex digits), e.g. "#F2C94C" (now: %s).' % (k, json.dumps(col, ensure_ascii=False)))
        icon = f.get('icon')
        if icon is None:
            W.append('%s.icon: missing; the card shows an empty picture area.' % k)
        elif not isinstance(icon, str) or (paintings is not None and icon not in paintings):
            E.append('%s.icon: "%s" is not a painting; use one of these: haldi, mehendi, dholak, mandap, chandelier (list: assets/paintings/manifest.json).' % (k, icon))
    # the wedding card (icon "mandap" or id "wedding") against date.day / hour / minute
    if isinstance(d, dict) and all(isinstance(d.get(k), int) for k in ('year', 'month', 'day', 'hour', 'minute')):
        wday = '%04d-%02d-%02d' % (d['year'], d['month'], d['day'])
        hh, mm = d['hour'] % 12 or 12, d['minute']
        for i, f in enumerate(fns):
            if not isinstance(f, dict) or not (f.get('icon') == 'mandap' or f.get('id') == 'wedding'):
                continue
            if isinstance(f.get('date'), str) and DAY_RE.match(f['date']) and f['date'] != wday:
                W.append('functions[%d].date: the wedding card says %s but date says %s; the card and the date reveal should name the same day%s.'
                         % (i, f['date'], wday, ' (after midnight: see the date warning)' if d['hour'] < 4 else ''))
            t = f.get('time') if isinstance(f.get('time'), dict) else {}
            pat = r'(?<!\d)%d:%02d(?!\d)' % (hh, mm) if mm else r'(?<!\d)%d(?::00)?(?![\d:])' % hh
            if (t.get('hi') or t.get('en')) and not any(isinstance(t.get(l), str) and re.search(pat, t[l]) for l in ('hi', 'en')):
                W.append('functions[%d].time: "%s" does not show %d:%02d, the hour in date.hour / date.minute (the wheel and the date card say %d:%02d); make them the same.'
                         % (i, t.get('en') or t.get('hi'), hh, mm, hh, mm))
    if days and days != sorted(days):
        W.append('functions: not in date order (%s); guests swipe the cards left to right, so sort them by date and time.' % ', '.join(days))
    if len(fns) > 7:
        W.append('functions: %d cards; more than 7 is long to swipe.' % len(fns))

    # --- greetings ---
    gr = cfg.get('greetings')
    if gr is not None:
        if not isinstance(gr, dict):
            E.append('greetings: must be {"gupta": %s, ...} (or leave it out).' % TEXT_HINT)
        else:
            for gk, gv in gr.items():
                if not GREET_KEY_RE.match(gk):
                    E.append('greetings: the code "%s" must be lower-case English letters, digits or "-" (e.g. "gupta"); it is the part after # in the guest link.' % gk)
                text(gv, 'greetings.%s' % gk)

    # --- WhatsApp ---
    wa = cfg.get('whatsapp')
    if not isinstance(wa, dict):
        E.append('whatsapp: missing. Write {"number": "919812345678", "text": %s} (Roman letters in both).' % TEXT_HINT)
    else:
        text(wa.get('text'), 'whatsapp.text')
        num = wa.get('number')
        if num is not None and not isinstance(num, (str, int)):
            E.append('whatsapp.number: write the number as text, e.g. "919812345678" (or "" for no number).')
        else:
            digits, note, err = wa_number(num)
            if err:
                E.append(err)
            elif not digits:
                W.append('whatsapp.number: empty; the wish button opens WhatsApp without a receiver (the guest picks the chat).')
            elif note:
                W.append(note)
        t = wa.get('text')
        if isinstance(t, dict):
            for lang in ('hi', 'en'):
                s = t.get(lang) or ''
                bad = [c for c in s if unicodedata.category(c).startswith('L') and ord(c) > 0x24F]
                if bad:
                    W.append('whatsapp.text.%s: write it in plain Roman letters (fixed rule), found "%s".' % (lang, ''.join(bad[:6])))

    # --- photos, gallery, game ---
    photos = cfg.get('photos')
    if photos is None:
        photos = {}
    if not isinstance(photos, dict):
        E.append('photos: must be {"portrait": "photos/portrait.webp", ...}.'); photos = {}
    for pk, pv in photos.items():
        if not isinstance(pv, str) or not pv:
            E.append('photos.%s: write a file path, e.g. "photos/%s.jpg".' % (pk, pk)); continue
        if pv.startswith('data:'):
            if not DATA_IMG_RE.match(pv):
                E.append('photos.%s: a ready data URI must be a base64 JPEG, PNG or WebP picture ("data:image/jpeg;base64,...").' % pk)
            continue
        if base is None:
            E.append('photos.%s: not embedded (still a path: %s).' % (pk, pv)); continue
        ext = os.path.splitext(pv)[1].lower()
        if ext not in IMAGE_TYPES:
            E.append('photos.%s: "%s" is not a .jpg, .jpeg, .png or .webp file; convert it first (other types do not show on every phone).' % (pk, os.path.basename(pv)))
        path = pv if os.path.isabs(pv) else os.path.join(base, pv)
        if not os.path.isfile(path):
            E.append('photos.%s: file not found: %s (paths are relative to the config file).' % (pk, path))
    keys = ', '.join(sorted(photos)) or 'none yet'
    gal = cfg.get('gallery')
    if gal is not None and not isinstance(gal, list):
        E.append('gallery: must be a list of up to 2 {"photo", "cap", "alt"} items (or leave it out).')
    elif not gal:
        W.append('gallery: no photos; the "moments" section (the photo windows) and its divider are left out of the page.')
    elif len(gal) == 1:
        W.append('gallery: 1 photo; the guest sees ONE window, centred, with its caption (a second photo would add the second window).')
    elif len(gal) > 2:
        E.append('gallery: has %d items; the page has 2 photo windows: keep the best 2 (more would never be shown).' % len(gal))
    if isinstance(gal, list):
        for i, g in enumerate(gal):
            k = 'gallery[%d]' % i
            if not isinstance(g, dict):
                E.append('%s: must be {"photo": "walk", "cap": %s, "alt": %s}.' % (k, TEXT_HINT, TEXT_HINT)); continue
            if not isinstance(g.get('photo'), str) or g.get('photo') not in photos:
                E.append('%s.photo: %s is not a key in photos; add it to photos or use one of: %s.' % (k, json.dumps(g.get('photo'), ensure_ascii=False), keys))
            text(g.get('cap'), k + '.cap', required=False, warn_missing='the window has no caption.')
            text(g.get('alt'), k + '.alt', required=False, warn_missing='screen readers get no description of the photo.')
    opts = cfg.get('options')
    if opts is not None and not isinstance(opts, dict):
        E.append('options: must be { ... } (see references/05-themes.md).'); opts = {}
    opts = opts or {}
    if 'game' in opts and not isinstance(opts['game'], bool):
        E.append('options.game: write true or false without quotes (now: %s).' % json.dumps(opts['game'], ensure_ascii=False))
    # a family setting for the sending kit only (the web invite does not read it); off when missing, never filled in
    if 'kitHonorifics' in opts and not isinstance(opts['kitHonorifics'], bool):
        E.append('options.kitHonorifics: write true or false without quotes (now: %s); true = "चि." and "सौ.कां." before the names '
                 'on the Hindi still card of the sending kit (references/08-sending-kit.md).' % json.dumps(opts['kitHonorifics'], ensure_ascii=False))
    if opts.get('game', True) is not False:
        g = cfg.get('game')
        if not isinstance(g, dict):
            E.append('options.game: the mehendi game is on (true is the default) but there is no "game" block; write "game": false in options, '
                     'or add {"photo", "spot", "ring"} (references/01-intake.md section 7).')
        else:
            gp = g.get('photo', 'mehendi')
            if not isinstance(gp, str) or gp not in photos:
                E.append('game.photo: %s is not a key in photos; add it to photos or use one of: %s.' % (json.dumps(gp, ensure_ascii=False), keys))
            sp = g.get('spot')
            if sp is not None and not (isinstance(sp, dict) and all(_is_num(sp.get(a)) and 0 <= sp.get(a) <= 100 for a in ('x', 'y'))):
                E.append('game.spot: write {"x": 66.4, "y": 48.5} (numbers 0-100, % of the picture).')
            if 'ring' in g and not (_is_num(g['ring']) and 0 < g['ring'] <= 50):
                E.append('game.ring: write the medallion radius as a number, % of the picture width, e.g. 6.7.')
    for ok_, vals in OPTION_VALUES.items():
        if ok_ in opts and opts[ok_] not in vals:
            E.append('options.%s: %s is not a choice; write %s.' % (ok_, json.dumps(opts[ok_], ensure_ascii=False),
                                                              ' or '.join('"%s"' % v for v in vals) + (' (the only supported value)' if len(vals) == 1 else '')))

    # --- blessings ---
    bl = cfg.get('blessings')
    if not bl and not (bl is not None and not isinstance(bl, list)):
        W.append('blessings: none; the finale shows its label and title, one warm line ("आपके दो शब्द, नई जोड़ी के लिए बहुत ख़ास होंगे।") and the WhatsApp wishes button, no notes.')
    if bl is not None:
        if not isinstance(bl, list):
            E.append('blessings: must be a list [{"who": %s, "text": %s}, ...] (or leave it out).' % (TEXT_HINT, TEXT_HINT))
        else:
            for i, b in enumerate(bl):
                if not isinstance(b, dict):
                    E.append('blessings[%d]: must be {"who": ..., "text": ...}.' % i); continue
                text(b.get('who'), 'blessings[%d].who' % i)
                text(b.get('text'), 'blessings[%d].text' % i)

    # --- lengths over the measured ones only WARN (the layout audit is the real test) ---
    def cap(v, key, what):
        if not isinstance(v, dict):
            return
        for j, lang in enumerate(('hi', 'en')):
            t = v.get(lang)
            if isinstance(t, str) and len(t) > CAPS[what][j] and what == 'venue':
                W.append('%s.%s: %d characters; venue names up to ~%d fit the heading in 2 lines and the map tag. Shorten the DISPLAY name '
                         '(e.g. "Raj Mahal Lawns"); venue.mapsDestination can stay long, it only goes to Google Maps.' % (key, lang, len(t), CAPS[what][j]))
            elif isinstance(t, str) and len(t) > CAPS[what][j]:
                W.append('%s.%s: %d characters, longer than the measured %d; it may wrap or crowd. Run qa_check.py with the layout audit '
                         'before you promise it fits (or shorten it, references/02-wording-deck.md).' % (key, lang, len(t), CAPS[what][j]))
    if isinstance(cfg.get('couple'), dict):
        for who in ('groom', 'bride'):
            cap(cfg['couple'].get(who), 'couple.%s' % who, 'name')
    if isinstance(cfg.get('parents'), dict):
        for who in ('groom', 'bride'):
            cap(cfg['parents'].get(who), 'parents.%s' % who, 'parents')
    cap(cfg.get('families'), 'families', 'families')
    cap(cfg.get('from'), 'from', 'from')
    cap(cfg.get('defaultGreeting'), 'defaultGreeting', 'greeting')
    if isinstance(gr, dict):
        for gk, gv in gr.items():
            cap(gv, 'greetings.%s' % gk, 'greeting')
    if isinstance(venue, dict):
        cap(venue.get('name'), 'venue.name', 'venue')
    if isinstance(lm, list):
        for i, v in enumerate(lm):
            cap(v, 'landmarks[%d]' % i, 'landmark')
    for i, f in enumerate(fns):
        if isinstance(f, dict):
            cap(f.get('fun'), 'functions[%d].fun' % i, 'fun')
            cap(f.get('dress'), 'functions[%d].dress' % i, 'dress')
            if isinstance(f.get('tags'), list):
                for j, t in enumerate(f['tags']):
                    cap(t, 'functions[%d].tags[%d]' % (i, j), 'tag')
                if len(f['tags']) > 2:
                    W.append('functions[%d].tags: %d tags; the cards are designed for at most 2.' % (i, len(f['tags'])))
    if isinstance(gal, list):
        for i, g in enumerate(gal):
            if isinstance(g, dict):
                cap(g.get('cap'), 'gallery[%d].cap' % i, 'cap')
    if isinstance(bl, list):
        for i, b in enumerate(bl):
            if isinstance(b, dict):
                cap(b.get('who'), 'blessings[%d].who' % i, 'who')
                cap(b.get('text'), 'blessings[%d].text' % i, 'blessing')
    if isinstance(wa, dict):
        cap(wa.get('text'), 'whatsapp.text', 'whatsapp')

    # --- digits 0-9 only, anywhere in the text (photos excluded: paths / pictures) ---
    def walk(v, path):
        if isinstance(v, str):
            m = DEV_DIGITS.search(v)
            if m:
                E.append('%s: has the Devanagari digit "%s"; write every number with 0-9 (e.g. 11, not ११).' % (path, m.group()))
        elif isinstance(v, dict):
            for kk, vv in v.items():
                if path == '' and kk == 'photos':
                    continue
                walk(vv, (path + '.' if path else '') + str(kk))
        elif isinstance(v, list):
            for j, vv in enumerate(v):
                walk(vv, '%s[%d]' % (path, j))
    walk(cfg, '')
    return E, W


def report(errors, warnings, out=sys.stdout):
    for w in warnings:
        print('warning: ' + w, file=out)
    if errors:
        print('The config has %d problem%s (fix them, then build again):' % (len(errors), '' if len(errors) == 1 else 's'), file=out)
        for e in errors:
            print('  - ' + e, file=out)


def data_uri(value, base):
    if not value or value.startswith('data:'):
        return value or ''
    path = value if os.path.isabs(value) else os.path.join(base, value)
    if not os.path.isfile(path):
        sys.exit('photo not found: %s' % path)
    mime = IMAGE_TYPES.get(os.path.splitext(path)[1].lower()) or mimetypes.guess_type(path)[0] or 'image/jpeg'
    with open(path, 'rb') as f:
        raw = f.read()
    if len(raw) > 400 * 1024:
        print('warning: %s is %d KB; compress photos first: all photos together ~300 KB at most, or the page fails the 2000 KB size check (references/01-intake.md section 6)' % (os.path.basename(path), len(raw) // 1024))
    return 'data:%s;base64,%s' % (mime, base64.b64encode(raw).decode('ascii'))


def chosen(options, cfg=None):
    return {
        'date': options.get('dateVariant', 'dial'),
        'moments': options.get('moments', 'windows') if (cfg is None or (cfg.get('gallery') or [])) else 'off',
        'game': 'off' if options.get('game') is False else 'on',
        'map': options.get('map', 'baraat'),
        'music': 'none' if options.get('music', 'shagun') in ('m0', 'none', '', None) else 'engine',
    }


def keep_slots(html, want):
    def pick(m):
        slot, variant, body = m.group(1), m.group(2), m.group(3)
        return body if want.get(slot, variant) == variant else ''
    html = SLOT_HTML.sub(pick, html)
    html = SLOT_CODE.sub(pick, html)
    return html


# ---------- sending kit: preview tags + share text (date words mirror WORDS / DT in assets/invite.html) ----------
MONTH_HI = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर']
MONTH_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
DAY_HI = ['सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार', 'रविवार']   # Python weekday(): Monday = 0
DAY_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']


def date_words(cfg):
    """{'hi'|'en': {'date', 'weekday', 'time'}} built by hand (digits 0-9), the same words and bands as the page's DT."""
    d = cfg['date']
    y, m, day, h, mi = d['year'], d['month'], d['day'], d['hour'], d.get('minute', 0) or 0
    wd = datetime.date(y, m, day).weekday()
    band = 0 if 4 <= h < 12 else 1 if 12 <= h < 16 else 2 if 16 <= h < 20 else 3   # periodOf() in the page
    clock = '%d:%02d' % (h % 12 or 12, mi)
    return {'hi': {'date': '%d %s %d' % (day, MONTH_HI[m - 1], y), 'weekday': DAY_HI[wd],
                   'time': '%s %s बजे' % (('सुबह', 'दोपहर', 'शाम', 'रात')[band], clock)},
            'en': {'date': '%d %s %d' % (day, MONTH_EN[m - 1], y), 'weekday': DAY_EN[wd],
                   'time': '%s %s' % (clock, 'AM' if h < 12 else 'PM')}}


def check_base_url(u):
    """None if the --base-url is usable, else one plain line saying what to write."""
    if not u.startswith('https://'):
        return '--base-url must start with https:// (WhatsApp needs a full address), e.g. https://rohan-meera.pages.dev/ (now: %s)' % u
    if not u.endswith('/'):
        return '--base-url must end with "/" so cover.jpg can be added to it, e.g. %s/' % u
    if len(u) <= len('https://') + 1 or re.search(r'[\s"\'<>#?]', u):
        return '--base-url: write the plain address of the folder that holds index.html, without spaces, # or ?, e.g. https://rohan-meera.pages.dev/'
    return None


def preview_tags(cfg, base_url):
    """The link-preview <meta> lines (WhatsApp reads them from the first 300 KB, so they go right after <meta charset>)."""
    lang = 'en' if cfg.get('lang') == 'en' else 'hi'
    c, dw = cfg['couple'], date_words(cfg)
    if lang == 'en':
        title = '%s & %s · Wedding Invitation' % (c['groom']['en'], c['bride']['en'])
        desc = '%s · %s · You are warmly invited' % (dw['en']['date'], cfg['city']['en'])
    else:
        title = '%s & %s · शुभ विवाह' % (c['groom']['hi'], c['bride']['hi'])
        desc = '%s · %s · सपरिवार सादर आमंत्रित' % (dw['hi']['date'], cfg['city']['hi'])
    e = lambda s: htmlmod.escape(s, quote=True)
    rows = [('name', 'description', desc), ('property', 'og:type', 'website'), ('property', 'og:title', title),
            ('property', 'og:description', desc), ('property', 'og:url', base_url),
            ('property', 'og:image', base_url + 'cover.jpg'), ('property', 'og:image:width', '1200'),
            ('property', 'og:image:height', '630'), ('name', 'twitter:card', 'summary_large_image')]
    return ''.join('\n<meta %s="%s" content="%s">' % (a, k, e(v)) for a, k, v in rows)


def share_text(cfg, base_url=None):
    """The ready WhatsApp messages the host family sends (plain text, no emoji, digits 0-9)."""
    link = base_url or '{LINK}'
    c, v, city, fam, dw = cfg['couple'], cfg['venue']['name'], cfg['city'], cfg['families'], date_words(cfg)
    hi, en = dw['hi'], dw['en']
    gr = cfg.get('greetings') or {}
    code, g = next(iter(gr.items())) if gr else (None, None)
    venue_hi = v['hi'] if city['hi'] in v['hi'] else '%s, %s' % (v['hi'], city['hi'])
    venue_en = v['en'] if city['en'] in v['en'] else '%s, %s' % (v['en'], city['en'])
    out = [
        'WhatsApp messages for the HOST family to send with the invite link (copy one block as it is).',
        ('Link: %s' % base_url) if base_url else
        'Replace {LINK} with the invite\'s own link (or build with --base-url to fill it in).',
        'Send the link as plain text: WhatsApp then shows the card preview (cover.jpg) above the message.',
        '',
        '=== हिंदी · छोटा ===',
        '%s एवं %s के शुभ विवाह (%s, %s) में आप सपरिवार सादर आमंत्रित हैं।' % (c['groom']['hi'], c['bride']['hi'], hi['date'], city['hi']),
        'निमंत्रण पत्र देखिए: %s' % link,
        '',
        '=== हिंदी · पूरा ===',
        '%s एवं %s के शुभ विवाह में आप सपरिवार सादर आमंत्रित हैं। पधारकर आशीर्वाद दीजिए।' % (c['groom']['hi'], c['bride']['hi']),
        '%s, %s · %s' % (hi['weekday'], hi['date'], hi['time']),
        venue_hi,
        'निमंत्रण पत्र: %s' % link,
        'स्वागतोत्सुक · %s' % fam['hi'],
        '',
        '=== English · short ===',
        'You and your family are warmly invited to the wedding of %s & %s, %s, %s.' % (c['groom']['en'], c['bride']['en'], en['date'], city['en']),
        'See the invitation: %s' % link,
        '',
        '=== English · full ===',
        'You and your family are warmly invited to the wedding of %s & %s. Please join us and bless the couple.' % (c['groom']['en'], c['bride']['en']),
        '%s, %s · %s' % (en['weekday'], en['date'], en['time']),
        venue_en,
        'The invitation: %s' % link,
        'Eagerly awaiting you · %s' % fam['en'],
        '',
        '=== Personal links (for the host, not for guests) ===',
    ] + ([
        'हर परिवार को अपना लिंक भेजिए: लिंक के आख़िर में #%s जोड़िए (%s#%s), तो लिफ़ाफ़े पर "%s" लिखा दिखेगा।' % (code, link, code, g['hi']),
        'Each family can get its own link: add #%s to the end (%s#%s) and the envelope says "%s". The code must be in the greetings list.' % (code, link, code, g['en']),
    ] if code else [
        # no greetings = no personal links (the old text promised "#gupta", which this invite does not have)
        'No personal links in this invite: every guest sees the default envelope line. Add "greetings" to the config to use them.',
    ])
    return '\n'.join(out) + '\n'


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('config')
    ap.add_argument('--out')
    ap.add_argument('--template', default=os.path.join(HERE, '..', 'assets', 'invite.html'))
    ap.add_argument('--date', choices=['dial', 'dhol', 'scratch'])
    ap.add_argument('--cards', choices=['filled', 'paper'], help='overrides options.cardStyle (default paper)')
    ap.add_argument('--shutters', choices=['sage', 'honey'], help='overrides options.shutters (photo-window shutters, default sage)')
    ap.add_argument('--music', choices=['shagun', 'bhoopali', 'yaman', 'm0', 'none'],
                    help='overrides options.music (default shagun; m0 = the older short tune; none = no tune at all)')
    ap.add_argument('--photo', action='append', default=[])
    ap.add_argument('--base-url', help='https://…/ where index.html will live: adds the WhatsApp link-preview tags (cover.jpg)')
    ap.add_argument('--all-paintings', action='store_true', help='embed every painting in the manifest (the export template)')
    a = ap.parse_args()
    if a.base_url is not None:
        bad = check_base_url(a.base_url.strip())
        if bad:
            print(bad)
            sys.exit(2)
        a.base_url = a.base_url.strip()

    base = os.path.dirname(os.path.abspath(a.config))
    try:
        with open(a.config, encoding='utf-8') as f:
            cfg = json.load(f)
    except OSError as e:
        print('Cannot read the config file %s (%s).' % (a.config, e.strerror or e))
        sys.exit(2)
    except ValueError as e:
        print('The config is not valid JSON: %s (check commas and quotes near that line).' % e)
        sys.exit(2)
    if not isinstance(cfg, dict):
        print('The config must be one JSON object { ... } (start from examples/rohan-meera.config.json).')
        sys.exit(2)
    cfg.setdefault('options', {})
    if isinstance(cfg['options'], dict):
        if a.date:
            cfg['options']['dateVariant'] = a.date
        if a.cards:
            cfg['options']['cardStyle'] = a.cards
        if a.shutters:
            cfg['options']['shutters'] = a.shutters
        if a.music:
            cfg['options']['music'] = a.music
    apply_defaults(cfg)
    photos = dict(cfg.get('photos') or {}) if isinstance(cfg.get('photos') or {}, dict) else cfg.get('photos')
    if isinstance(photos, dict):
        for p in a.photo:
            k, _, v = p.partition('=')
            photos[k] = os.path.abspath(v)
        cfg['photos'] = photos

    errors, warnings = validate(cfg, base=base, paintings=load_paintings(a.template))
    demo, left = demo_content(cfg, base)
    if demo:
        warnings.append('demo content: the couple\'s names are the example\'s (Rohan & Meera): this is the demo invite, not a family\'s.')
    for x in left:
        warnings.append('demo content: %s is still the example\'s; replace it with the family\'s own (qa_check.py fails it).' % x)
    report(errors, warnings)
    if errors:
        sys.exit(2)
    # the page gets the number exactly as wa.me needs it (India's 91 added to a 10-digit mobile, + / 0 / spaces gone)
    wa = cfg.get('whatsapp')
    if isinstance(wa, dict) and wa.get('number') not in (None, ''):
        wa['number'] = wa_number(wa['number'])[0]
    # only the photos the page shows are embedded (portrait, the gallery's, the game's when it is on)
    usedp = {'portrait'} | {g.get('photo') for g in (cfg.get('gallery') or []) if isinstance(g, dict)}
    if cfg['options'].get('game') is not False and isinstance(cfg.get('game'), dict):
        usedp.add(cfg['game'].get('photo', 'mehendi'))
    unused = sorted(k for k in photos if k not in usedp)
    if unused:
        print('note: not embedded (no section shows them): photos.%s' % ', photos.'.join(unused))
    cfg['photos'] = {k: data_uri(v, base) for k, v in photos.items() if k in usedp}

    with open(a.template, encoding='utf-8') as f:
        html = f.read()
    if not CFG.search(html):
        sys.exit('template has no /*@CONFIG*/ block')
    js = json.dumps(cfg, ensure_ascii=False, indent=1).replace('</', '<\\/').replace('<!--', '\\u003c!--')   # no "<!--" either
    html = CFG.sub(lambda m: '/*@CONFIG*/\nvar CONFIG = ' + js + ';\n/*@END CONFIG*/', html, count=1)
    html = keep_slots(html, chosen(cfg['options'], cfg))

    # paintings: embed ONLY the ones this build uses (declared by /*@paints: ...*/ in the kept blocks,
    # data-paint="..." in the markup, and the function-card icons in the config)
    pdir = os.path.join(os.path.dirname(os.path.abspath(a.template)), 'paintings')
    with open(os.path.join(pdir, 'manifest.json'), encoding='utf-8') as f:
        man = json.load(f)
    used = set(re.findall(r'data-paint="([\w-]+)"', html))
    for grp in re.findall(r'@paints:([^*]*)\*/', html):  # {option} placeholders pick a variant, e.g. shutter-{shutters}-l
        used.update(n.replace('{shutters}', cfg['options'].get('shutters', 'sage')) for n in grp.split())
    used.update(fn.get('icon') for fn in cfg.get('functions', []) if fn.get('icon'))
    if a.all_paintings:
        used.update(man)
    paint = {}
    for n in sorted(used):
        if n not in man:
            print('warning: no painting named %r' % n); continue
        v = man[n]
        with open(os.path.join(pdir, v['file']), 'rb') as f:
            src = 'data:image/webp;base64,' + base64.b64encode(f.read()).decode('ascii')
        paint[n] = {'w': v['width'], 'h': v['height'], 'b': v.get('baseline', v['height']), 'src': src}
    html = PNT.sub(lambda m: '/*@PAINT*/\nvar PAINT = ' + json.dumps(paint, separators=(',', ':')) + ';\n/*@END PAINT*/', html, count=1)
    print('paintings embedded: %d (%s)' % (len(paint), ' '.join(sorted(paint))))
    if a.all_paintings:
        print('all paintings: %d of %d in the manifest embedded · %d KB of painting data' % (len(paint), len(man), sum(len(v['src']) for v in paint.values()) // 1024))

    c = cfg.get('couple', {})
    # an English-first invite gets an English title and <html lang="en"> before any script runs
    tl = 'en' if cfg.get('lang') == 'en' else 'hi'
    title = '%s & %s · %s' % (c.get('groom', {}).get(tl, ''), c.get('bride', {}).get(tl, ''), 'Wedding Invitation' if tl == 'en' else 'विवाह निमंत्रण')
    html = re.sub(r'<title>.*?</title>', lambda m: '<title>' + title.replace('&', '&amp;').replace('<', '&lt;') + '</title>', html, count=1)
    if tl == 'en':
        html = re.sub(r'<html lang="hi"', '<html lang="en"', html, count=1)
    if a.base_url:
        tags = preview_tags(cfg, a.base_url)
        html, n = re.subn(r'<meta charset="utf-8">', lambda m: m.group(0) + tags, html, count=1)
        if not n:
            sys.exit('template has no <meta charset="utf-8"> line to put the preview tags after')

    out = a.out or os.path.join(base, 'dist')
    os.makedirs(out, exist_ok=True)
    dest = os.path.join(out, 'index.html')
    with open(dest, 'w', encoding='utf-8') as f:
        f.write(html)
    with open(os.path.join(out, 'share-text.txt'), 'w', encoding='utf-8') as f:
        f.write(share_text(cfg, a.base_url))
    if a.base_url:
        print('preview tags: on (%scover.jpg); put cover.jpg next to index.html: node %s %s'
              % (a.base_url, shlex.quote(os.path.join(HERE, 'sending_kit.mjs')), shlex.quote(dest)))
    print('share text: %s' % os.path.join(out, 'share-text.txt'))
    left = re.findall(r'@slot:', html)
    print('wrote %s · %d KB · date=%s · music=%s%s' % (dest, os.path.getsize(dest) // 1024, cfg['options'].get('dateVariant', 'dial'), cfg['options']['music'],
                                          (' · WARNING %d slot markers left' % len(left)) if left else ''))
    print('next: python3 %s %s' % (shlex.quote(os.path.join(HERE, 'qa_check.py')), shlex.quote(dest)))


if __name__ == '__main__':
    main()
