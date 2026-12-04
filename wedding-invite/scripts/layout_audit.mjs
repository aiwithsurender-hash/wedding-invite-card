// layout_audit.mjs · geometry QA for a BUILT wedding invite (headless Chromium driven by Playwright).
// Shipped copy of the skill (scripts/layout_audit.mjs); scripts/qa_check.py runs it as its "layout" check.
//
// WHAT IT CHECKS: it opens the page like a guest (taps the seal, scrolls every section, spins the date reveal, opens the
// windows and the lightbox, plays the mehendi game and the baraat map) and measures the real text and picture boxes in
// every state: text over text (T1), text over an opaque painting or photo (T2), text cut off or under the fixed pill /
// arrow (T3), page or element wider than the screen (T4), extra line wraps (T5), tap targets under 44 px (T6) and text
// under 12 px (T7). It does NOT judge colour, taste, wording, sound or motion: those stay eye checks
// (references/07-qa-checklist.md).
//
// NEEDS: Node 18+ and the Playwright package with its Chromium (no internet at run time). Playwright is looked for in:
//   1. env WEDDING_INVITE_PLAYWRIGHT = a node_modules folder that holds playwright/
//   2. node_modules folders from this script's folder upward
//   3. node_modules folders from the current working directory upward
//   4. the GLOBAL npm folder: the output of `npm root -g` (5 s limit), then /home/claude/.npm-global/lib/node_modules, /opt/npm-tools/node_modules,
//      /opt/node-tools/node_modules, /usr/lib/node_modules, /usr/local/lib/node_modules, then each entry of NODE_PATH (claude.ai's sandbox has Playwright here, preinstalled)
//   Never install Playwright or a browser. If its Chromium will not start, check PLAYWRIGHT_BROWSERS_PATH / ~/.cache/ms-playwright.
// Not found (or its Chromium missing) = one line on stderr and exit code 3 (qa_check.py reports SKIP, never PASS).
//
// usage:
//   nice -n 10 node scripts/layout_audit.mjs <index.html> [--quick] [--out DIR (default: a new temp folder)] [--langs hi,en] [--sizes normal,big]
//        [--vps 360x800,393x873,320x700,402x758]   (402x758 = an iPhone in-app browser view)
//        [--sub 'old=>new' ...]   text variant on a temp copy, e.g. --sub '"en": "With love from the Sharma & Verma families"=>"en": "With love from the Raghuvanshi & Chaturvedi families"' [--hash gupta] [--states first,arrived,...] [--clean en-normal-360x800,en-big-360x800 | none] [--cpu 1]
//   full mode (default) = hi + en × normal + A+ × 4 viewports = 16 runs (~17 min on a fanless laptop)
//   --quick             = hi + en × normal × 360x800 + 402x758 = 4 runs (~4-5 min); --langs/--sizes/--vps still override
// WEB FONTS: after fonts.ready each run checks that BOTH page fonts really loaded (the first family of --font-names at the
//   weight of .gn, and of --font-text); counts.fonts = {status PASS|FAIL, fontsNotLoaded, families, missing} and a "web fonts:" stdout
//   line. FAIL = the run measured fallback fonts (offline / blocked): its geometry is not valid. --block-fonts = pretend Google Fonts is blocked (the local OFL copies in assets/fonts/ then answer: the row PASSes with the real fonts); add --no-local-fonts to self-test the FAIL.
// Machine-readable result: <out>/audit.json (every finding + a "counts" block + the DOM size at rest per run); the last
// stdout line is "AUDIT_JSON <path>". Exit codes: 0 = ran (findings or not: read the counts), 2 = usage, 3 = no Playwright.
//
// It drives the page like a guest, for every lang × size × viewport, through these states:
//   first (envelope idle, normal size only: A+ cannot be pressed before the opening) · arrived · names · invite · date-before ·
//   date-dial-after · date-reveal · fn0..fn4 (each function card centred) · mom-closed · mom-one · mom-both · lightbox ·
//   mh-hidden · mh-found · map-before · map-during · map-after · venue-foot · notes · finale-before · finale-after
// (states whose section the invite leaves out, e.g. no gallery / game off / fewer cards / one window, are skipped and listed as
//  "skipped" in audit.json, never counted as findings)
// and reports per state:
//   T1 text-text   two visible text line boxes (Range.getClientRects per text node, lines merged per block owner) from different
//                  blocks intersect or sit closer than 4 px
//   T2 text-image  a text line intersects the OPAQUE pixels of a painting / photo (<img> alpha read from a canvas; CSS background
//                  paintings by box) that is not on the ALLOW list below
//   T3 clipped     a text line cut by an overflow ancestor, by the viewport (sides; top/bottom too inside fixed layers), or lying
//                  under the fixed top pill / gold cue arrow
//   T4 overflow    document wider than the viewport, or a text / control box wider than the viewport
//   T5 wraps       a text block wraps to >= 2 more lines than in hi-normal at the same viewport (computed after all runs),
//                  or more than its own cap (MAXLINES)
//   T6 tap         a control smaller than 44 × 44 px
//   T7 small       rendered text under 12 px
// Output: <out>/audit.json (all findings + line counts), <out>/<combo>-<state>.png for every state with findings (offending boxes
// outlined: red T1, orange T2, blue T3/T4, purple T6, magenta T7, green T5), clean shots for the --clean combos in <out>/clean/.
// One browser, one context at a time; keep it under `nice`. Exit code 0 even with findings (it is a report, not a gate).
import path from 'path';
import fs from 'fs';
import { createRequire } from 'module';
import os from 'os';
import { execSync } from 'child_process';
import { fileURLToPath, pathToFileURL } from 'url';

/* ---------- find Playwright (see the header for the order) ---------- */
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PW_GLOBAL_TRIED = [];
function findPlaywright() {
  const tried = [], cands = [];
  const env = process.env.WEDDING_INVITE_PLAYWRIGHT;
  if (env) { const e = path.resolve(env); cands.push(path.basename(e) === 'playwright' ? path.dirname(e) : e); }
  for (const start of [HERE, process.cwd()]) { let d = path.resolve(start); for (;;) { cands.push(path.join(d, 'node_modules')); const up = path.dirname(d); if (up === d) break; d = up; } }
  const dev = path.resolve(HERE, '..', '..', '..', 'dev', 'tooling', 'node_modules'); if (fs.existsSync(dev)) cands.push(dev);
  // claude.ai's sandbox has Playwright preinstalled GLOBALLY; look there too (never install anything).
  const globals = [];
  try { const g = execSync('npm root -g', { timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); if (g) globals.push(g); } catch (e) { /* no npm or too slow: skip */ }
  globals.push('/home/claude/.npm-global/lib/node_modules', '/opt/npm-tools/node_modules', '/opt/node-tools/node_modules', '/usr/lib/node_modules', '/usr/local/lib/node_modules');
  for (const p of (process.env.NODE_PATH || '').split(path.delimiter)) if (p) globals.push(p);
  for (const g of globals) { cands.push(g); PW_GLOBAL_TRIED.push(g); }
  for (const nm of cands) {
    if (tried.includes(nm)) continue; tried.push(nm);
    if (!fs.existsSync(path.join(nm, 'playwright', 'package.json'))) continue;
    try { return createRequire(path.join(nm, '_resolve.js'))('playwright'); } catch (e) { /* broken install: keep looking */ }
  }
  return null;
}

const args = process.argv.slice(2);
const FILE = args[0] && !args[0].startsWith('--') ? args[0] : null;
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const QUICK = args.includes('--quick');
const OUT = opt('out', path.join(os.tmpdir(), 'invite-layout-qa-' + Date.now()));   // the default no longer lands in the cwd
const LANGS = opt('langs', 'hi,en').split(',');
const SIZES = opt('sizes', QUICK ? 'normal' : 'normal,big').split(',');
const VPS = opt('vps', QUICK ? '360x800,402x758' : '360x800,393x873,320x700,402x758').split(',').map(s => s.split('x').map(Number));
const HASH = opt('hash', 'gupta');
const ONLY = opt('states', '') ? opt('states', '').split(',') : null;
const CLEAN = opt('clean', 'en-normal-360x800,en-big-360x800').split(',');
const CPU = +opt('cpu', 1);
/* the page's two Google Fonts are OFL; copies live in assets/fonts/ (LICENSE-NOTES.md). Used ONLY here (QA / kit pictures):
   the real Google Fonts are tried first; when they cannot load (claude.ai's sandbox blocks them) the page's Google Fonts request is
   answered from the local files, so geometry and pictures use the REAL fonts. The guest page itself is untouched (no fonts embedded). */
const FONT_DIR = path.resolve(HERE, '..', 'assets', 'fonts');
function localFontCss() {
  try {
    const ff = (file, fam, style) => "@font-face{font-family:'" + fam + "';font-style:" + style + ";font-weight:400;src:url(data:font/ttf;base64," + fs.readFileSync(path.join(FONT_DIR, file)).toString('base64') + ") format('truetype')}";
    return ff('RozhaOne-Regular.ttf', 'Rozha One', 'normal') + ff('TiroDevanagariHindi-Regular.ttf', 'Tiro Devanagari Hindi', 'normal') + ff('TiroDevanagariHindi-Italic.ttf', 'Tiro Devanagari Hindi', 'italic');
  } catch (e) { return null; }
}
async function fontRoutes(ctx, blockGoogle, noLocal) {
  const css = noLocal ? null : localFontCss();
  await ctx.route(/^https?:\/\/fonts\.(googleapis|gstatic)\.com\//, async route => {
    const u = route.request().url();
    if (!blockGoogle) { try { const r = await route.fetch({ timeout: 8000 }); return await route.fulfill({ response: r }); } catch (e) { /* blocked or offline: fall through */ } }
    if (css && /fonts\.googleapis\.com/.test(u)) return route.fulfill({ status: 200, contentType: 'text/css', body: css });
    return route.abort();
  });
}
/* --block-fonts = a self-test only: this audit's own browser refuses every Google Fonts request, to prove the "web fonts"
   row FAILs when the fonts are missing (no system change, nothing else is blocked) */
const BLOCK_FONTS = args.includes('--block-fonts');
const NO_LOCAL_FONTS = args.includes('--no-local-fonts');   // self-test: with --block-fonts, prove the "web fonts" row still FAILs without the local files
/* --sub 'old=>new' (repeatable): test a text variant (e.g. long family names) on a temp copy written into <out> */
const SUBS = args.flatMap((a, i) => a === '--sub' ? [args[i + 1]] : []);
let PAGE = FILE;
if (FILE && SUBS.length) { let t = fs.readFileSync(FILE, 'utf8'); for (const s of SUBS) { const [a, b] = s.split('=>'); if (!t.includes(a)) { console.error('--sub: not found:', a); process.exit(2); } t = t.split(a).join(b); }
  fs.mkdirSync(OUT, { recursive: true }); PAGE = path.join(OUT, '_variant.html'); fs.writeFileSync(PAGE, t); }
if (!FILE) { console.error('usage: node scripts/layout_audit.mjs <index.html> [--quick] [--out DIR] [options]'); process.exit(2); }
if (!fs.existsSync(FILE)) { console.error('layout audit: file not found: ' + FILE); process.exit(2); }
const PW = findPlaywright();
if (!PW) { console.error('layout audit not run: Playwright not found. Tried: WEDDING_INVITE_PLAYWRIGHT, node_modules above the script and the current folder, ' + PW_GLOBAL_TRIED.join(', ') + '. Do not install it: set WEDDING_INVITE_PLAYWRIGHT to the node_modules folder that holds playwright/'); process.exit(3); }
const { chromium } = PW;
fs.mkdirSync(path.join(OUT, 'clean'), { recursive: true });

/* ---------- intended overlaps (text owner selector · image selector · reason); matched with el.closest() ---------- */
const ALLOW_IMG = [
  ['#stage .greet, #stage .addr', '#stage .e-paint, #flapImg, #stage .e-flap, #stage .env', 'envelope texts are printed ON the painted envelope'],
  ['#stage', '#stBg', 'the flat-lay silk is the floor of the whole opening scene (texts vs the painted objects IN it are checked by eye)'],
  ['#stage .card-t', '#ncard, #cardJh, .stock', 'card title printed on the card stock'],
  ['#hn, #hnm, #hname', '#mhImg', 'the hidden name is drawn INTO the mehendi photo (the game)'],
  ['#court .closing, #s-fin .closing', '#courtImg', 'closing lines are set on the night-courtyard painting'],
  ['#lightbox p', '#lightbox img', '(lightbox close hint must clear the photo: not allowed, listed for documentation)'],
].filter(r => !r[2].startsWith('(never') && !r[2].startsWith('(lightbox'));
const ALLOW_OCC = [
  ['*', 'cue arrow', 'the gold next-arrow sits on an opaque fade band: text fading out under it at the screen bottom is designed'],
];
const ALLOW_CLIP = [
  ['#fnRow .fn:not(.on)', '#fnRow', 'neighbour function cards peek in from the scroll-snap row'],
  ['#fnRow .fn:not(.on)', 'viewport', 'neighbour function cards peek in from the screen edge'],
  ['.cd .num span', '.cd .num', 'countdown digits roll inside their tile window (the seconds tile may be mid-roll)'],
];
const ALLOW_T1 = [
  ['.cd .num span', '*', 'a countdown digit sampled mid-roll: its box spills past the tile window, but the window clips it (it never touches the caption)'],
];
const ALLOW_SMALL = [
  ['#hnm', 'the groom\'s name hidden in the mehendi is a drawing in the photo (tiny on purpose until found)'],
];
const GROUP = '#hnm'; // blocks whose letters are separate SVG <text> nodes but read as one word
const MAXLINES = [['#stage .from', 2], ['#stage .hint', 1], ['.label', 1], ['.chip', 1], ['.btn', 1], ['.linkbtn', 1], ['.dtile', 1], ['h3', 1],
  ['.rdate .d', 1], ['.rdate .t', 1], ['#dl-pline', 2], ['.mcap', 1], ['.cd-title', 1], ['.tcap', 1], ['#foundLine', 1], ['.fin1', 1], ['.fin2', 2], ['.fin3', 2], ['h2', 2]];
/* .fin3 cap 2: the English closing is a full sentence ("We look forward to welcoming you."),
   which balances onto 2 lines at 320 px and with A+; checked by eye on the en-big-360x800 finale-after screenshot */

/* ---------- the in-page measurer ---------- */
const MEASURE = ({ ALLOW_T1, ALLOW_IMG, ALLOW_CLIP, ALLOW_OCC, ALLOW_SMALL, GROUP, MAXLINES }) => {
  const D = document, vw = innerWidth, vh = innerHeight;
  const stage = D.getElementById('stage'), lb = D.getElementById('lightbox'), top = D.getElementById('topbar'), cue = D.getElementById('cue');
  const lbOn = lb && lb.classList.contains('on');
  const stageOn = stage && stage.isConnected && getComputedStyle(stage).display !== 'none';
  const ctl = el => (top && top.contains(el)) || (cue && cue.contains(el));
  const inScope = el => lbOn ? (lb.contains(el) || ctl(el)) : stageOn ? (stage.contains(el) || ctl(el)) : !((stage && stage.contains(el)) || (lb && lb.contains(el)));
  const visC = new Map();
  function vis(el) { // product of opacities up the tree, 0 if hidden
    if (!el || el === D.documentElement) return 1; if (visC.has(el)) return visC.get(el);
    const cs = getComputedStyle(el); let v;
    if (cs.display === 'none' || cs.contentVisibility === 'hidden') v = 0; else v = (+cs.opacity) * vis(el.parentElement);
    if (v > 0 && cs.visibility === 'hidden' && el.nodeType === 1) { /* visibility inherits: own computed value is enough */ v = 0; }
    visC.set(el, v); return v;
  }
  const paintsC = new Map();
  function paints(z) { // does this element paint anything of its own (so it can hide what is under it)?
    if (paintsC.has(z)) return paintsC.get(z); let v = true;
    if (z instanceof SVGSVGElement && !z.ownerSVGElement) v = false; // svg root: a hit here means no child shape painted
    else if (z instanceof HTMLElement && !/^(IMG|CANVAS|VIDEO|IFRAME|INPUT)$/.test(z.tagName)) {
      const own = e => { const c = getComputedStyle(z, e); if (e && (c.content === 'none' || c.content === 'normal')) return false;
        return !/^rgba\(.*,\s*0\)$|^transparent$/.test(c.backgroundColor) || c.backgroundImage !== 'none' || (parseFloat(c.borderTopWidth) > 0 && !/rgba\(.*,\s*0\)$/.test(c.borderTopColor)); };
      v = own(null) || own('::before') || own('::after');
    }
    paintsC.set(z, v); return v;
  }
  const SKIPC = /^(on|live|lit|open|show|sweep|wait|pre|draw|swap|more|fly|flying|await|breathe|hide|off|done|found|go|run|play)$/;
  function key(el) {
    const parts = []; let e = el;
    while (e && e !== D.body && e !== D.documentElement) {
      if (e.id && !/^ln\d/.test(e.id)) { parts.unshift('#' + e.id); break; }
      let s = e.tagName.toLowerCase(); const cls = Array.from(e.classList).filter(c => !SKIPC.test(c)).slice(0, 2);
      if (cls.length) s += '.' + cls.join('.');
      const p = e.parentElement;
      if (p) { const sib = Array.from(p.children).filter(x => x.tagName === e.tagName && (!cls.length || x.classList.contains(cls[0]))); if (sib.length > 1) s += ':nth(' + sib.indexOf(e) + ')'; }
      parts.unshift(s); e = p;
    }
    return parts.join(' > ');
  }
  function ownerOf(pe) {
    const grp = pe.closest(GROUP); if (grp) return grp; // letter-by-letter drawings count as ONE block
    if (pe instanceof SVGElement) return pe.closest('text') || pe;
    let e = pe; while (e && e !== D.body) { const d = getComputedStyle(e).display; if (d !== 'inline' && d !== 'contents') return e; e = e.parentElement; }
    return pe;
  }
  const R = r => ({ l: +r.left.toFixed(1), t: +r.top.toFixed(1), r: +r.right.toFixed(1), b: +r.bottom.toFixed(1) });
  const inVP = r => r.r > 0 && r.l < vw && r.b > 0 && r.t < vh;
  const cv = D.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  /* ---- text owners + merged line boxes ---- */
  const owners = new Map(), hidden = [];
  const pe0 = D.createElement('style'); pe0.textContent = '*{pointer-events:auto!important}#fx,#fx *,#sky,#sky *,.cue::before{pointer-events:none!important}'; D.head.appendChild(pe0);
  const tw = D.createTreeWalker(D.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = tw.nextNode())) {
    if (!n.nodeValue.trim()) continue; const pe = n.parentElement;
    if (!pe || pe.closest('script,style,title,defs,noscript,template,.gn-win')) continue; // .gn-win = the gold shine copy of a name (decorative duplicate)
    if (!inScope(pe)) continue; if (vis(pe) < .15) continue;
    let rects;
    if (pe instanceof SVGElement) rects = [(pe.closest('text') || pe).getBoundingClientRect()];
    else { const rg = D.createRange(); rg.selectNodeContents(n); rects = Array.from(rg.getClientRects()); }
    rects = rects.filter(r => r.width > .5 && r.height > .5).map(R); if (!rects.length) continue;
    const o = ownerOf(pe); if (!owners.has(o)) owners.set(o, { el: o, raw: [], text: '' });
    const ow = owners.get(o); ow.raw.push(...rects); ow.text += n.nodeValue.replace(/\s+/g, ' ');
  }
  const items = [];
  for (const ow of owners.values()) {
    const rs = ow.raw.sort((a, b) => a.t - b.t || a.l - b.l), lines = [];
    for (const r of rs) { const h = r.b - r.t, L = lines.find(x => Math.abs(x.t - r.t) < Math.min(h, x.b - x.t) * .5);
      if (L) { L.l = Math.min(L.l, r.l); L.r = Math.max(L.r, r.r); L.t = Math.min(L.t, r.t); L.b = Math.max(L.b, r.b); } else lines.push({ ...r }); }
    const el = ow.el, cs = getComputedStyle(el); let fs = parseFloat(cs.fontSize) || 0;
    /* drop lines that an overflow ancestor hides completely (e.g. the card still inside the envelope) */
    for (let e = el.parentElement; e && e !== D.body && e !== D.documentElement; e = e.parentElement) {
      const c2 = getComputedStyle(e), ox = c2.overflowX !== 'visible', oy = c2.overflowY !== 'visible'; if (!ox && !oy) continue;
      const r = e.getBoundingClientRect();
      for (let i = lines.length - 1; i >= 0; i--) { const l = lines[i]; if ((ox && (l.r <= r.left + .5 || l.l >= r.right - .5)) || (oy && (l.b <= r.top + .5 || l.t >= r.bottom - .5))) lines.splice(i, 1); }
    }
    /* drop lines another (unrelated) element fully covers: 5 probes per line, all must hit something that is neither this block,
       inside it, nor one of its ancestors (e.g. the card still hidden behind the envelope pocket) */
    for (let i = lines.length - 1; i >= 0; i--) { const l = lines[i], y = (l.t + l.b) / 2; if (!inVP(l)) continue; let cov = 0, by = null;
      for (const fx of [.1, .3, .5, .7, .9]) { const x = l.l + (l.r - l.l) * fx; if (x < 0 || x >= vw || y < 0 || y >= vh) { cov++; continue; }
        let h = null; for (const z of D.elementsFromPoint(x, y)) { if (z.id === '__qa' || vis(z) < .15) continue; if ((z === el || el.contains(z) || z.contains(el))) { h = z; break; } if (!paints(z)) continue; h = z; break; }
        if (h && h !== el && !el.contains(h) && !h.contains(el)) { cov++; by = h; } }
      if (cov === 5) { hidden.push({ key: key(el), by: by ? key(by) : '' }); lines.splice(i, 1); } }
    if (!lines.length) continue;
    /* ink boxes: the Range box is the font's content area (ascent + descent), much taller than the letters; shrink each line to
       the measured ink of this block's text in its own font (canvas measureText), so "touching" means letters, not line boxes */
    { // HTML and SVG text alike (SVG font-size is in user units; the scale comes from the rendered box height)
      const t = cs.textTransform === 'uppercase' ? ow.text.toUpperCase() : ow.text; cx.font = cs.font || (cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily);
      const m = cx.measureText(t.trim() || 'x'), fa = m.fontBoundingBoxAscent, fd = m.fontBoundingBoxDescent, ia = m.actualBoundingBoxAscent, id = m.actualBoundingBoxDescent;
      lines.forEach(l => { const h = l.b - l.t, sc = (fa + fd) > 0 ? h / (fa + fd) : 1, base = l.t + fa * sc;
        l.it = +(Math.max(l.t, base - ia * sc)).toFixed(1); l.ib = +(Math.min(l.b, base + id * sc)).toFixed(1); });
    }
    if (el instanceof SVGElement && el.getScreenCTM) { const m = el.getScreenCTM(); if (m) fs *= Math.hypot(m.a, m.b); }
    else if (el.offsetHeight > 0) { const sc = el.getBoundingClientRect().height / el.offsetHeight; if (sc > .2 && sc < 3) fs *= sc; }
    let fixed = false; for (let e = el; e && e !== D.body; e = e.parentElement) if (getComputedStyle(e).position === 'fixed') { fixed = true; break; }
    items.push({ el, key: key(el), text: ow.text.trim().slice(0, 80), lines, fs: +fs.toFixed(1), fixed, vis: +vis(el).toFixed(2) });
  }
  const F = []; // findings
  const add = (f) => F.push(f);
  /* ---- T1 text-text ---- */
  const ink = l => ({ l: l.l, t: l.it, r: l.r, b: l.ib });
  const vl = []; items.forEach((it, i) => it.lines.forEach(l => { if (inVP(l)) vl.push({ i, l }); }));
  const seen = new Set();
  for (let a = 0; a < vl.length; a++) for (let b = a + 1; b < vl.length; b++) {
    const A = vl[a], B = vl[b]; if (A.i === B.i) continue;
    const ea = items[A.i].el, eb = items[B.i].el; if (ea.contains(eb) || eb.contains(ea)) continue;
    if (ctl(ea) !== ctl(eb)) continue; // page text vs the fixed pill/arrow = T3 "under ..." instead
    if (ALLOW_T1.find(([sa, sb]) => (ea.closest(sa) && (sb === '*' || eb.closest(sb))) || (eb.closest(sa) && (sb === '*' || ea.closest(sb))))) continue;
    const dx = Math.max(0, A.l.l - B.l.r, B.l.l - A.l.r), dy = Math.max(0, A.l.it - B.l.ib, B.l.it - A.l.ib);
    if (dx >= 4 || dy >= 4) continue;
    const ox = Math.min(A.l.r, B.l.r) - Math.max(A.l.l, B.l.l), oy = Math.min(A.l.ib, B.l.ib) - Math.max(A.l.it, B.l.it);
    const inter = ox > 0 && oy > 0, px = inter ? +Math.min(ox, oy).toFixed(1) : +Math.max(dx, dy).toFixed(1);
    const k = [items[A.i].key, items[B.i].key].sort().join(' | '); if (seen.has(k)) continue; seen.add(k);
    add({ check: 'T1', keys: [items[A.i].key, items[B.i].key], texts: [items[A.i].text, items[B.i].text], inter, px, rects: [ink(A.l), ink(B.l)] });
  }
  /* ---- images ---- */
  const imgs = [];
  D.querySelectorAll('img, image').forEach(im => {
    if (!inScope(im) || vis(im) < .15) return; const r = R(im.getBoundingClientRect()); if (!inVP(r) || r.r - r.l < 6 || r.b - r.t < 6) return;
    if (im.tagName === 'IMG' && !im.naturalWidth) return; imgs.push({ el: im, r, kind: 'img' });
  });
  D.querySelectorAll('#stage *, #world *, #lightbox *').forEach(e => {
    if (e instanceof SVGElement || e.tagName === 'IMG') return; if (!inScope(e)) return;
    const bi = getComputedStyle(e).backgroundImage; if (!/url\("?data:image\/(webp|png|jpe?g)/.test(bi)) return;
    if (vis(e) < .15) return; const r = R(e.getBoundingClientRect()); if (!inVP(r)) return; imgs.push({ el: e, r, kind: 'bg' });
  });
  const pix = new Map();
  function alphaHits(im, ov) { // opaque pixels of <img> under the rect ov (screen px), image stretched to its box (object-fit aware)
    if (im.tagName !== 'IMG') return null;
    try {
      let d = pix.get(im.currentSrc || im.src);
      if (!d) { const w = Math.min(600, im.naturalWidth), h = Math.round(w * im.naturalHeight / im.naturalWidth); cv.width = w; cv.height = h; cx.clearRect(0, 0, w, h); cx.drawImage(im, 0, 0, w, h); d = { w, h, a: cx.getImageData(0, 0, w, h).data }; pix.set(im.currentSrc || im.src, d); }
      const b = im.getBoundingClientRect(), of = getComputedStyle(im).objectFit; let x0 = b.left, y0 = b.top, W = b.width, H = b.height;
      if (of === 'contain' || of === 'cover') { const s = (of === 'contain' ? Math.min : Math.max)(W / d.w, H / d.h); const w2 = d.w * s, h2 = d.h * s; x0 += (W - w2) / 2; y0 += (H - h2) / 2; W = w2; H = h2; }
      let hit = 0, tot = 0;
      for (let y = Math.max(ov.t, y0); y < Math.min(ov.b, y0 + H); y += 1) for (let x = Math.max(ov.l, x0); x < Math.min(ov.r, x0 + W); x += 1) {
        const px = Math.floor((x - x0) / W * d.w), py = Math.floor((y - y0) / H * d.h); if (px < 0 || py < 0 || px >= d.w || py >= d.h) continue; tot++;
        if (d.a[(py * d.w + px) * 4 + 3] > 60) hit++; }
      return { hit, tot };
    } catch (e) { return null; }
  }
  const allowed = (txtEl, imEl, list) => list.find(([ts, is]) => txtEl.closest(ts) && (imEl.closest ? imEl.closest(is) : null));
  /* ---- T2 text-image ---- */
  const seen2 = new Set();
  items.forEach(it => it.lines.forEach(l => { if (!inVP(l)) return;
    imgs.forEach(im => {
      if (im.el.contains(it.el) || it.el.contains(im.el)) return;
      const ov = { l: Math.max(l.l, im.r.l), t: Math.max(l.it, im.r.t), r: Math.min(l.r, im.r.r), b: Math.min(l.ib, im.r.b) };
      if (ov.r - ov.l < 1 || ov.b - ov.t < 1) return;
      const al = allowed(it.el, im.el, ALLOW_IMG); if (al) return;
      /* is the painting really the thing under the letters here (not itself hidden under the envelope pocket etc.)? */
      let under = 0;
      for (const fx of [.15, .5, .85]) { const x = ov.l + (ov.r - ov.l) * fx, y = (ov.t + ov.b) / 2; if (x < 0 || x >= vw || y < 0 || y >= vh) continue;
        for (const z of D.elementsFromPoint(x, y)) { if (z.id === '__qa' || vis(z) < .15 || z === it.el || it.el.contains(z)) continue;
          if (z.contains(it.el)) { if (paints(z) && !z.contains(im.el)) break; continue; } // a painted backdrop of the text (e.g. the pill) sits between it and the picture
          if (!paints(z) && !(z === im.el || im.el.contains(z))) continue;
          if (z === im.el || im.el.contains(z)) under++; break; } }
      if (!under) return;
      const ah = alphaHits(im.el, ov); if (ah && ah.hit < 3) return;
      const k = it.key + ' | ' + key(im.el); if (seen2.has(k)) return; seen2.add(k);
      add({ check: 'T2', keys: [it.key, key(im.el)], texts: [it.text], kind: im.kind, opaquePx: ah ? ah.hit : null, overlap: [+(ov.r - ov.l).toFixed(1), +(ov.b - ov.t).toFixed(1)], rects: [ink(l), im.r] });
    }); }));
  pe0.remove();
  /* ---- T3 clipped / under fixed controls ---- */
  const occ = [];
  if (top && !top.classList.contains('pre') && !top.classList.contains('hide') && vis(top) > .3) { const p = top.querySelector('.pill') || top; occ.push({ name: 'top pill', r: R(p.getBoundingClientRect()) }); }
  if (cue) { const b = cue.querySelector('button') || cue; if (vis(b) > .3) { const r = R(b.getBoundingClientRect()); if (inVP(r) && r.r - r.l > 4) occ.push({ name: 'cue arrow', r }); } }
  items.forEach(it => {
    if (ctl(it.el)) return; let done = false;
    it.lines.forEach(l => { if (done || !inVP(l)) return;
      for (let e = it.el.parentElement; e && e !== D.body && e !== D.documentElement; e = e.parentElement) {
        const cs = getComputedStyle(e), ox = cs.overflowX !== 'visible', oy = cs.overflowY !== 'visible'; if (!ox && !oy) continue;
        const r = e.getBoundingClientRect();
        const cutX = ox && (l.l < r.left - 1 || l.r > r.right + 1), cutY = oy && (l.t < r.top - 1 || l.b > r.bottom + 1);
        const fullyOut = (ox && (l.r <= r.left || l.l >= r.right)) || (oy && (l.b <= r.top || l.t >= r.bottom));
        if ((cutX || cutY) && !fullyOut) {
          if (ALLOW_CLIP.find(([ts, cs2]) => it.el.closest(ts) && e.matches(cs2))) break;
          add({ check: 'T3', sub: 'overflow', keys: [it.key, key(e)], texts: [it.text], by: +Math.max(r.left - l.l, l.r - r.right, r.top - l.t, l.b - r.bottom).toFixed(1), rects: [l, R(r)] }); done = true; break; }
      }
      if (done) return;
      const cutVX = l.l < -.5 || l.r > vw + .5, cutVY = it.fixed && (l.t < -.5 || l.b > vh + .5);
      if ((cutVX || cutVY) && ALLOW_CLIP.find(([ts, cs2]) => cs2 === 'viewport' && it.el.closest(ts))) { done = true; return; }
      if (cutVX || cutVY) { add({ check: 'T3', sub: 'viewport', keys: [it.key], texts: [it.text], by: +Math.max(-l.l, l.r - vw, it.fixed ? Math.max(-l.t, l.b - vh) : 0).toFixed(1), rects: [l] }); done = true; return; }
      for (const o of occ) { if (ALLOW_OCC.find(([ts, nm]) => nm === o.name && (ts === '*' || it.el.closest(ts)))) continue; const ovx = Math.min(l.r, o.r.r) - Math.max(l.l, o.r.l), ovy = Math.min(l.b, o.r.b) - Math.max(l.t, o.r.t);
        if (ovx > 0 && ovy > 0) { add({ check: 'T3', sub: 'under ' + o.name, keys: [it.key], texts: [it.text], by: +Math.min(ovx, ovy).toFixed(1), rects: [l, o.r] }); done = true; return; } }
    });
  });
  /* ---- T4 overflow ---- */
  const sw = Math.max(D.documentElement.scrollWidth, D.body.scrollWidth);
  if (sw > vw + 1) add({ check: 'T4', sub: 'document', keys: ['document'], texts: [], by: sw - vw, rects: [] });
  const ctrls = Array.from(D.querySelectorAll('button, a[href], [role=button], [role=slider], input, select, [tabindex]:not([tabindex="-1"])')).filter(e => inScope(e) && vis(e) > .3);
  new Set([...items.map(i => i.el), ...ctrls]).forEach(e => { const r = e.getBoundingClientRect(); if (r.width > vw + 1) add({ check: 'T4', sub: 'element', keys: [key(e)], texts: [(e.textContent || '').trim().slice(0, 60)], by: +(r.width - vw).toFixed(1), rects: [R(r)] }); });
  /* ---- T6 taps ---- */
  ctrls.forEach(e => { if (getComputedStyle(e).pointerEvents === 'none') return; const r = R(e.getBoundingClientRect()); if (!inVP(r)) return;
    const w = r.r - r.l, h = r.b - r.t; if (w < 1 || h < 1) return;
    if (w < 44 || h < 44) add({ check: 'T6', keys: [key(e)], texts: [(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 50)], size: [+w.toFixed(1), +h.toFixed(1)], rects: [r] }); });
  /* ---- T7 small text ---- */
  items.forEach(it => { if (ALLOW_SMALL.find(([s]) => it.el.closest(s))) return; if (it.fs && it.fs < 12 && it.lines.some(inVP)) add({ check: 'T7', keys: [it.key], texts: [it.text], fs: it.fs, rects: it.lines.filter(inVP).slice(0, 3) }); });
  /* ---- T5 own caps ---- */
  items.forEach(it => { const cap = MAXLINES.find(([s]) => it.el.matches(s) || it.el.closest(s) === it.el); if (cap && it.lines.length > cap[1] && it.lines.some(inVP)) add({ check: 'T5', sub: 'cap', keys: [it.key], texts: [it.text], lines: it.lines.length, cap: cap[1], rects: it.lines }); });
  return { F, hidden, lines: Object.fromEntries(items.map(it => [it.key, { n: it.lines.length, text: it.text }])), scrollY, sw };
};

const OUTLINE = (F) => {
  const C = { T1: '#ff1744', T2: '#ff9100', T3: '#2962ff', T4: '#2962ff', T5: '#00c853', T6: '#aa00ff', T7: '#ff00c8' };
  const ov = document.createElement('div'); ov.id = '__qa'; ov.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none';
  F.forEach((f, i) => (f.rects || []).forEach((r, j) => {
    const b = document.createElement('div'); const c = C[f.check];
    b.style.cssText = `position:fixed;left:${r.l - 1}px;top:${r.t - 1}px;width:${r.r - r.l + 2}px;height:${r.b - r.t + 2}px;border:${j ? '1.5px dashed' : '2px solid'} ${c};box-sizing:border-box`;
    if (!j) { const t = document.createElement('span'); t.textContent = f.check + '·' + (i + 1); t.style.cssText = `position:absolute;left:-2px;top:-15px;font:700 10px/13px monospace;color:#fff;background:${c};padding:0 3px;white-space:nowrap`; b.appendChild(t); }
    ov.appendChild(b);
  }));
  document.body.appendChild(ov);
};

/* ---------- driving the page ---------- */
const wait = (p, ms) => p.waitForTimeout(ms);
const centre = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); window.scrollBy(0, r.top + r.height / 2 - innerHeight / 2); return true; }, sel);
const headAt = (p, sel, y = 84) => p.evaluate(([s, y]) => { const e = document.querySelector(s); if (!e) return false; window.scrollBy(0, e.getBoundingClientRect().top - y); return true; }, [sel, y]);
const jsClick = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel);
const until = async (p, fn, ms, step = 150) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(fn).catch(() => false)) return true; await wait(p, step); } return false; };

function plan(size) {
  // [state, async (page) => prepare]; states run in order on ONE page per combo
  return [
    ['first', async p => { await wait(p, 4200); }, { skipBig: true }],
    ['open', async p => {
      const r = await p.evaluate(() => { const s = document.getElementById('seal').getBoundingClientRect(); return [s.left + s.width / 2, s.top + s.height / 2]; });
      await p.touchscreen.tap(r[0], r[1]);
      await until(p, () => !document.getElementById('stage'), 9000); await wait(p, 700);
      if (size === 'big') { await jsClick(p, '#aplus'); await wait(p, 500); }
      await p.evaluate(() => window.scrollTo(0, 0)); await wait(p, 900);
    }, { noMeasure: true }],
    ['arrived', async p => { await wait(p, 1200); }, { pill: true }],
    ['names', async p => { await centre(p, '#s-hero .parent'); await wait(p, 500); }],
    ['invite', async p => { await centre(p, '#s-hero .invite'); await wait(p, 500); }],
    ['date-before', async p => { await headAt(p, '#s-date .label'); await wait(p, 1500); }, { pill: true }],
    ['date-dial-after', async p => { await jsClick(p, '#dl-auto'); await until(p, () => { const r = document.getElementById('dl-reveal'); return r && r.classList.contains('on'); }, 12000); await wait(p, 1800); await centre(p, '#dl-stage'); await wait(p, 500); }],
    ['date-reveal', async p => { await centre(p, '#dl-reveal'); await wait(p, 700); }],
    ...[0, 1, 2, 3, 4].map(i => ['fn' + i, async p => {
      if (i === 0) { await headAt(p, '#s-fn .label'); await wait(p, 300); }
      await p.evaluate(i => { const row = document.getElementById('fnRow'), c = row.querySelectorAll('.fn')[i]; if (!c) return; row.style.scrollBehavior = 'auto'; row.scrollLeft = c.offsetLeft - (row.clientWidth - c.offsetWidth) / 2; }, i);
      await wait(p, 900);
    }, { pill: i === 0, need: '#fnRow .fn:nth-of-type(' + (i + 1) + ')' }]),
    ['mom-closed', async p => { await headAt(p, '#s-mom .label'); await wait(p, 900); }, { pill: true, need: '#s-mom' }],
    ['mom-one', async p => { await jsClick(p, '#w1'); await wait(p, 1700); await centre(p, '#mstage'); await wait(p, 400); }, { need: '#s-mom' }],
    ['mom-both', async p => { await jsClick(p, '#w2'); await wait(p, 1700); await centre(p, '#mstage'); await wait(p, 400); }, { need: '#w2' }],
    ['lightbox', async p => { await jsClick(p, '#w1'); await wait(p, 900); }, { need: '#s-mom' }],
    ['mh-hidden', async p => { await jsClick(p, '#lightbox'); await wait(p, 500); await headAt(p, '#s-mh .label'); await wait(p, 900); }, { pill: true, need: '#s-mh' }],
    ['mh-found', async p => { await centre(p, '#s-mh .mh-card'); await jsClick(p, '#showMe'); await wait(p, 3200); }, { need: '#s-mh' }],
    ['map-before', async p => { await jsClick(p, '#lightbox.on'); await headAt(p, '#s-venue .label'); await wait(p, 250); }, { pill: true, need: '#s-venue' }],
    ['map-during', async p => { await centre(p, '#mp-mapbox'); await wait(p, 5200); }, { need: '#s-venue' }],
    ['map-after', async p => { await wait(p, 7800); }, { need: '#s-venue' }],
    ['venue-foot', async p => { await centre(p, '#s-venue .note'); await wait(p, 500); }, { need: '#s-venue' }],
    ['notes', async p => { await headAt(p, '#s-fin .label'); await wait(p, 1200); }, { pill: true }],
    ['finale-before', async p => { await p.evaluate(() => { const d = document.getElementById('diyas').getBoundingClientRect(); window.scrollBy(0, d.top - innerHeight * .9); }); await wait(p, 300); }],
    ['finale-after', async p => { await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await wait(p, 6500); }],
  ];
}

let browser;
try { browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'] }); }
catch (e) { console.error('layout audit not run: Playwright found but its Chromium did not start (' + String(e.message || e).split('\n')[0].slice(0, 160) + '). Check PLAYWRIGHT_BROWSERS_PATH or ~/.cache/ms-playwright; do not install a browser'); process.exit(3); }
const all = { file: FILE, at: new Date().toISOString(), mode: QUICK ? 'quick' : 'full', combos: [] };
for (const [W, H] of VPS) for (const lang of LANGS) for (const size of SIZES) {
  const combo = `${lang}-${size}-${W}x${H}`; const t0 = Date.now();
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' });
  /* the page remembers the language under "invite-lang:<hash of the invite>" (older builds: "invite-lang"): answer every such key */
  await ctx.addInitScript(l => { try { localStorage.setItem('invite-lang', l); const g = Storage.prototype.getItem;
    Storage.prototype.getItem = function (k) { return String(k).indexOf('invite-lang') === 0 ? l : g.call(this, k); }; } catch (e) {} }, lang);
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  if (CPU > 1) { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU }); }
  await fontRoutes(ctx, BLOCK_FONTS, NO_LOCAL_FONTS);   // real Google Fonts first, else the local OFL copies (--block-fonts = pretend Google is blocked)
  await page.goto(pathToFileURL(path.resolve(PAGE)).href + (HASH ? '#' + HASH : ''), { waitUntil: 'load' });   // folders with # ? % or spaces
  await page.evaluate(() => document.fonts && document.fonts.ready);
  /* fonts.ready only says nothing is PENDING; offline the page falls back to system fonts and the geometry below would be
     measured in the wrong fonts. So check that BOTH families the page declares really loaded: the names font = the first family of
     --font-names at the weight of the page's gold names (.gn), the text font = the first family of --font-text. A family counts as
     loaded only when a FontFace of it has status "loaded" AND document.fonts.check() agrees (check() alone says true for a family
     with no face at all) */
  const fontRow = await page.evaluate(async () => {
    const R = document.documentElement, fam = t => { const v = getComputedStyle(R).getPropertyValue(t).trim(), m = /^(?:"([^"]+)"|'([^']+)'|([^,]+))/.exec(v); return m ? (m[1] || m[2] || m[3]).trim() : ''; };
    const g = document.createElement('span'); g.className = 'gn'; g.textContent = 'x'; document.body.appendChild(g); const nw = getComputedStyle(g).fontWeight || '400'; g.remove();
    const want = [{ role: 'names', token: '--font-names', family: fam('--font-names'), weight: String(nw), sample: 'रोहन Rohan' }, { role: 'text', token: '--font-text', family: fam('--font-text'), weight: '400', sample: 'शुभ विवाह Shubh' }];
    for (const w of want) {
      if (!w.family) { w.loaded = false; w.why = 'no ' + w.token + ' token on the page'; continue; }
      const q = w.weight + ' 32px "' + w.family + '"';
      try { await Promise.race([document.fonts.load(q, w.sample), new Promise(r => setTimeout(r, 15000))]); } catch (e) {}
      const face = [...document.fonts].some(f => f.family.replace(/["']/g, '') === w.family && f.status === 'loaded');
      w.loaded = face && document.fonts.check(q, w.sample); if (!w.loaded) w.why = face ? 'document.fonts.check() is false' : 'no loaded FontFace of this family (offline or blocked: fallback font)';
    }
    return want;
  }).catch(e => [{ role: 'names', loaded: false, why: 'font check crashed: ' + String(e).slice(0, 120) }]);
  const res = { combo, lang, size, vp: [W, H], states: [], lines: {}, errors: errs, fonts: fontRow };
  const P = plan(size), last = ONLY ? Math.max(...ONLY.map(s => P.findIndex(x => x[0] === s))) : P.length - 1;
  for (const [idx, [name, prep, o = {}]] of P.entries()) {
    if (idx > last) break;
    if (o.skipBig && size === 'big') continue;
    /* a section the invite leaves out (0 gallery photos, game off, fewer function cards, one window) = its states are skipped */
    if (o.need && !(await page.evaluate(s => !!document.querySelector(s), o.need).catch(() => false))) { res.states.push({ state: name, skipped: 'not on this page: ' + o.need }); continue; }
    try { await prep(page); } catch (e) { res.states.push({ state: name, error: String(e).slice(0, 200) }); continue; }
    if (o.noMeasure) continue;
    if (name === 'arrived' || idx === last) { const n = await page.evaluate(() => document.getElementsByTagName('*').length).catch(() => null); res.dom = res.dom || {}; res.dom[name === 'arrived' ? 'arrived' : 'end'] = n; } // DOM size at rest (after the opening) and at the end
    if (ONLY && !ONLY.includes(name)) continue;
    const m = await page.evaluate(MEASURE, { ALLOW_T1, ALLOW_IMG, ALLOW_CLIP, ALLOW_OCC, ALLOW_SMALL, GROUP, MAXLINES });
    for (const [k, v] of Object.entries(m.lines)) if (!res.lines[k] || res.lines[k].n < v.n) res.lines[k] = v;
    if (!o.pill) m.F = m.F.filter(f => f.sub !== 'under top pill'); // the pill only counts where a guest rests at a section start
    const st = { state: name, scrollY: m.scrollY, findings: m.F, hidden: m.hidden };
    if (CLEAN.includes(combo)) await page.screenshot({ path: path.join(OUT, 'clean', `${combo}-${name}.png`) });
    if (m.F.length) {
      await page.evaluate(OUTLINE, m.F); const shot = path.join(OUT, `${combo}-${name}.png`);
      await page.screenshot({ path: shot }); await page.evaluate(() => { const o = document.getElementById('__qa'); if (o) o.remove(); });
      st.shot = shot;
    }
    res.states.push(st);
  }
  all.combos.push(res);
  const n = res.states.reduce((a, s) => a + (s.findings ? s.findings.length : 0), 0);
  const fbad = res.fonts.filter(f => !f.loaded);
  console.log(`${combo}: ${res.states.length} states, ${n} raw findings, ${((Date.now() - t0) / 1000).toFixed(0)} s${errs.length ? ' · page errors: ' + errs.length : ''}${fbad.length ? ' · FONTS NOT LOADED: ' + fbad.map(f => f.family || f.role).join(', ') : ''}`);
  await ctx.close();
}
await browser.close();

/* ---------- T5 (wrap vs hi-normal) after all runs ---------- */
for (const c of all.combos) {
  if (c.lang === 'hi' && c.size === 'normal') continue;
  const base = all.combos.find(x => x.lang === 'hi' && x.size === 'normal' && x.vp[0] === c.vp[0] && x.vp[1] === c.vp[1]); if (!base) continue;
  c.wraps = [];
  for (const [k, v] of Object.entries(c.lines)) { const b = base.lines[k]; if (b && v.n - b.n >= 2) c.wraps.push({ check: 'T5', sub: 'vs hi-normal', keys: [k], texts: [v.text], lines: v.n, hiLines: b.n }); }
}
/* ---------- dedupe summary: one row per (check, keys) with combos + states ---------- */
const rows = new Map();
for (const c of all.combos) {
  for (const s of c.states) for (const f of (s.findings || [])) {
    const k = f.check + (f.sub ? '/' + f.sub : '') + ' ' + f.keys.join(' | ');
    if (!rows.has(k)) rows.set(k, { check: f.check, sub: f.sub, keys: f.keys, texts: f.texts, where: [], worst: f });
    const r = rows.get(k); r.where.push({ combo: c.combo, state: s.state, shot: s.shot, px: f.px ?? f.by ?? f.opaquePx ?? f.fs ?? f.lines ?? null, inter: f.inter });
  }
  for (const f of (c.wraps || [])) { const k = 'T5/vs ' + f.keys[0]; if (!rows.has(k)) rows.set(k, { check: 'T5', sub: 'vs hi-normal', keys: f.keys, texts: f.texts, where: [] }); rows.get(k).where.push({ combo: c.combo, lines: f.lines, hi: f.hiLines }); }
}
all.summary = [...rows.values()];
const cnt = {}; all.summary.forEach(r => { cnt[r.check] = (cnt[r.check] || 0) + 1; });
/* machine-readable totals for scripts/qa_check.py */
all.counts = {
  runs: all.combos.length,
  raw: all.combos.reduce((a, c) => a + c.states.reduce((b, s) => b + (s.findings ? s.findings.length : 0), 0) + (c.wraps || []).length, 0),
  unique: all.summary.length, byCheck: cnt,
  pageErrors: all.combos.reduce((a, c) => a + c.errors.length, 0),
  stateErrors: all.combos.reduce((a, c) => a + c.states.filter(s => s.error).length, 0),
  domArrivedMax: Math.max(0, ...all.combos.map(c => (c.dom && c.dom.arrived) || 0)),
  /* its own row. fontsNotLoaded = runs in which a page font did not load (0 = PASS); the geometry of such a run was
     measured in a fallback font and is not valid */
  fonts: (() => { const bad = all.combos.filter(c => (c.fonts || []).some(f => !f.loaded)); const first = (all.combos[0] && all.combos[0].fonts) || [];
    return { status: bad.length ? 'FAIL' : 'PASS', runs: all.combos.length, fontsNotLoaded: bad.length,
      families: first.map(f => ({ role: f.role, family: f.family, weight: f.weight })),
      missing: [...new Set(bad.flatMap(c => c.fonts.filter(f => !f.loaded).map(f => (f.family || f.role) + ' (' + f.why + ')')))] }; })(),
  perRun: all.combos.map(c => ({ combo: c.combo, findings: c.states.reduce((b, s) => b + (s.findings ? s.findings.length : 0), 0) + (c.wraps || []).length, pageErrors: c.errors.length, dom: c.dom || null })),
};
fs.writeFileSync(path.join(OUT, 'audit.json'), JSON.stringify(all, null, 1));
console.log('unique findings by check:', JSON.stringify(cnt), '→', path.join(OUT, 'audit.json'));
{ const f = all.counts.fonts; console.log('web fonts: ' + f.status + ' · ' + f.families.map(x => x.role + ' = ' + x.family + ' ' + x.weight).join(', ') + (f.fontsNotLoaded ? ' · NOT LOADED in ' + f.fontsNotLoaded + ' of ' + f.runs + ' runs: ' + f.missing.join('; ') + ' → the geometry above was measured in fallback fonts' : ' · loaded in all ' + f.runs + ' runs')); }
console.log('AUDIT_JSON ' + path.resolve(OUT, 'audit.json'));
