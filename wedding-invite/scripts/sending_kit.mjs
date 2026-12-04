// sending_kit.mjs · the pictures that make a BUILT invite "arrive like a real card" on WhatsApp.
//
// WRITES (next to index.html unless --out):
//   cover.jpg     1200 x 630, <= 300 KB: the link-preview image (og:image). Built with --base-url, index.html already points
//                 to BASE-URL/cover.jpg; upload both files to the host. Everything important sits inside the central 630 x 630
//                 square, because WhatsApp sometimes shows the preview as a centre-cropped square.
//   card-hi.jpg   1080 x 1350, <= ~450 KB: a complete still invitation (photo, names, parents, date, venue, functions,
//   card-en.jpg   closing) for guests who will not open a link; it can be sent as a photo or printed.
//
// HOW: opens the built page in headless Chromium, waits for its two web fonts (read from its --font-names / --font-text tokens), then lays each picture out INSIDE the page
// from the page's own CONFIG, PAINT (the painted pictures), DT / WORDS / weekdayOf (date words: digits 0-9, no locale calls),
// UI (fixed strings), keepNames, CSS variables and classes (.jh jharokha, .gn gold names, .label, the wall, parapet, cornice),
// and screenshots it at device scale 1 (exact pixel size). JPEG quality steps down from 92 until the file fits (floor 70).
//
// NEEDS: Node 18+, Playwright + its Chromium (looked for exactly like layout_audit.mjs), and the internet for the page's two Google
// Fonts (the pictures are refused, exit 4, if either did not load). Missing Playwright = one line + exit code 3.
// Layout notes: fonts from the page tokens · ॥ शुभ विवाह ॥ first on the card under the door toran · painted corners from
// div-paisley · cover A's mandap window as a late dusk (one pair with the photo) · even parents' blocks + report (frameClearPx).
// Cover B is always the default · the Hindi card's invitation = the traditional line
// "शुभ विवाह के मंगल अवसर पर आप सपरिवार सादर आमंत्रित हैं।" (only in place of the page's stock sentence; a changed sentence is kept) ·
// options.kitHonorifics (true/false, off by default): चि. / सौ.कां. before the names on the Hindi card · the heading clears the
// door toran's strands (headClearPx in the report).
// The Hindi still card closes on स्वागतोत्सुक · the families (the line
// "आपकी राह देखेंगे" is gone); the fit and everything above the footer stay as before, the freed height is shared around the
// closing (footer {freedPx, shiftPx} in the report). The English card and the covers do not change.
//
// usage:
//   nice -n 10 node scripts/sending_kit.mjs path/to/index.html [--out DIR] [--lang hi|en|both] [--cover a|b]
//        [--review] [--prefix NAME-]
//   --lang     which still cards to make (default both); the cover follows CONFIG.lang unless --lang is hi or en
//   --cover    b = the card on the thali with its envelope (no photo needed) [the default, always]
//              a = the haveli wall: the couple in the left jharokha, the mandap waiting at dusk in the right one, the toran
//                  between them [only when asked for]
//              (a forced 'a' without a portrait shows the painted night courtyard on the left and the mandap on the right, both in the same jharokha:
//               two different paintings, never a mirrored twin, never an empty opening)
//   --review   also writes cover-a.jpg, cover-b.jpg and, for each, -320.png (as a phone list shows it) and -square.png
//              (the centre-cropped square, at 320 px) for judging by eye
//   --prefix   put NAME- in front of every file name (e.g. a stress test set)
import path from 'path';
import fs from 'fs';
import { execSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath, pathToFileURL } from 'url';

/* ---------- find Playwright (same order as layout_audit.mjs) ---------- */
const HERE = path.dirname(fileURLToPath(import.meta.url));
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
const BLOCK_FONTS = args.includes('--block-fonts');   // test only: pretend Google Fonts is blocked (the local OFL copies then answer)
const NO_LOCAL_FONTS = args.includes('--no-local-fonts');   // test only: with --block-fonts, no local fallback (exit 4 as before)
const FILE = args[0] && !args[0].startsWith('--') ? args[0] : null;
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
if (!FILE) { console.error('usage: node scripts/sending_kit.mjs <index.html> [--out DIR] [--lang hi|en|both] [--cover a|b] [--review] [--prefix NAME-]'); process.exit(2); }
if (!fs.existsSync(FILE)) { console.error('sending kit: file not found: ' + FILE); process.exit(2); }
const OUT = path.resolve(opt('out', path.dirname(path.resolve(FILE))));
const LANG = opt('lang', 'both'), COVER = opt('cover', 'auto'), REVIEW = args.includes('--review'), PREFIX = opt('prefix', '');
if (!['hi', 'en', 'both'].includes(LANG)) { console.error('--lang must be hi, en or both'); process.exit(2); }
if (!['a', 'b', 'auto'].includes(COVER)) { console.error('--cover must be a or b'); process.exit(2); }
/* --prefix is a file-name prefix only: no folders, so nothing is written outside --out */
if (/[\\/]|\.\./.test(PREFIX) || PREFIX !== path.basename(PREFIX)) { console.error('--prefix must be a plain file-name prefix (no / \\ or ..); use --out to pick the folder'); process.exit(2); }
process.on('unhandledRejection', e => { console.error('sending kit crashed: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ').slice(0, 400)); process.exit(1); });
const PW = findPlaywright();
if (!PW) { console.error('sending kit not made: Playwright not found. Tried: WEDDING_INVITE_PLAYWRIGHT, node_modules above the script and the current folder, ' + PW_GLOBAL_TRIED.join(', ') + '. Do not install it: set WEDDING_INVITE_PLAYWRIGHT to the node_modules folder that holds playwright/; the preview tags and share-text.txt from build.py still work'); process.exit(3); }

/* ---------- the layouts (run INSIDE the built page) ---------- */
const KIT = String.raw`
window.__KIT = (function () {
  var D = document, R = null;
  function cssOf(sel, prop, pseudo) { var e = D.querySelector(sel); if (!e) return ''; var v = getComputedStyle(e, pseudo || null).getPropertyValue(prop); return v && v !== 'none' ? v : '' }
  var PARAPET = cssOf('#s-hero .parapet', 'background-image'), CORNICE = cssOf('#s-hero .cornice', 'background-image');
  /* the two fonts as the PAGE declares them: the first family of --font-names / --font-text, and the weight of the page's
     own gold names (.gn), so a template that changes its names font changes the kit with it */
  function firstFam(tok) { var v = getComputedStyle(D.documentElement).getPropertyValue(tok).trim(), m = /^(?:"([^"]+)"|'([^']+)'|([^,]+))/.exec(v); return m ? (m[1] || m[2] || m[3]).trim() : '' }
  function fonts() { var p = D.createElement('span'); p.className = 'gn'; p.textContent = 'x'; D.body.appendChild(p); var w = getComputedStyle(p).fontWeight || '400'; p.remove();
    return { names: firstFam('--font-names'), namesWeight: String(w), text: firstFam('--font-text') } }
  var NW = fonts().namesWeight;
  /* the garlands (decided by eye): the still card = the invite's door toran; cover A = see TOR.coverA.
     WEDDING_KIT_DEV (dev only, for side-by-side tests) may override them */
  var CORNER = (window.__KIT_DEV || {}).corner || 'paint';
  var TOR = Object.assign({ card: 'toran-door', coverA: 'toran-lush' }, (window.__KIT_DEV || {}).toran || {});
  /* the heading's clearance from the door toran's strands (px at 1080) and how it is won: 'toran' = a wider garland,
     'font' = a smaller heading, 'mix' = the heading down to HEAD_FONT_MIN of its size first, then a wider garland */
  var HEAD_CLEAR = 28, HEAD_FIX = (window.__KIT_DEV || {}).headFix || 'mix', HEAD_FONT_MIN = (window.__KIT_DEV || {}).headFontMin || .92;   // by eye: the heading gives up at most 8 %, the garland widens for the rest
  /* the HINDI still card says the neutral traditional line instead of the page's stock invitation
     sentence. Only the stock sentence is replaced: a sentence that differs from it (changed for a family)
     stays word for word. The English card keeps the page's sentence. */
  var INV_STOCK_HI = 'अपने विवाह के शुभ अवसर पर आपको सपरिवार सादर आमंत्रित करते हैं।';
  var INV_CARD_HI = 'शुभ विवाह के मंगल अवसर पर आप सपरिवार सादर आमंत्रित हैं।';
  function sameText(a, b) { var n = function (s) { s = String(s || ''); return (s.normalize ? s.normalize('NFC') : s).replace(/\s+/g, ' ').trim() }; return n(a) === n(b) }
  function invLine(l) { var s = ui('hero.invite', l); return l === 'hi' && sameText(s, INV_STOCK_HI) ? INV_CARD_HI : s }
  /* options.kitHonorifics (a family setting, off unless the family asks): चि. before the groom's name and सौ.कां. before
     the bride's, on the Hindi still card only. Off = the card exactly as without it */
  var HON = { groom: 'चि.', bride: 'सौ.कां.' };
  function honOn(l) { return l === 'hi' && (CONFIG.options || {}).kitHonorifics === true }
  function honHTML(k) { return '<span class="hn">' + E(HON[k]) + '</span>' }
  function E(s) { return esc(s) }
  function P(n) { return PAINT[n] ? PAINT[n].src : '' }
  function tx(o, l) { return o ? (o[l] != null ? o[l] : (o.hi || o.en || '')) : '' }
  function ui(k, l) { var u = UI[k]; return u ? u[l === 'en' ? 1 : 0] : '' }
  /* the portrait: a data URI made by build.py. It is never spliced into HTML text: jharokha() leaves an empty <img class="kp">
     and setPh() sets its src through the DOM. A portrait that does not decode counts as no portrait (BAD, from probe()) */
  var BAD = false;
  function phSrc() { var p = (CONFIG.photos || {}).portrait; return typeof p === 'string' ? p.trim() : '' }
  function hasPortrait() { return !!phSrc() && !BAD }
  function setPh(root) { var p = phSrc(); [].forEach.call(root.querySelectorAll('img.kp'), function (i) { i.setAttribute('src', p) }) }
  function probePh() { var p = phSrc(); if (!p) return Promise.resolve('none');
    return new Promise(function (res) { var i = new Image(), done = function (ok) { if (!ok) BAD = true; res(ok ? 'ok' : 'bad') };
      i.onload = function () { done(i.naturalWidth > 0) }; i.onerror = function () { done(false) }; setTimeout(function () { done(i.naturalWidth > 0) }, 10000); i.src = p }) }
  /* where the card toran's painted strands are, row by row (read once from the painting's alpha): for every row of the
     picture, the inner edge of the left and the right strand as a fraction of its width (scanned from the centre outwards;
     a row where the centre itself is painted, the rope, gives 0.5 / 0.5). Used to keep the heading clear of the strands. */
  var TORP = null;
  function torProfile() { var src = P(TOR.card); if (!src) return Promise.resolve();
    return new Promise(function (res) { var i = new Image();
      i.onload = function () { try { var w = i.naturalWidth, h = i.naturalHeight, cv = D.createElement('canvas'); cv.width = w; cv.height = h; var x = cv.getContext('2d'); x.drawImage(i, 0, 0);
        var d = x.getImageData(0, 0, w, h).data, L = [], R = [], m = w >> 1;
        for (var y = 0; y < h; y++) { var a = m, b = m; while (a >= 0 && d[(y * w + a) * 4 + 3] <= 40) a--; while (b < w && d[(y * w + b) * 4 + 3] <= 40) b++; L.push((a + 1) / w); R.push(b / w) }
        TORP = { L: L, R: R, h: h } } catch (e) { TORP = null } res() };
      i.onerror = function () { res() }; i.src = src }) }
  function probe() { return Promise.all([probePh(), torProfile()]).then(function (r) { return r[0] }) }
  function css() { return '' +
    '#sk{position:fixed;left:0;top:0;z-index:2147483647;font-family:var(--font-text);font-weight:400;color:var(--maroon);line-height:1.35;' +
    ' -webkit-font-smoothing:antialiased;text-rendering:geometricPrecision;font-kerning:normal;letter-spacing:0}' +
    '#sk img{max-width:none}' +
    '#sk .st{position:relative;overflow:hidden}' +
    '#sk .abs{position:absolute}' +
    '#sk .wallbg{background:var(--pilasters),var(--plaster) var(--grain)}' +
    '#sk .sky{position:absolute;left:0;right:0;top:0;background:var(--sky-dusk);background-size:100% 520%}' +
    '#sk .parapet{position:absolute;left:0;right:0;background-repeat:repeat-x;background-position:0 0}' +
    '#sk .cornice{position:absolute;left:0;right:0;height:14px}' +
    '#sk .cornice::before{content:"";position:absolute;left:0;right:0;top:4px;height:1px;background:var(--gg)}' +
    '#sk .cornice::after{content:"";position:absolute;left:0;right:0;top:14px;height:18px;background:linear-gradient(rgba(110,70,40,.16),rgba(110,70,40,0))}' +
    '#sk .nm{display:inline-block;white-space:nowrap;line-height:1.12}#sk .gn.nm{padding:.1em .14em .2em}' +
    '#sk .nm .pa{display:inline-block;font-size:.6em;margin:0 .42em 0 .5em;vertical-align:.1em;background:linear-gradient(180deg,#C9A256 0%,#AD7C24 55%,#86591A 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;-webkit-text-stroke:.006em #7a5212}' +
    '#sk .gn{-webkit-text-stroke:.009em #5f3c08}' +
    /* the honorific (चि. / सौ.कां.) in the names' own gold, much smaller, as a printed card sets it before the name */
    '#sk .hn{display:inline-block;font-size:.4em;margin-right:.3em;vertical-align:baseline;background:linear-gradient(180deg,#C9A256 0%,#AD7C24 55%,#86591A 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;-webkit-text-stroke:.006em #7a5212}' +
    '#sk .hna{display:table;margin:0 auto -.3em;line-height:1.1;padding:.1em .14em 0}' +
    /* the stacked form (name / small & / name), as the invite falls back to it */
    '#sk .s3{display:table;margin:0 auto}' +
    '#sk .a3{display:flex;align-items:center;justify-content:center;gap:.45em;line-height:1;margin:.06em 0 .02em}' +
    '#sk .a3 .gn{font-family:var(--font-names);font-weight:' + NW + ';font-synthesis:none}' +
    '#sk .a3::before,#sk .a3::after{content:"";height:2px;width:1.9em;background:var(--gg)}' +
    '#sk .shubh .dd{display:inline-block}' +
    '#sk .c{text-align:center}' +
    '#sk .lp{text-shadow:0 1px 0 rgba(255,255,255,.7)}' +
    '#sk .rule{display:flex;align-items:center;justify-content:center;gap:.5em}' +
    '#sk .rule::before,#sk .rule::after{content:"";height:2px;width:2.2em;background:var(--gg)}' +
    '#sk .rule::after{transform:scaleX(-1)}' +
    /* cover A: the haveli wall */
    '#sk .cvA .win{position:absolute}' +
    '#sk .cvA .win img{display:block;width:100%;height:100%}' +
    '#sk .cvA .col{position:absolute;left:300px;right:300px;top:226px;bottom:26px;display:flex;flex-direction:column;align-items:center;justify-content:center}' +
    /* the top edge of the wall: a plaster frieze band and the gilt cornice line (no sky strip at this crop) */
    '#sk .cvA .frz{position:absolute;left:0;right:0;top:0;height:17px;background:linear-gradient(180deg,#E9DBC0,#EFE3CD 70%,#F3E9D6);box-shadow:inset 0 -1px 0 rgba(255,255,255,.6)}' +
    /* the mandap waiting under the dusk sky, inside the second jharokha */
    /* one matching PAIR with the couple's window: the same frame, and a late-dusk scene in the photo's depth of tone (deep
       violet sky warming to an amber horizon, warm earth, the mandap lit from the front) instead of the pale day-dusk */
    '#sk .jh .ph.mw .dusk{background:linear-gradient(180deg,#3B2C55 0%,#5E4475 28%,#9E6C78 58%,#D8955F 84%,#E8AE72 100%)}' +
    '#sk .jh .ph.mw .dusk b{opacity:.92}' +
    '#sk .jh .ph.mw .gr{position:absolute;left:0;right:0;bottom:0;height:24%;background:radial-gradient(62% 60% at 50% 36%,rgba(255,214,150,.35),rgba(255,214,150,0) 70%),linear-gradient(180deg,#9C7350,#6F4E35)}' +
    '#sk .jh .ph.mw .md{position:absolute;left:50%;bottom:12%;width:90%;height:auto;transform:translateX(-50%);filter:drop-shadow(0 5px 4px rgba(40,18,8,.45)) saturate(1.05)}' +
    '#sk .cvA .shubh{font-weight:700;font-size:44px;line-height:1.25;white-space:nowrap}' +
    '#sk .cvA .when{font-weight:700;font-size:44px;line-height:1.3;white-space:nowrap}' +
    /* cover B: the card out of its envelope, resting on the brass thali on the silk flat-lay (the opening screen's world) */
    '#sk .cvB{background:#EFE5D3}' +
    '#sk .cvB .env{position:absolute;filter:drop-shadow(0 8px 12px rgba(70,40,15,.28))}' +
    '#sk .cvB .ncard{position:absolute;background:var(--card) var(--grain);box-shadow:0 14px 26px -8px rgba(70,40,15,.42),0 2px 4px rgba(70,40,15,.18);' +
    ' display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}' +
    '#sk .cvB .ncard::before,#sk .cvB .ncard::after{content:"";position:absolute;border:2px solid var(--gold-line);pointer-events:none}' +
    '#sk .cvB .ncard::before{inset:12px}#sk .cvB .ncard::after{inset:19px;border-width:1px}' +
    '#sk .cvB .shubh{font-weight:700;font-size:44px;line-height:1.25;white-space:nowrap}' +
    '#sk .cvB .when{font-weight:700;font-size:42px;line-height:1.3;white-space:nowrap}' +
    /* the still card: one centre line; the couple's window under the toran, the groom's name on its left, the bride's on its right */
    '#sk .card{background:var(--card) var(--grain);color:var(--maroon)}' +
    '#sk .card .frm{position:absolute;left:0;top:0;pointer-events:none;z-index:2}' +
    '#sk .card .dy{position:absolute;height:auto;max-width:none;z-index:1;filter:drop-shadow(0 3px 2px rgba(90,50,20,.22))}' +
    '#sk .card .in{position:absolute;left:62px;right:62px;top:35px;bottom:56px;display:flex;flex-direction:column;align-items:center;justify-content:center}' +
    '#sk .card .hero{position:relative;flex:none;width:956px}' +
    '#sk .card .tor{position:absolute;z-index:0;height:auto;max-width:none}' +
    '#sk .card .win{position:absolute;z-index:1}' +
    '#sk .card .win>img{display:block;width:100%;height:100%;filter:drop-shadow(4px 7px 6px rgba(90,55,25,.28))}' +
    '#sk .card .fl{position:absolute;display:flex;flex-direction:column;align-items:center;text-align:center}' +
    '#sk .card .fl .gn.nm{padding-bottom:.3em}' +
    /* the heading is a calm title (regular weight, smaller than the date): the DATE is the hero after the names */
    '#sk .card .shubh{position:absolute;left:478px;transform:translateX(-50%);z-index:1;margin:0;font-weight:400;line-height:1.25;white-space:nowrap}' +
    '#sk .card .nst{flex:none;display:flex;flex-direction:column;align-items:center;text-align:center}' +
    '#sk .card .par{color:var(--ink);line-height:1.4;text-wrap:balance;text-align:center}' +
    '#sk .card .divi{display:block;height:auto;flex:none}' +
    '#sk .card .inv{color:var(--ink);line-height:1.45;max-width:26em;text-wrap:balance;text-align:center;flex:none}' +
    '#sk .card .dt1{font-weight:700;line-height:1.25;text-align:center;flex:none}' +
    '#sk .card .dt2{line-height:1.35;text-align:center;color:var(--ink);text-wrap:balance;flex:none}' +
    '#sk .card .lbl{font-weight:700;line-height:1.3;flex:none}' +
    '#sk .card .fns{display:grid;width:max-content;grid-template-columns:max-content auto max-content;align-items:baseline;column-gap:18px;line-height:1.32;flex:none}' +
    '#sk .card .fns .fnm{font-weight:700;text-align:right;white-space:nowrap}' +
    '#sk .card .fns .fdot{width:8px;height:8px;transform:rotate(45deg);background:var(--brass);align-self:center;justify-self:center}' +
    '#sk .card .fns .fdt{color:var(--ink);white-space:nowrap}' +
    /* the wedding itself = the main event of the schedule, on purpose: maroon, bold, a larger gilt diamond in a fine ring */
    '#sk .card .fns .fdot.m{width:13px;height:13px;background:var(--gg);box-shadow:0 0 0 2px var(--card),0 0 0 3px var(--gold-line)}' +
    '#sk .card .fns .fdt.m{color:var(--maroon);font-weight:700}' +
    '#sk .card .fns.wrap{width:auto;max-width:100%}#sk .card .fns.wrap .fdt{white-space:normal}' +
    '#sk .card .fns.cols{display:flex;align-items:flex-start;column-gap:52px}#sk .card .fns.cols>.fns{column-gap:14px}' +
    '#sk .card .evb{position:relative;flex:none;display:flex;flex-direction:column;align-items:center;min-width:640px;padding:0 46px 20px}' +
    '#sk .card .evb .lbl::before,#sk .card .evb .lbl::after{display:none}' +
    '#sk .card .evb .ebf{position:absolute;left:0;top:0;pointer-events:none;overflow:visible}' +
    '#sk .card .clo{display:flex;flex-direction:column;align-items:center;flex:none}' +
    '#sk .card .aw{line-height:1.3}' +
    '#sk .card .fam{font-weight:700;line-height:1.3;text-align:center}' +
    '#sk .card .see{color:var(--ink);line-height:1.35;text-align:center}' +
    '#sk .card .sp{flex:1 1 0;max-height:110px}' }

  function mount(w, h) {
    if (!R) { var s = D.createElement('style'); s.textContent = css(); D.documentElement.appendChild(s); R = D.createElement('div'); R.id = 'sk'; D.documentElement.appendChild(R) }
    R.innerHTML = ''; R.style.width = w + 'px'; R.style.height = h + 'px'; window.scrollTo(0, 0);
    var st = D.createElement('div'); st.className = 'st'; st.style.width = w + 'px'; st.style.height = h + 'px'; R.appendChild(st); return st }

  /* the couple in the painted jharokha (the page's own .jh markup). No portrait: the painted night-courtyard window instead
     (a complete painted scene, never an empty opening). Never mirrored: a flipped twin of the same picture reads as a mistake */
  function jharokha(hPx) {
    var w = hPx * 620 / 1058;
    if (!hasPortrait()) return '<img src="' + P('court-night') + '" alt="" style="display:block;width:' + w.toFixed(1) + 'px;height:' + hPx + 'px;filter:drop-shadow(4px 7px 6px rgba(90,55,25,.28))">';
    return '<div class="jh" style="width:' + w.toFixed(1) + 'px;height:' + hPx + 'px"><div class="ph"><img class="kp" alt=""></div><img class="fr" src="' + P('jharokha') + '" alt=""></div>' }
  /* cover A without a portrait: the painted night courtyard seen through the SAME garlanded jharokha frame as the mandap
     window (its own painted frame sits under the opening's edge), so the two windows on the wall match */
  function nightWindow(hPx) {
    var w = hPx * 620 / 1058;
    return '<div class="jh" style="width:' + w.toFixed(1) + 'px;height:' + hPx + 'px"><div class="ph"><img src="' + P('court-night') + '" alt="" style="position:absolute;' +
      'left:-23.53%;top:-29.27%;width:147.06%;height:162.6%;max-width:none;object-fit:fill"></div><img class="fr" src="' + P('jharokha') + '" alt=""></div>' }
  /* the second window of cover A: the same jharokha, the mandap (where the pheras will be) waiting under the dusk sky */
  function mandapWindow(hPx) {
    var w = hPx * 620 / 1058;
    return '<div class="jh" style="width:' + w.toFixed(1) + 'px;height:' + hPx + 'px"><div class="ph mw"><div class="dusk"><b></b></div><div class="gr"></div>' +
      '<img class="md" src="' + P('mandap') + '" alt=""></div><img class="fr" src="' + P('jharokha') + '" alt=""></div>' }

  /* ॥ शुभ विवाह ॥ with the two dandas in their own spans, so the gaps can be made optically equal (fixShubh) */
  function shubhHTML(l) { var s = ui('shubh', l), m = /^(॥)\s*([\s\S]*?)\s*(॥)$/.exec(s);
    if (!m) return '<span class="sv">' + E(s) + '</span>';   /* one inline span, so its ink can be measured (headClear) */
    return '<span class="dd d1" style="margin-right:.28em">' + m[1] + '</span><span class="sv">' + E(m[2]) + '</span><span class="dd d2" style="margin-left:.28em">' + m[3] + '</span>' }
  /* measure the INK of each part (canvas text metrics in the same font) and move the closing danda so the gap before it
     equals the gap after the opening one */
  var CV = null;
  function ink(span) { if (!CV) CV = D.createElement('canvas').getContext('2d'); var cs = getComputedStyle(span);
    CV.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; var m = CV.measureText(span.textContent), r = span.getBoundingClientRect();
    return { l: r.left - m.actualBoundingBoxLeft, r: r.left + m.actualBoundingBoxRight } }
  function fixShubh(el) { if (!el) return null; var d1 = el.querySelector('.d1'), sv = el.querySelector('.sv'), d2 = el.querySelector('.d2'); if (!d1 || !sv || !d2) return null;
    var out = {};
    for (var k = 0; k < 2; k++) { var a = ink(d1), b = ink(sv), c = ink(d2), g1 = b.l - a.r, g2 = c.l - b.r;
      if (k === 0) out.before = [Math.round(g1 * 10) / 10, Math.round(g2 * 10) / 10];
      var ml = parseFloat(getComputedStyle(d2).marginLeft) || 0; d2.style.marginLeft = (ml + (g1 - g2)).toFixed(2) + 'px' }
    a = ink(d1); b = ink(sv); c = ink(d2); out.after = [Math.round((b.l - a.r) * 10) / 10, Math.round((c.l - b.r) * 10) / 10]; return out }

  /* h = with the honorifics (the Hindi still card with options.kitHonorifics only) */
  function namesHTML(l, h) { var c = CONFIG.couple; return '<span class="gn nm"><span class="pn">' + (h ? honHTML('groom') : '') + E(tx(c.groom, l)) + '</span><span class="pa">&amp;</span><span class="pn">' + (h ? honHTML('bride') : '') + E(tx(c.bride, l)) + '</span></span>' }
  function threeHTML(l, h) { var c = CONFIG.couple; return '<span class="gn nm s3">' + (h ? honHTML('groom') : '') + E(tx(c.groom, l)) + '</span><div class="a3"><span class="gn">&amp;</span></div><span class="gn nm s3">' + (h ? honHTML('bride') : '') + E(tx(c.bride, l)) + '</span>' }
  /* shrink one nowrap line to a width (floor = smallest size allowed); returns the size and whether it fits */
  function fit(el, maxW, maxPx, floorPx) { var fs = maxPx; el.style.fontSize = fs + 'px'; var w = el.getBoundingClientRect().width;
    if (w > maxW) { fs = Math.max(floorPx, Math.floor(fs * maxW / w)); el.style.fontSize = fs + 'px';
      while (el.getBoundingClientRect().width > maxW && fs > floorPx) { fs -= 1; el.style.fontSize = fs + 'px' } }
    return { px: fs, ok: el.getBoundingClientRect().width <= maxW + .5 } }
  /* true when a flex column's content spills past its top or bottom edge */
  function outside(col) { var r = col.getBoundingClientRect(), k = [].slice.call(col.children).filter(function (e) { return e.offsetParent !== null || getComputedStyle(e).display !== 'none' });
    var a = k[0].getBoundingClientRect(), b = k[k.length - 1].getBoundingClientRect(); return a.top < r.top - .5 || b.bottom > r.bottom + .5 }
  /* names on a cover = the invite's own rule: ONE line when it fits at or above the floor; otherwise three centred lines
     (name / a small & / name), shrunk until they fit the width and the column. Never a line that starts with "&". */
  function coverNames(nb, col, l, maxW, maxPx, floorPx, shrink) {
    nb.innerHTML = namesHTML(l); var o = fit(nb.firstChild, maxW, maxPx, floorPx);
    if (o.ok) { if (shrink) shrink(false); return { mode: 'one line', px: o.px } }
    nb.innerHTML = threeHTML(l); if (shrink) shrink(true);
    var nms = [].slice.call(nb.querySelectorAll('.s3')), amp = nb.querySelector('.a3'), px = Math.round(maxPx * .78), lo = Math.round(floorPx * .62);
    var setp = function (v) { nms.forEach(function (e) { e.style.fontSize = v + 'px' }); amp.style.fontSize = Math.round(v * .42) + 'px' }; setp(px);
    var bad = function () { return nms.some(function (e) { return e.getBoundingClientRect().width > maxW }) || outside(col) };
    while (px > lo && bad()) { px -= 2; setp(px) }
    return { mode: 'three lines', px: px, fits: !bad() } }
  function venueLine(l) { var v = tx((CONFIG.venue || {}).name, l), c = tx(CONFIG.city, l); return v.indexOf(c) > -1 ? v : v + ', ' + c }
  function shortWhen(l) { return DT.date[l] + ' · ' + tx(CONFIG.city, l) }

  /* ---------- cover A: the haveli wall ----------
     Both windows sit wholly OUTSIDE the central square (x 285-915), so WhatsApp's centre-cropped square shows only the toran,
     ॥ शुभ विवाह ॥, the names, the divider and the date on the plaster wall, and nothing cut in half. */
  function coverA(l) {
    var st = mount(1200, 630); st.className = 'st cvA wallbg';
    var winW = 250, winH = Math.round(winW * 1058 / 620), top = 36 + Math.round((630 - 36 - winH) / 2), ph = hasPortrait();
    /* the garland = TOR.coverA. lush = 420 px with the text under its lowest bell; door = 600 px, its two end strands
       frame the heading and the names like a doorway (the names fit between the strands) */
    var DOOR = TOR.coverA === 'toran-door', TW = DOOR ? 600 : 420, TH = Math.round(TW * (DOOR ? 556 / 1290 : 367 / 820)), NMW = DOOR ? Math.round(TW * .73) - 28 : 540;
    st.innerHTML = '<div class="frz"></div><div class="cornice" id="skC" style="top:13px"></div>' +
      '<div class="win" style="left:24px;top:' + top + 'px;width:' + winW + 'px;height:' + winH + 'px">' + (ph ? jharokha(winH) : nightWindow(winH)) + '</div>' +
      '<div class="win" style="right:24px;top:' + top + 'px;width:' + winW + 'px;height:' + winH + 'px">' + mandapWindow(winH) + '</div>' +
      '<img class="abs" src="' + P(TOR.coverA) + '" alt="" style="left:' + (600 - TW / 2) + 'px;top:14px;width:' + TW + 'px;height:' + TH + 'px">' +
      '<div class="col" style="top:' + (14 + (DOOR ? Math.round(TH * .3) + 6 : TH + 22)) + 'px"><p class="shubh lp" id="skS">' + shubhHTML(l) + '</p><div class="names" id="skN" style="margin-top:2px"></div>' +
      '<img id="skD" src="' + P('div-paisley') + '" alt="" style="display:block;width:300px;height:' + (300 * 87 / 600).toFixed(1) + 'px;margin:6px 0 10px">' +
      '<p class="when lp" id="skW">' + E(shortWhen(l)) + '</p></div>';
    st.querySelector('#skC').style.backgroundImage = CORNICE; setPh(st);
    var col = st.querySelector('.col'), dv = st.querySelector('#skD'), sS = st.querySelector('#skS');
    var w = fit(st.querySelector('#skW'), 540, 44, 32);
    var shr = function (three) { dv.style.width = three ? '210px' : '300px'; dv.style.height = ((three ? 210 : 300) * 87 / 600).toFixed(1) + 'px'; dv.style.margin = three ? '12px 0 8px' : '6px 0 10px';
      sS.style.fontSize = three ? '38px' : '44px'; sS.style.lineHeight = three ? '1.15' : '1.25' };
    var n = coverNames(st.querySelector('#skN'), col, l, NMW, 124, DOOR ? 70 : 72, shr);   // floor 72 (Rozha One is narrow: one line holds long names at a size above the three-line form's)
    return { names: n, when: w.px, shubhGaps: fixShubh(sS), portrait: ph } }

  /* ---------- cover B: the card out of its envelope, on the thali (the opening screen, one moment later) ---------- */
  function coverB(l) {
    var st = mount(1200, 630); st.className = 'st cvB';
    var s = 1200 / 1342, ew = 600, eh = ew * 595 / 766, cw = 560, ch = 566;
    st.innerHTML = '<img class="abs" src="' + P('flatlay') + '" alt="" style="left:' + (600 - 368) + 'px;top:' + (315 - 671) + 'px;width:736px;height:1342px;transform:rotate(-90deg) scale(' + s.toFixed(4) + ')">' +
      '<img class="abs env" src="' + P('envelope') + '" alt="" style="left:' + (548 - ew / 2) + 'px;top:' + (300 - eh / 2).toFixed(1) + 'px;width:' + ew + 'px;height:' + eh.toFixed(1) + 'px;transform:rotate(-9deg)">' +
      '<div class="ncard" style="left:' + (600 - cw / 2) + 'px;top:' + (315 - ch / 2) + 'px;width:' + cw + 'px;height:' + ch + 'px;transform:rotate(1.2deg)">' +
      '<div style="position:absolute;left:40px;right:40px;top:40px;bottom:40px;display:flex;flex-direction:column;align-items:center;justify-content:center" id="skCol">' +
      '<img id="skM" src="' + P('div-marigold') + '" alt="" style="display:block;width:250px;height:' + (250 * 127 / 600).toFixed(1) + 'px;margin:0 0 14px">' +
      '<p class="shubh lp" id="skS">' + shubhHTML(l) + '</p><div id="skN" style="margin-top:6px"></div>' +
      '<img id="skD" src="' + P('div-paisley') + '" alt="" style="display:block;width:280px;height:' + (280 * 87 / 600).toFixed(1) + 'px;margin:10px 0 16px">' +
      '<p class="when lp" id="skW">' + E(shortWhen(l)) + '</p></div></div>';
    var sS = st.querySelector('#skS'), mg = st.querySelector('#skM'), dv = st.querySelector('#skD');
    var w = fit(st.querySelector('#skW'), 470, 42, 30), sh = fit(sS, 470, 44, 32);
    var shr = function (three) { mg.style.width = three ? '170px' : '250px'; mg.style.height = ((three ? 170 : 250) * 127 / 600).toFixed(1) + 'px'; mg.style.marginBottom = three ? '6px' : '14px';
      dv.style.width = three ? '210px' : '280px'; dv.style.height = ((three ? 210 : 280) * 87 / 600).toFixed(1) + 'px'; dv.style.margin = three ? '10px 0 8px' : '10px 0 16px';
      sS.style.fontSize = three ? '36px' : sh.px + 'px' };
    var n = coverNames(st.querySelector('#skN'), st.querySelector('#skCol'), l, 470, 116, 78, shr);
    return { names: n, when: w.px, shubh: sh.px, shubhGaps: fixShubh(sS) } }

  /* ---------- the still card 1080 x 1350 ----------
     The card stock: the invite's fine gold double rule (2 px outer, 1 px inner with notched corners) with a painted corner
     ornament (div-paisley's rosette + paisleys) in each corner. ONE centre line (x 540). the door toran hangs from the inner
     rule, ॥ शुभ विवाह ॥ under its rope between its end strands, the window under the heading; the groom's name and parents stand on the window's left, the bride's on its right, both parents' lines with the same number of
     lines and a safe margin from the frame. When they cannot be balanced beside the window (very long lines), the top stacks
     instead: window, then both names on one line, then both parents' lines centred. Then the
     invitation, the DATE (the hero after the names), the functions (the wedding row marked as the main event) and the invite's
     closing, which two lit diyas flank. Equal spacers keep an even rhythm.
     The fit ladder: full size first; while the closing would cross the bottom margin, the next step is applied (smaller gaps, a
     smaller window, then text down to the 30 px body floor). With a portrait the window never goes below 400 px tall. */
  var CARD_STEPS = [{}, { gap: .85 }, { jh: 450 }, { gap: .72 }, { jh: 430 }, { gap: .62 }, { font: .97 }, { jh: 415 }, { gap: .54 },
    { font: .95 }, { jh: 400 }, { gap: .46 }, { font: .9375 }, { gap: .38 }, { inv1: true }, { nm: .9 }, { gap: .3 }, { nm: .82 },
    { gap: .22 }, { jh: 380 }, { jh: 360 }, { gap: .14 }, { jh: 340 }, { jh: 320 }, { jh: 300 }];
  var JH_MIN = 400;
  /* the double rule + four corner ornaments, one SVG over the whole card (nothing behind any text) */
  function frameSVG(w, h) {
    var r = 34, b = 31.5;
    var inner = 'M' + (b + r) + ' ' + b + 'H' + (w - b - r) + 'A' + r + ' ' + r + ' 0 0 0 ' + (w - b) + ' ' + (b + r) + 'V' + (h - b - r) +
      'A' + r + ' ' + r + ' 0 0 0 ' + (w - b - r) + ' ' + (h - b) + 'H' + (b + r) + 'A' + r + ' ' + r + ' 0 0 0 ' + b + ' ' + (h - b - r) +
      'V' + (b + r) + 'A' + r + ' ' + r + ' 0 0 0 ' + (b + r) + ' ' + b + 'Z';
    var arm = '<path d="M52.5 44C60 44 63.5 40.5 71 40.5" fill="none" stroke="url(#kgg)" stroke-width="1.5"/>' +
      '<path d="M71 40.5C77.5 35 90 35 101 40.5C90 46 77.5 46 71 40.5Z" fill="url(#kgg)"/>' +
      '<path d="M61 43C63.5 48.5 67.5 51.5 74 52.5C71 47.5 67 44.5 61 43Z" fill="url(#kgg)"/>' +
      '<circle cx="108" cy="40.5" r="2.3" fill="url(#kgg)"/>';
    var spr = '<path d="M44 35L53 44L44 53L35 44Z" fill="url(#kgg)"/><path d="M44 40.2L47.8 44L44 47.8L40.2 44Z" fill="#6E1A26"/>' +
      arm + '<g transform="matrix(0 1 1 0 0 0)">' + arm + '</g>';
    spr = '<g transform="translate(31.5 31.5) scale(1.45) translate(-31.5 -31.5)">' + spr + '</g>';
    var tf = ['', 'translate(' + w + ' 0) scale(-1 1)', 'translate(0 ' + h + ') scale(1 -1)', 'translate(' + w + ' ' + h + ') scale(-1 -1)'];
    /* the corner ornament is cut from the invite's own painted paisley divider (div-paisley): its rosette sits ON the
       corner of the double rule, a paisley + gilt spear runs along each rule from it (the side arm = the top arm reflected on
       the corner's diagonal, so the corner is symmetric). 'rule' = no ornament, a richer double rule; 'sprig' = small sprigs */
    if (CORNER === 'paint') {
      var pz = P('div-paisley'), ax = 27, as = .5, fs = .74;
      var crop = function (x0, cw, sc, dx, dy) { return '<svg x="' + dx + '" y="' + dy + '" width="' + (cw * sc).toFixed(1) + '" height="' + (87 * sc).toFixed(1) + '" viewBox="' + x0 + ' 0 ' + cw + ' 87" overflow="hidden">' +
        '<image href="' + pz + '" x="0" y="0" width="600" height="87"/></svg>' };
      var armP = crop(331, 269, as, ax + 15, ax - 87 * as / 2);
      spr = armP + '<g transform="matrix(0 1 1 0 0 0)">' + armP + '</g>' + crop(272, 58, fs, ax - 29 * fs, ax - 43.5 * fs);
    } else if (CORNER === 'rule') spr = '<path d="M27 27L33 21L39 27L33 33Z" fill="url(#kgg)"/>';
    return '<svg class="frm" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
      '<defs><linearGradient id="kgg" gradientUnits="userSpaceOnUse" x1="34" y1="30" x2="112" y2="58"><stop offset="0" stop-color="#9C6A16"/>' +
      '<stop offset=".32" stop-color="#D4A440"/><stop offset=".52" stop-color="#F3DCA0"/><stop offset=".7" stop-color="#D4A440"/><stop offset="1" stop-color="#A8761E"/></linearGradient>' +
      '<linearGradient id="kgr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#A8761E"/><stop offset=".5" stop-color="#E2BE6A"/><stop offset="1" stop-color="#A8761E"/></linearGradient></defs>' +
      '<rect x="23" y="23" width="' + (w - 46) + '" height="' + (h - 46) + '" fill="none" stroke="' + (CORNER === 'rule' ? 'url(#kgr)' : '#C9A253') + '" stroke-width="' + (CORNER === 'rule' ? 4 : 2) + '"/>' +
      '<path d="' + inner + '" fill="none" stroke="#C9A253" stroke-width="1"/>' +
      tf.map(function (t) { return '<g' + (t ? ' transform="' + t + '"' : '') + '>' + spr + '</g>' }).join('') + '</svg>' }
  /* the wedding row of the schedule: by its id, else the only function on the main date */
  function mainRow(fns) {
    var D0 = CONFIG.date || {}, ix = -1;
    fns.forEach(function (f, i) { if (ix < 0 && /wedding|vivah|vivaah|shaadi|shadi|phere|lagan/i.test(String(f.id || ''))) ix = i });
    if (ix < 0) { var same = []; fns.forEach(function (f, i) { var d = String(f.date).split('-').map(Number); if (d[0] === D0.year && d[1] === D0.month && d[2] === D0.day) same.push(i) }); if (same.length === 1) ix = same[0] }
    return ix }
  function card(l) {
    var st = mount(1080, 1350); st.className = 'st card';
    var c = CONFIG.couple, pa = CONFIG.parents || {}, fns = CONFIG.functions || [], mi = mainRow(fns), HONS = honOn(l);
    /* which parents' lines exist ("the couple hosts" = none; one side only = the stacked top, so the hero stays balanced) */
    var has = function (src) { return String(tx(src, l) || '').trim() !== '' }, gP = has(pa.groom), bP = has(pa.bride);
    /* the schedule panel is left out when there is nothing to list, or when the only function IS the wedding on the main date
       (the date block above already says it) */
    var D0 = CONFIG.date || {}, onMain = function (f) { var d = String(f.date || '').split('-').map(Number); return d[0] === D0.year && d[1] === D0.month && d[2] === D0.day };
    var noPanel = !fns.length || (fns.length === 1 && mi === 0 && onMain(fns[0]));
    /* one schedule row per function; short = without the weekday (the first thing a very long schedule gives up) */
    var row = function (f, i, short) { var d = String(f.date || '').split('-').map(Number), wd = weekdayOf(d[0], d[1], d[2]), m = i === mi ? ' m' : '';
      var dm = d[2] + ' ' + (l === 'en' ? WORDS.monthEn : WORDS.monthHi)[d[1] - 1];
      var day = short ? dm : (l === 'en' ? WORDS.dayShortEn[wd] + ', ' : WORDS.dayShortHi[wd] + ', ') + dm;
      return '<span class="fnm' + m + '">' + E(tx(f.name, l)) + '</span><i class="fdot' + m + '"></i><span class="fdt' + m + '">' + E(day + ' · ' + tx(f.time, l)) + '</span>' };
    /* cols 2 = two side-by-side lists (read down the left list, then the right), for a schedule too long for one */
    var rowsHTML = function (short, cols) { var all = fns.map(function (f, i) { return row(f, i, short) });
      if (cols !== 2) return all.join('');
      var h = Math.ceil(all.length / 2); return '<div class="fns">' + all.slice(0, h).join('') + '</div><div class="fns">' + all.slice(h).join('') + '</div>' };
    var rows = rowsHTML(false, 1);
    var when1 = l === 'en' ? DT.weekday.en + ', ' + DT.date.en : DT.weekday.hi + ' ' + DT.date.hi;
    st.innerHTML = frameSVG(1080, 1350) +
      '<img class="dy" id="kY1" src="' + P('diya-lit') + '" alt=""><img class="dy" id="kY2" src="' + P('diya-lit') + '" alt="" style="transform:scaleX(-1)">' +
      '<div class="in">' +
      '<div class="hero" id="kH"><img class="tor" id="kT" src="' + P(TOR.card) + '" alt=""><p class="shubh lp" id="kS">' + shubhHTML(l) + '</p><div class="win" id="kJ"></div>' +
        '<div class="fl" id="kFL"><div id="kG"></div><p class="par" id="kGP"></p></div>' +
        '<div class="fl" id="kFR"><div id="kB"></div><p class="par" id="kBP"></p></div></div>' +
      '<div class="nst" id="kNS"><div id="kNN"></div><p class="par" id="kP1"></p><p class="par" id="kP2"></p></div>' +
      '<div class="sp" id="sp1"></div>' +
      '<p class="inv" id="kI">' + E(invLine(l)) + '</p>' +
      '<div class="sp"></div>' +
      '<p class="dt1" id="kW">' + E(when1).replace(', ', ',&nbsp;') + '</p>' +
      '<p class="dt2" id="kV">' + E(DT.time[l]) + ' · ' + E(venueLine(l)) + '</p>' +
      '<div class="sp" id="sp3"' + (noPanel ? ' style="display:none"' : '') + '></div>' +
      /* the schedule in its own panel: a fine gold rule on three sides, the label set into the top rule like a printed card */
      '<div class="evb" id="kE"' + (noPanel ? ' style="display:none"' : '') + '><p class="lbl rule" id="kL">' + E(ui('fn.label', l)) + '</p>' +
      '<div class="fns" id="kF">' + rows + '</div></div>' +
      '<div class="sp"></div>' +
      '<img class="divi" id="kD2" src="' + P('div-marigold') + '" alt="">' +
      /* English closes on "Eagerly awaiting you" + the families (its last line would only repeat the first);
         Hindi closes on स्वागतोत्सुक · families too (the third line
         "आपकी राह देखेंगे" is gone from the still card). kSee is now an EMPTY, invisible line of the old line's exact height:
         it keeps the fit ladder (and so everything above the footer) exactly as before; the freed height is shared out
         around the closing after the fit (see footerShift below), so there is no hole under it */
      '<div class="clo" id="kC"><p class="aw">' + E(ui('fin.await', l)) + '</p><p class="fam" id="kFam">' + E(keepNames(tx(CONFIG.families, l))) + '</p>' +
        (l === 'en' ? '' : '<p class="see" id="kSee" aria-hidden="true" style="visibility:hidden">&nbsp;</p>') + '</div>' +
      '</div>';
    var $ = function (id) { return st.querySelector('#' + id) }, inn = st.querySelector('.in');
    var S = { jh: 470, gap: 1, font: 1, nm: 1, inv1: false, fnShort: false, fnCols: 1, fnTight: false, jhFloor: JH_MIN }, used = 0, info = {}, ph = hasPortrait();
    var ovf = function (k) { return $(k).scrollWidth > $(k).clientWidth + 1 };
    var nl = function (k) { return Math.round($(k).getBoundingClientRect().height / (parseFloat(getComputedStyle($(k)).fontSize) * 1.4)) };
    var parHTML = function (src, amp) { var h = E(keepNames(tx(src, l))); return amp ? h.replace(/&amp; /g, '&amp; ') : h };
    /* every line count a parents' block can take in a column without a word sticking out: {n: {html, maxWidth}} */
    function lineOpts(k, src, colW) { var res = {};
      [true, false].forEach(function (amp) { $(k).innerHTML = parHTML(src, amp);
        for (var mw = colW; mw >= Math.round(colW * .5); mw -= 6) { $(k).style.maxWidth = mw + 'px'; if (ovf(k)) break; var n = nl(k); if (!res[n]) res[n] = { html: parHTML(src, amp), mw: mw } } });
      return res }
    /* the printed-card break, when the text has that shape: "Son of / Smt. A & / Shri B", "श्रीमती A एवं / श्री B / के सुपुत्र" */
    function semLines(src) { var t = String(tx(src, l)).trim(), m;
      if ((m = /^(Son of|Daughter of|S\/o|D\/o)\s+(.+?)\s+(&|and)\s+(.+)$/i.exec(t))) return [m[1], m[2] + ' ' + m[3], m[4]];
      if ((m = /^(.+?)\s+(एवं|और|व)\s+(.+?)\s+((?:के|की)\s+\S+)$/.exec(t))) return [m[1] + ' ' + m[2], m[3], m[4]];
      return null }
    /* the printed-card break where one part is too long for the column ("Late Shri Rameshwar Agarwal"): each part
       on its own line(s), a long part wrapping inside the column; null when it needs more than 4 lines */
    function semWrap(k, src, colW) { var ls = semLines(src); if (!ls) return null;
      /* first with the page's honorific glue (keepNames: "Late Shri Rameshwar Agarwal" never breaks); if a glued name is wider
         than the column, only the surname may go to the next line (honorific + first name stay together) */
      var put = function (relax) { $(k).innerHTML = ls.map(function (x) { var t = keepNames(x); if (relax) t = t.replace(/\u00A0(?=[^\u00A0 ]+(?: |$))/g, ' ');
        return '<span style="display:block">' + E(t) + '</span>' }).join('') };
      $(k).style.maxWidth = colW + 'px'; put(false); if (ovf(k)) { put(true); if (ovf(k)) return null }
      var n = nl(k); return n <= 4 ? { html: $(k).innerHTML, mw: colW, n: n } : null }
    function semOpt(k, src, colW) { var ls = semLines(src); if (!ls) return null;
      $(k).innerHTML = ls.map(function (x) { return E(keepNames(x)) }).join('<br>'); $(k).style.maxWidth = colW + 'px';
      if (ovf(k) || nl(k) !== ls.length) return null; return { html: $(k).innerHTML, mw: colW } }
    /* the two-sided top; false when it cannot be done well (a name below 50 px, or the parents' lines cannot be balanced in <= 3) */
    function sideTop(W, H, wTop, body, g) {
      /* SAFE 24 → 40 (the names and parents' lines kept >= ~70 px from the inner rule and clear of the painted corner arms) */
      var SAFE = 40, G = 30, colW = Math.floor((956 - W) / 2) - G - SAFE;
      $('kFL').style.display = ''; $('kFR').style.display = ''; $('kNS').style.display = 'none';
      ['kFL', 'kFR'].forEach(function (k, i) { var e = $(k); e.style.width = colW + 'px'; e.style.left = (i ? 956 - SAFE - colW : SAFE) + 'px' });
      $('kG').innerHTML = '<span class="gn nm">' + E(tx(c.groom, l)) + '</span>'; $('kB').innerHTML = '<span class="gn nm">' + E(tx(c.bride, l)) + '</span>';
      var g1 = fit($('kG').firstChild, colW - 8, 86 * S.nm, 50), b1 = fit($('kB').firstChild, colW - 8, 86 * S.nm, 50), np = Math.min(g1.px, b1.px);
      if (!g1.ok || !b1.ok) { info.sideNo = 'a name below 50 px at window ' + H; return false }
      [$('kG'), $('kB')].forEach(function (b) { b.firstChild.style.fontSize = np + 'px' });
      info.namesPx = np;
      /* room under a name only as deep as its letters go (u / uu / ri matras and a visible halant hang far below the line) */
      [$('kG'), $('kB')].forEach(function (b) { var tt = b.textContent; b.firstChild.style.paddingBottom = /[ु-ॄ्ॢॣ]/.test(tt) ? '.28em' : /[gjpqy]/.test(tt) ? '.18em' : '.08em' });
      /* the honorifics, measured AFTER the names are sized so they never shrink a name: in front of the name when both
         sides still fit their column at the same size, otherwise (long names) a small gold line just above each name.
         Both sides always take the same placement. */
      if (HONS) { var mw = colW - 8;
        [['kG', 'groom'], ['kB', 'bride']].forEach(function (q) { var nmEl = $(q[0]).firstChild; nmEl.insertAdjacentHTML('afterbegin', honHTML(q[1])) });
        var inl = [$('kG'), $('kB')].every(function (b) { return b.firstChild.getBoundingClientRect().width <= mw + .5 });
        if (!inl) [['kG', 'groom'], ['kB', 'bride']].forEach(function (q) { var b = $(q[0]), hn = b.firstChild.querySelector('.hn'); if (hn) hn.remove();
          b.insertAdjacentHTML('afterbegin', '<span class="gn hna" style="font-size:' + Math.max(30, Math.round(np * .4)) + 'px">' + E(HON[q[1]]) + '</span>') });
        info.honorifics = inl ? 'before the names' : 'above the names' }
      ['kGP', 'kBP'].forEach(function (k) { $(k).style.fontSize = body + 'px'; $(k).style.marginTop = Math.round(4 * g) + 'px'; $(k).style.display = gP ? '' : 'none' });
      if (!gP && !bP) { info.parentLines = [0, 0]; $('kGP').innerHTML = ''; $('kBP').innerHTML = '' } else {
      /* the same number of lines on both sides: the fewest both can take (<= 2); at 3 lines the printed-card break on both
         sides when both texts have that shape; otherwise no way to balance = the stacked top */
      var oG = lineOpts('kGP', pa.groom, colW), oB = lineOpts('kBP', pa.bride, colW), sG = semOpt('kGP', pa.groom, colW), sB = semOpt('kBP', pa.bride, colW), n = 0, pick = null;
      for (var k = 1; k <= 2; k++) if (oG[k] && oB[k]) { n = k; pick = [oG[k], oB[k]]; break }
      if (!pick && sG && sB && semLines(pa.groom).length === 3 && semLines(pa.bride).length === 3) pick = [sG, sB];
      if (!pick && oG[3] && oB[3]) pick = [oG[3], oB[3]];
      /* both texts have the printed-card shape but one part is too long: wrap inside the parts, only when both
         blocks then have the SAME number of lines (even blocks), rather than fall back to the much taller stacked top */
      if (!pick) { var wG = semWrap('kGP', pa.groom, colW), wB = semWrap('kBP', pa.bride, colW);
        if (wG && wB && wG.n === wB.n) { pick = [wG, wB]; info.parentWrap = [wG.n, wB.n] } }
      if (!pick) { info.sideNo = 'parents not balanced at window ' + H + ' (cols ' + colW + '; lines g ' + Object.keys(oG) + ' b ' + Object.keys(oB) + '; wrap ' + (wG ? wG.n : '-') + '/' + (wB ? wB.n : '-') + ')'; return false }
      $('kGP').innerHTML = pick[0].html; $('kGP').style.maxWidth = pick[0].mw + 'px'; $('kBP').innerHTML = pick[1].html; $('kBP').style.maxWidth = pick[1].mw + 'px';
      info.parentLines = [nl('kGP'), nl('kBP')] }
      /* both blocks share one top, so the two names sit on one line; the pair is centred on the window's opening */
      var hB = Math.max($('kFL').getBoundingClientRect().height, $('kFR').getBoundingClientRect().height);
      var top = Math.max(wTop, Math.round(wTop + H * .49 - hB / 2), info.strandBottom ? info.strandBottom + 10 : 0);
      $('kFL').style.top = top + 'px'; $('kFR').style.top = top + 'px';
      info.hero = { window: W + 'x' + H, cols: colW, blockTop: top + 35 };
      return Math.max(wTop + H, top + hB) }
    /* the stacked top: names on one line (or name / small & / name), then both parents' lines centred */
    function stackTop(W, H, wTop, body, g) {
      $('kFL').style.display = 'none'; $('kFR').style.display = 'none'; $('kNS').style.display = '';
      var nn = $('kNN'); nn.innerHTML = namesHTML(l); var o = fit(nn.firstChild, 900, 84 * S.nm, 56);
      /* with the honorifics the one line keeps the same floor; when it no longer fits, the three-line form takes them */
      if (HONS && o.ok) { var o0 = o.px; nn.innerHTML = namesHTML(l, true); o = fit(nn.firstChild, 900, o0, 56); info.honorifics = 'before the names' + (o.ok && o.px < o0 ? ' (line ' + o0 + ' → ' + o.px + ' px)' : '') }
      if (!o.ok) { nn.innerHTML = threeHTML(l, HONS); var px = Math.round(76 * S.nm); [].forEach.call(nn.querySelectorAll('.s3'), function (e) { e.style.fontSize = px + 'px' }); nn.querySelector('.a3').style.fontSize = Math.round(px * .42) + 'px'; if (HONS) info.honorifics = 'before the names (three lines)' }
      info.namesPx = o.ok ? o.px : 'three lines';
      $('kNS').style.marginTop = Math.round(6 * g) + 'px';
      var firstP = gP ? 'kP1' : 'kP2';
      [['kP1', pa.groom, gP], ['kP2', pa.bride, bP]].forEach(function (q) { var e = $(q[0]); e.style.display = q[2] ? '' : 'none'; if (!q[2]) { e.innerHTML = ''; return } e.innerHTML = parHTML(q[1], true); e.style.fontSize = body + 'px';
        e.style.marginTop = (q[0] !== firstP ? Math.round(2 * g) : Math.round(4 * g)) + 'px'; e.style.maxWidth = '900px'; e.style.whiteSpace = 'nowrap';
        if (!fit(e, 900, body, 30).ok) { e.style.whiteSpace = 'normal'; e.style.fontSize = body + 'px' } });
      info.hero = { window: W + 'x' + H, top: 'stacked' };
      return wTop + H }
    function apply() {
      var f = S.font, g = S.gap, body = 32 * f, H = ph ? Math.max(S.jh, S.jhFloor) : S.jh, W = Math.round(H * 620 / 1058);
      /* ॥ शुभ विवाह ॥ opens the card, as on the invite (heading, then the names).
         door toran (the invite's hero garland): its rope hangs just under the inner rule (card y 35) and its two end
         strands frame the window like a doorway; the heading sits under the rope, between the strands, and the window's crown
         starts under the heading. The opening between the strands (73 % of the width) is made just wider than the window and the
         heading. lush toran: heading first, the toran under it, the window ~12 px under its lowest bell. */
      /* Devanagari in Tiro looks ~10 % smaller than Latin at the same px: the Hindi heading is set at 46, the English at 42 */
      var SHP = (l === 'en' ? 42 : 46) * f, sk = $('kS'), tTop, wTop, TW, TH, TW0;
      /* the top of the card (heading, garland, window, names) for one way of clearing the heading: 'none' = the base
         sizes, 'mix' = HEAD_FIX (heading down to HEAD_FONT_MIN, then a wider garland), 'font' = only a smaller heading */
      var heroAt = function (mode) {
      sk.style.fontSize = SHP + 'px'; sk.style.lineHeight = '1.25';
      if (TOR.card === 'toran-door') {
        var t0 = $('kT'), shPx = SHP, twMin = 0;
        var place = function () { sk.style.fontSize = shPx + 'px';
          var shW = Math.min(sk.getBoundingClientRect().width, 560);
          TW = Math.min(640, Math.max(twMin, Math.round(Math.max(W + 60, shW + 60) / .73))); TH = Math.round(TW * 556 / 1290); tTop = 0;
          fit(sk, Math.round(TW * .73) - 40, shPx, 30);
          var shTop = Math.round(TH * .30) + 2; sk.style.top = shTop + 'px';
          wTop = Math.max(Math.round(TH * .39), shTop + Math.round(sk.getBoundingClientRect().height)) + Math.round(4 + 6 * g);
          t0.style.width = TW + 'px'; t0.style.left = Math.round(478 - TW / 2) + 'px'; t0.style.top = tTop + 'px' };
        place(); TW0 = TW; twMin = TW0;   // the garland never gets smaller than its base size when the heading shrinks
        /* the heading must clear the strands comfortably: no painted strand within
           HEAD_CLEAR px of its letters, left or right, over the rows they cover (+ the same margin above and below). */
        var hc = mode === 'none' ? null : headClear(), it = 0;
        while (hc && Math.min(hc[0], hc[1]) < HEAD_CLEAR && it++ < 80) {
          if (mode === 'font' || shPx > SHP * HEAD_FONT_MIN) shPx = Math.max(30, shPx - 1);
          else if (TW < 640) twMin = TW + 4; else if (shPx > 30) shPx -= 1; else break;
          place(); hc = headClear() }
        info.headFix = { px: Math.round(shPx * 10) / 10, toran: TW, way: mode };
        info.strandBottom = Math.round(TH * .97); info.strandX = [Math.round(478 - TW * .44), Math.round(478 + TW * .44)];
      } else {
        TW = Math.min(Math.round(W * 1.34), 380); TH = Math.round(TW * 367 / 820); TW0 = TW;
        fit(sk, 900, SHP, 30); sk.style.top = '0px';
        tTop = Math.round(sk.getBoundingClientRect().height) + Math.round(2 + 6 * g); wTop = tTop + TH + 12; info.strandBottom = 0;
      }
      var t = $('kT'); t.style.width = TW + 'px'; t.style.left = Math.round(478 - TW / 2) + 'px'; t.style.top = tTop + 'px';
      var j = $('kJ'); j.innerHTML = jharokha(H); setPh(j); j.style.width = W + 'px'; j.style.height = H + 'px'; j.style.left = Math.round(478 - W / 2) + 'px'; j.style.top = wTop + 'px';
      var h1 = gP === bP ? sideTop(W, H, wTop, body, g) : false; info.top = 'side';
      if (h1 === false) { h1 = stackTop(W, H, wTop, body, g); info.top = 'stacked' }
      return h1 };
      var hh = heroAt(HMODE);
      $('kH').style.height = hh + 'px'; info.hero.toran = TW; info.hero.toran0 = TW0;
      [].forEach.call(inn.querySelectorAll('.sp'), function (s) { s.style.minHeight = Math.round(14 + 24 * g) + 'px' });
      $('kI').style.fontSize = body + 'px'; $('kI').style.marginTop = Math.round(6 * g) + 'px'; $('kI').style.whiteSpace = 'normal'; $('kI').style.maxWidth = '26em';
      if (S.inv1) { $('kI').style.whiteSpace = 'nowrap'; $('kI').style.maxWidth = 'none'; var iv = fit($('kI'), 860, body, 30); if (!iv.ok) { $('kI').style.whiteSpace = 'normal'; $('kI').style.maxWidth = '26em'; $('kI').style.fontSize = body + 'px' } }
      $('kW').style.fontSize = 48 * f + 'px';
      $('kV').style.fontSize = body + 'px'; $('kV').style.marginTop = Math.round(4 * g) + 'px';
      $('kL').style.fontSize = '30px'; $('kL').style.marginBottom = Math.round(10 * g) + 'px';
      if (S.fnShort || S.fnCols === 2) { $('kF').innerHTML = rowsHTML(S.fnShort, S.fnCols); $('kF').classList.toggle('cols', S.fnCols === 2) }
      if (S.fnTight) $('kF').style.lineHeight = '1.18';
      $('kF').style.fontSize = body + 'px'; $('kF').style.rowGap = Math.round(6 * g) + 'px';
      [].forEach.call($('kF').querySelectorAll('.fns'), function (e) { e.style.rowGap = Math.round(6 * g) + 'px' });
      $('kD2').style.width = '220px'; $('kD2').style.margin = '0 0 ' + Math.round(4 * g) + 'px';
      $('kC').querySelector('.aw').style.fontSize = '30px'; $('kFam').style.fontSize = 40 * f + 'px'; $('kFam').style.marginTop = Math.round(2 * g) + 'px';
      if ($('kSee')) { $('kSee').style.fontSize = body + 'px'; $('kSee').style.marginTop = Math.round(4 * g) + 'px' }
      $('kF').classList.remove('wrap'); info.fnsPx = fit($('kF'), 860, body, 30).px;
      if ($('kF').getBoundingClientRect().width > 861) { $('kF').classList.add('wrap'); $('kF').style.fontSize = '30px'; info.fnsWrap = true }
      eventFrame();
      $('kW').style.whiteSpace = 'nowrap'; var wf = fit($('kW'), 956, 48 * f, 34); info.whenPx = wf.px; if (!wf.ok) $('kW').style.whiteSpace = 'normal';
      $('kV').style.whiteSpace = 'nowrap'; var vf = fit($('kV'), 956, body, 30); if (!vf.ok) $('kV').style.whiteSpace = 'normal';
      $('kFam').style.whiteSpace = 'nowrap'; var ff = fit($('kFam'), 780, 40 * f, 32); if (!ff.ok) $('kFam').style.whiteSpace = 'normal';
      if ($('kSee')) { $('kSee').style.whiteSpace = 'nowrap'; var sf = fit($('kSee'), 780, body, 30); if (!sf.ok) $('kSee').style.whiteSpace = 'normal' }
    }
    /* the schedule panel's rule: the card frame's language at a smaller size (1 px gold, notched corners, a small diamond in
       each notch), open at the top where the label sits */
    function eventFrame() { var eb = $('kE'), lb = $('kL'), o = eb.querySelector('.ebf'); if (o) o.remove();
      var w = eb.offsetWidth, h = eb.offsetHeight, rg = D.createRange(); rg.selectNodeContents(lb); var lw = rg.getBoundingClientRect().width;
      var y0 = lb.offsetTop + lb.offsetHeight * .52, x0 = .5, x1 = w - .5, y1 = h - .5, r = 13, cx = w / 2, gp = 18, d = 4.5;
      var pth = 'M' + (cx + lw / 2 + gp) + ' ' + y0 + 'H' + (x1 - r) + 'A' + r + ' ' + r + ' 0 0 0 ' + x1 + ' ' + (y0 + r) + 'V' + (y1 - r) + 'A' + r + ' ' + r + ' 0 0 0 ' + (x1 - r) + ' ' + y1 +
        'H' + (x0 + r) + 'A' + r + ' ' + r + ' 0 0 0 ' + x0 + ' ' + (y1 - r) + 'V' + (y0 + r) + 'A' + r + ' ' + r + ' 0 0 0 ' + (x0 + r) + ' ' + y0 + 'H' + (cx - lw / 2 - gp);
      var dm = [[x0 + 5, y0 + 5], [x1 - 5, y0 + 5], [x0 + 5, y1 - 5], [x1 - 5, y1 - 5]].map(function (p) { return '<path d="M' + p[0] + ' ' + (p[1] - d) + 'L' + (p[0] + d) + ' ' + p[1] + 'L' + p[0] + ' ' + (p[1] + d) + 'L' + (p[0] - d) + ' ' + p[1] + 'Z" fill="#B8862B"/>' }).join('');
      var tips = [cx - lw / 2 - gp, cx + lw / 2 + gp].map(function (x, i) { return '<path d="M' + x + ' ' + (y0 - 3.5) + 'L' + (x + (i ? -5 : 5)) + ' ' + y0 + 'L' + x + ' ' + (y0 + 3.5) + 'L' + (x + (i ? 5 : -5)) + ' ' + y0 + 'Z" fill="#B8862B"/>' }).join('');
      eb.insertAdjacentHTML('beforeend', '<svg class="ebf" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><path d="' + pth + '" fill="none" stroke="#C9A253" stroke-width="1.2"/>' + dm + tips + '</svg>') }
    /* the smallest gap between the heading's INK and the toran's painted strands, [left, right] in card px, over every row
       the heading's letters cover, widened by HEAD_CLEAR above and below, so a strand's tip just above a letter also counts
       (null without the profile or for another garland) */
    function headClear() { if (!TORP || TOR.card !== 'toran-door') return null;
      var sk = $('kS'), tr = $('kT').getBoundingClientRect(); if (!tr.width || !tr.height) return null;
      var parts = [].slice.call(sk.querySelectorAll('.dd,.sv')); if (!parts.length) return null;
      if (!CV) CV = D.createElement('canvas').getContext('2d');
      var L = 1e9, Rr = -1e9, T = 1e9, B = -1e9;
      parts.forEach(function (sp) { var cs = getComputedStyle(sp); CV.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
        var m = CV.measureText(sp.textContent), r = sp.getBoundingClientRect(), base = r.top + m.fontBoundingBoxAscent;
        L = Math.min(L, r.left - m.actualBoundingBoxLeft); Rr = Math.max(Rr, r.left + m.actualBoundingBoxRight);
        T = Math.min(T, base - m.actualBoundingBoxAscent); B = Math.max(B, base + m.actualBoundingBoxDescent) });
      var gl = 1e9, gr = 1e9;
      for (var y = Math.ceil(T - HEAD_CLEAR); y <= Math.floor(B + HEAD_CLEAR); y++) { if (y < tr.top || y >= tr.bottom) continue;
        var row = Math.min(TORP.h - 1, Math.max(0, Math.floor((y - tr.top) / tr.height * TORP.h)));
        /* only the STRANDS count (inner edge in the outer 23 % of the door toran's width: its short inner strands sit at
           20.5 %, the long ones at ~12 %); the rope and its leaf fringe above the heading are not strands */
        if (TORP.L[row] < .23) gl = Math.min(gl, L - (tr.left + TORP.L[row] * tr.width));
        if (TORP.R[row] > .77) gr = Math.min(gr, tr.left + TORP.R[row] * tr.width - Rr) }
      return gl > 1e8 || gr > 1e8 ? null : [Math.round(gl), Math.round(gr)] }
    function over() { var last = $('kC').getBoundingClientRect(), box = inn.getBoundingClientRect(), first = $('kH').getBoundingClientRect(); return Math.max(last.bottom - box.bottom, box.top - first.top) }
    /* the whole fit is run with the heading cleared the HEAD_FIX way ('mix'); on a tight card a wider (so taller) garland
       can cost the card something the base layout kept (a smaller window, smaller text or gaps, a last resort): then the fit
       is run again with only a smaller heading ('font'), which never costs height. So the fix moves nothing else. */
    var HMODE = HEAD_FIX === 'font' ? 'font' : 'mix', S0 = Object.assign({}, S);
    function score() { return [ph ? Math.max(S.jh, S.jhFloor) : S.jh, S.font, S.nm, S.gap, S.inv1 ? 0 : 1, S.fnShort ? 0 : 1, S.fnCols === 2 ? 0 : 1, S.fnTight ? 0 : 1, info.top === 'side' ? 1 : 0] }
    function worse(a, b) { for (var i = 0; i < a.length; i++) { if (a[i] < b[i] - 1e-9) return true } return false }
    function fitCard() { S = Object.assign({}, S0); info = {}; var last = [];
    for (used = 0; used < CARD_STEPS.length; used++) { Object.assign(S, CARD_STEPS[used]); apply(); if (over() <= 0) break }
    /* the steps can overshoot: give the window back what still fits (10 px at a time, up to the full size) */
    /* the steps can overshoot: give back what still fits, in this order: the window (10 px at a time), the names' size, the
       text size, then the gaps (the two-line invitation first) */
    /* giving back never trades the two-sided top for the stacked one (a bigger window narrows the name columns) */
    var tryS = function (k, v) { var keep = S[k], was = info.top; S[k] = v; apply(); if (over() > 0 || (was === 'side' && info.top !== 'side')) { S[k] = keep; apply(); return false } return true };
    /* a roomy card that came out stacked only because the full-size window leaves the name columns too narrow: a smaller
       window (down to the 400 px floor) that gives the two-sided top wins */
    if (info.top === 'stacked' && gP && bP && over() <= 0) { var j0 = S.jh, okSide = false;
      for (var hs = S.jh - 10; hs >= JH_MIN && !okSide; hs -= 10) { S.jh = hs; apply(); okSide = info.top === 'side' && over() <= 0 }
      if (!okSide) { S.jh = j0; apply() } }
    if (over() <= 0) {
      if (S.inv1) tryS('inv1', false);
      for (var hb = S.jh + 10; hb <= 470; hb += 10) if (!tryS('jh', hb)) break;
      [1, .9].some(function (v) { return v > S.nm && tryS('nm', v) });
      [1, .97, .95].some(function (v) { return v > S.font && tryS('font', v) });
      for (var gb = Math.round((S.gap + .08) * 100) / 100; gb <= 1; gb = Math.round((gb + .08) * 100) / 100) if (!tryS('gap', gb)) break }
    /* a schedule still too long after the whole ladder (8-10 functions): first the weekdays go, then the list splits into two
       side-by-side lists. Only ever reached when the ladder could not fit the card, so a normal card is never touched */
    if (over() > 0 && fns.length > 1 && !noPanel) { S.fnShort = true; apply(); last.push('no weekdays') }
    if (over() > 0 && fns.length >= 6 && !noPanel) { S.fnCols = 2; apply(); if ($('kF').classList.contains('wrap') || $('kF').getBoundingClientRect().width > 861) { S.fnCols = 1; apply() } else last.push('two lists') }
    if (over() > 0 && fns.length >= 4 && !noPanel) { S.fnTight = true; apply(); last.push('tight rows') }
    /* the very last resort: the couple's window below its usual 400 px floor (never below 300) */
    for (var jf = JH_MIN - 20; over() > 0 && ph && jf >= 300; jf -= 20) { S.jhFloor = jf; apply(); if (last.indexOf('smaller window') < 0) last.push('smaller window') }
    if (over() > 0 && S.gap > .06) { S.gap = .06; apply(); last.push('tightest gaps') }
    if (over() > 0 && S.nm > .74) { S.nm = .74; apply(); last.push('smaller names') }
    if (last.length) info.lastResort = last;
    return score() }
    var sc = fitCard();
    if (TOR.card === 'toran-door' && HMODE === 'mix' && info.headFix && info.headFix.toran > (info.hero.toran0 || 0)) {
      var sMix = sc; HMODE = 'none'; var sNone = fitCard();
      HMODE = worse(sMix, sNone) ? 'font' : 'mix'; sc = fitCard(); if (HMODE === 'font') info.headFix.why = 'a wider garland would cost this card ' + JSON.stringify(sNone) + ' → ' + JSON.stringify(sMix) }
    info.shubhGaps = fixShubh($('kS'));
    info.headClearPx = headClear();
    /* Hindi card: the closing lost its third line. The fit above was made with that line's height kept (kSee,
       invisible), so nothing above the footer moves; the freed height F is shared half above, half below the closing: the
       marigold divider and the two closing lines move down F/2 together (relative offset, no layout change), so the gap to
       the schedule grows by F/2 and the bottom keeps F/2 more air than the old last line had. The diyas follow the
       families' line (they are placed from it below). English has no kSee: untouched. */
    if ($('kSee')) { var ks = $('kSee'), fF = ks.getBoundingClientRect().height + (parseFloat(getComputedStyle(ks).marginTop) || 0), fSh = Math.round(fF / 2);
      [$('kD2'), $('kC').querySelector('.aw'), $('kFam')].forEach(function (e) { e.style.position = 'relative'; e.style.top = fSh + 'px' });
      info.footer = { freedPx: Math.round(fF * 10) / 10, shiftPx: fSh } }
    /* two lit diyas flank the closing, level with the families' line, outside its widest line; left out when there is no room */
    var sr = st.getBoundingClientRect(), cw = 0;
    [].forEach.call($('kC').children, function (e) { var r = D.createRange(); r.selectNodeContents(e); cw = Math.max(cw, r.getBoundingClientRect().width) });
    /* each diya keeps clear of the corner ornament (x < 170) and 34 px from the text; smaller when the line is long, none below 50 px */
    var fr = $('kFam').getBoundingClientRect(), dw = Math.min(68, Math.round(540 - cw / 2 - 34 - 170)), dh = Math.round(dw * 104 / 131), dx = Math.round(540 - cw / 2 - 34 - dw);
    var dTop = Math.round(fr.top - sr.top + fr.height * .5 - dh * .5);
    if (dw >= 50) { $('kY1').style.cssText = 'left:' + dx + 'px;top:' + dTop + 'px;width:' + dw + 'px'; info.diyaPx = dw; $('kY2').style.cssText = 'left:' + (1080 - dx - dw) + 'px;top:' + dTop + 'px;width:' + dw + 'px;transform:scaleX(-1)'; info.diyas = true }
    else { $('kY1').style.display = 'none'; $('kY2').style.display = 'none'; info.diyas = false }
    var sps = [].map.call(inn.querySelectorAll('.sp'), function (s) { return Math.round(s.getBoundingClientRect().height) });
    info.spacers = sps; info.state = Object.assign({}, S); info.overflowPx = Math.max(0, Math.round(over()));
    /* overflowPx = how far the content crosses the SAFE box (35 px top / 56 px bottom inside the card), which is not
       the same as cut off: nothing clips there. frameClearPx = the smallest gap between any text or the window and the inner
       gold rule (31.5 px from the edge); below 0 = the text runs over the frame */
    (function () { var cr = st.getBoundingClientRect(), lo = 1e9; [].forEach.call(inn.querySelectorAll('p,.gn,.win,.fns span'), function (e) { if (e.offsetParent === null || getComputedStyle(e).visibility === 'hidden') return; var r = e.getBoundingClientRect(); if (!r.width) return;
      lo = Math.min(lo, r.top - cr.top - 31.5, cr.bottom - r.bottom - 31.5, r.left - cr.left - 31.5, cr.right - r.right - 31.5) }); info.frameClearPx = Math.round(lo) })(); info.minBodyPx = Math.round(32 * S.font * 10) / 10;
    info.portrait = ph; info.mainRow = mi; info.parents = (gP ? 'groom' : '') + (gP && bP ? '+' : '') + (bP ? 'bride' : '') || 'none'; if (noPanel) info.schedule = 'left out';
    return info }

  return { coverA: coverA, coverB: coverB, card: card, hasPortrait: hasPortrait, probe: probe, fonts: fonts,
    strings: function () { var l = ['hi', 'en'], s = ''; l.forEach(function (x) { s += tx(CONFIG.couple.groom, x) + tx(CONFIG.couple.bride, x) + ui('shubh', x) + ui('hero.invite', x) + ui('fn.label', x) + ui('fin.await', x) + tx(CONFIG.families, x) + DT.date[x] + DT.time[x] + tx((CONFIG.venue || {}).name, x) + tx(CONFIG.city, x) + tx((CONFIG.parents || {}).groom, x) + tx((CONFIG.parents || {}).bride, x) }); (CONFIG.functions || []).forEach(function (f) { s += tx(f.name, 'hi') + tx(f.name, 'en') + tx(f.time, 'hi') + tx(f.time, 'en') }); return s + INV_CARD_HI + HON.groom + HON.bride + WORDS.dayHi.join('') + WORDS.dayShortHi.join('') + WORDS.monthHi.join('') + 'Shubh Vivah 0123456789,·&' },
    ready: function () { var imgs = [].slice.call(D.querySelectorAll('#sk img')); return Promise.all(imgs.map(function (i) { return i.decode ? i.decode().catch(function () {}) : null })).then(function () { return D.fonts.ready }) } };
})();`;

/* ---------- run ---------- */
const { chromium } = PW;
let browser;
try { browser = await chromium.launch({ headless: true }); }
catch (e) { console.error('sending kit not made: Playwright found but its Chromium did not start (' + String(e.message || e).split('\n')[0].slice(0, 160) + '). Check PLAYWRIGHT_BROWSERS_PATH or ~/.cache/ms-playwright; do not install a browser'); process.exit(3); }
const ctx = await browser.newContext({ viewport: { width: 1200, height: 1350 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
await fontRoutes(ctx, BLOCK_FONTS, NO_LOCAL_FONTS);
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));
await page.goto(pathToFileURL(path.resolve(FILE)).href, { waitUntil: 'load' });
const ok = await page.evaluate(() => typeof CONFIG !== 'undefined' && typeof PAINT !== 'undefined' && typeof DT !== 'undefined' && typeof UI !== 'undefined' && typeof WORDS !== 'undefined');
if (!ok) { console.error('sending kit: this does not look like a built invite (no CONFIG / PAINT / DT / UI / WORDS); build it with scripts/build.py first'); await browser.close(); process.exit(2); }
/* dev only: WEDDING_KIT_DEV='{"toran":{"card":"toran-lush","coverA":"toran-door"},"corner":"rule"}' renders the alternatives for a side-by-side */
if (process.env.WEDDING_KIT_DEV) { const dv = JSON.parse(process.env.WEDDING_KIT_DEV); await page.evaluate(d => { window.__KIT_DEV = d; }, dv); console.log('dev overrides: ' + JSON.stringify(dv)); }
await page.addScriptTag({ content: KIT });

/* fonts: the two families come FROM THE PAGE, never by name in this script: the names font = the first family of the
   page's --font-names token, at the weight the page's own .gn names use (Rozha One 400); the text font = the first
   family of --font-text. Load both for every character we draw, then refuse to make pictures with a fallback font. */
const fontsOk = await page.evaluate(async () => {
  const s = __KIT.strings(), F = __KIT.fonts();
  const want = (f, w) => w + ' 80px "' + f + '"';
  const probs = [];
  if (!F.names) probs.push('the page has no --font-names token');
  if (!F.text) probs.push('the page has no --font-text token');
  if (!probs.length) {
    try { await Promise.race([Promise.all([document.fonts.load(want(F.names, F.namesWeight), s), document.fonts.load(want(F.text, 400), s)]), new Promise(r => setTimeout(r, 15000))]); } catch (e) {}
    await document.fonts.ready;
  }
  /* fonts.check() can say true for a family that never loaded (no matching face = "nothing to load"), so also ask for a
     FontFace of that family that really is loaded */
  const loaded = fam => [...document.fonts].some(f => f.family.replace(/["']/g, '') === fam && f.status === 'loaded');
  const names = !!F.names && loaded(F.names) && document.fonts.check(want(F.names, F.namesWeight), 'रोहन Rohan');
  const text = !!F.text && loaded(F.text) && document.fonts.check(want(F.text, 400), 'शुभ विवाह Shubh');
  return { names: F.names, namesWeight: F.namesWeight, text: F.text, namesLoaded: names, textLoaded: text, probs };
});
if (!fontsOk.namesLoaded || !fontsOk.textLoaded) {
  const miss = [fontsOk.namesLoaded ? '' : 'names font "' + (fontsOk.names || '?') + '" ' + fontsOk.namesWeight + ' (from --font-names)', fontsOk.textLoaded ? '' : 'text font "' + (fontsOk.text || '?') + '" (from --font-text)'].filter(Boolean);
  console.error('sending kit not made: the page\'s web fonts did not load: ' + miss.join(' and ') + (fontsOk.probs.length ? ' (' + fontsOk.probs.join('; ') + ')' : '') + '; connect to the internet (Google Fonts) and run it again');
  await browser.close(); process.exit(4);
}
console.log('fonts: names = ' + fontsOk.names + ' ' + fontsOk.namesWeight + ' (page token --font-names), text = ' + fontsOk.text + ' (--font-text): both loaded');

fs.mkdirSync(OUT, { recursive: true });
const name = f => { const p = path.resolve(OUT, PREFIX + f); if (path.dirname(p) !== OUT) { console.error('sending kit: refusing to write outside --out: ' + p); process.exit(2); } return p; };
async function shoot(fn, argsIn, w, h, file, limitKB) {
  const info = await page.evaluate(([f, a]) => __KIT[f](a), [fn, argsIn]);
  await page.evaluate(() => __KIT.ready());
  const info2 = await page.evaluate(([f, a]) => __KIT[f](a), [fn, argsIn]);   // lay out again once every picture + glyph is in
  await page.evaluate(() => __KIT.ready());
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  let q = 92, buf;
  for (;;) { buf = await page.screenshot({ type: 'jpeg', quality: q, clip: { x: 0, y: 0, width: w, height: h } }); if (buf.length <= limitKB * 1024 || q <= 70) break; q -= 4; if (q < 70) q = 70; }
  fs.writeFileSync(file, buf);
  const over = buf.length > limitKB * 1024;
  console.log((over ? 'WARN ' : '') + path.basename(file) + ' · ' + w + 'x' + h + ' · ' + Math.round(buf.length / 1024) + ' KB · JPEG quality ' + q + (over ? ' (over ' + limitKB + ' KB even at 70)' : '') + ' · ' + JSON.stringify(info2 || info));
  /* the WARN line in words that references/08 §1 promises (printed so the report matches it) */
  const ci = info2 || info;
  if (fn === 'card' && ci && (ci.overflowPx > 0 || ci.frameClearPx < 0))
    console.log('WARN ' + path.basename(file) + ': ' + [ci.overflowPx > 0 ? 'the content runs ' + ci.overflowPx + ' px past the card\'s safe margin (nothing is cut there)' : '',
      ci.frameClearPx < 0 ? 'text or the window runs ' + (-ci.frameClearPx) + ' px over the gold frame' : ''].filter(Boolean).join('; ') + ': look at the card closely before you send it');
  return buf;
}
async function thumbs(buf, base) {
  const p = await ctx.newPage();
  const src = 'data:image/jpeg;base64,' + buf.toString('base64');
  await p.setViewportSize({ width: 320, height: 168 });
  await p.setContent('<body style="margin:0"><img id="i" src="' + src + '" style="display:block;width:320px;height:168px"></body>');
  await p.evaluate(() => document.getElementById('i').decode());
  await p.screenshot({ path: base + '-320.png' });
  const k = 320 / 630;
  await p.setViewportSize({ width: 320, height: 320 });
  await p.setContent('<body style="margin:0;overflow:hidden"><img id="i" src="' + src + '" style="position:absolute;left:' + (-285 * k) + 'px;top:0;width:' + (1200 * k) + 'px;height:320px"></body>');
  await p.evaluate(() => document.getElementById('i').decode());
  await p.screenshot({ path: base + '-square.png' });
  await p.close();
  console.log('  test views: ' + path.basename(base) + '-320.png, ' + path.basename(base) + '-square.png');
}

const coverLang = LANG === 'hi' || LANG === 'en' ? LANG : await page.evaluate(() => CONFIG.lang === 'en' ? 'en' : 'hi');
const fnOf = { a: 'coverA', b: 'coverB' };
const phState = await page.evaluate(() => __KIT.probe());
if (phState === 'bad') console.log('WARN the portrait in CONFIG.photos does not decode as a picture; the kit uses the painted window instead (rebuild with a working photo)');
const hasPh = await page.evaluate(() => __KIT.hasPortrait());
/* cover B (the card on the thali) is ALWAYS the default, with or without a portrait;
   cover A only with --cover a */
const CV = COVER === 'auto' ? 'b' : COVER;
console.log('cover = ' + CV + (COVER === 'auto' ? ' (default: the card on the thali' + (hasPh ? '; --cover a for the haveli wall with the couple' : '') + ')' : ' (asked for)'));
const main = await shoot(fnOf[CV], coverLang, 1200, 630, name('cover.jpg'), 300);
if (REVIEW) for (const k of ['a', 'b']) { const b = k === CV ? main : await shoot(fnOf[k], coverLang, 1200, 630, name('cover-' + k + '.jpg'), 300); if (k === CV) fs.writeFileSync(name('cover-' + k + '.jpg'), b); await thumbs(b, name('cover-' + k)); }
for (const l of LANG === 'both' ? ['hi', 'en'] : [LANG]) await shoot('card', l, 1080, 1350, name('card-' + l + '.jpg'), 450);
if (errs.length) console.log('note: the page itself reported ' + errs.length + ' script error(s) while open headless: ' + errs.slice(0, 2).join(' | ').slice(0, 200));
await browser.close();
console.log('written to ' + OUT);
