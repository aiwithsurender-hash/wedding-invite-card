# 07 · QA checklist: what must be true before anyone sees the invite

Read this at step 6, after EVERY build (the first one and every edit), before you show the page to the maker.
The scripts catch rule breaks and layout collisions; only eyes catch wrong facts and bad crops. Do both, every time.

## 1. Run the checks

```
python3 scripts/build.py family.config.json --out out      # stops with exit 2 and a list of config problems
python3 scripts/qa_check.py out/index.html                 # default: static checks + the quick layout audit
python3 scripts/qa_check.py out/index.html --layout full   # all 16 runs: hi + en, normal + A+, 4 phone sizes
```
`--layout full` before the first hand-over of every invite, after any template change, a new photo, a text over its length cap or a `lang` change; the quick audit after every other edit. **Inside claude.ai use the short audit of §5a instead** (`--vps`, `--langs`, `--sizes`, `--sandbox`).
Useful flags: `--json report.json` (machine-readable), `--hosted` (the page goes online with its own link: preview tags must exist), `--strict-date` (a past wedding date = FAIL), `--layout off` (static checks only, seconds), `--layout-out DIR` (keep the layout report; without it a temp folder is used and removed again when there are no findings).
`--allow-demo-photos` exists ONLY for test builds that reuse the example photos on purpose. **Never use it for a real family's invite**: it hides the demo couple's photos from the "demo content" row.

How to read the table: one row per check, `PASS` / `WARN` / `FAIL` / `SKIP` and a one-line detail; the last line is the summary.
- Any `FAIL` = do not show the page. Fix the CONFIG (never the built file), rebuild, check again.
- If a FAIL cannot be fixed in the CONFIG without changing the family's own facts (names, date, venue), it is a template fault. Do not change their text or options to hide it without their yes. Hold the page, tell the maker in one plain line what touches what, send the screenshot, and report the config to the skill's maintainers (issue tracker). A page with an open FAIL is never sent to guests.
- `WARN` = allowed, but read it and tell the maker if it affects them (an empty WhatsApp number, the file size).
- `SKIP` = that check did NOT run. Never report it as passed. The summary names every skipped check.
- The layout row lists findings per run and where the report and screenshots of findings are (`audit.json`).

## 2. What each automatic check proves, and what it does not

| Check | Proves | Does NOT prove |
|---|---|---|
| digits | no Devanagari digit (०-९) anywhere in the file | that the numbers are the right numbers |
| outside links | the only outside addresses are Google Maps directions, wa.me, Google Fonts and XML namespaces; no form, text input, download, .ics, mailto, tel | that the Maps text finds the right place, or that the WhatsApp number is right |
| preview tags (`--hosted`) | og:title, og:description, og:image (https) early in the file | that WhatsApp shows the preview (it caches; test with a fresh link) |
| fonts | at most 2 Google Fonts families; nothing else loads from outside | that the fonts loaded on the guest's phone (offline = system fallback) |
| size | file size vs the limit, share that is pictures | load time on a slow phone network |
| nodes | the static HTML is not bloated | the live DOM (the layout row reports the DOM at rest) |
| reduced motion | the CSS rule and the JS read exist | that every animation obeys them |
| config | the embedded CONFIG passes the same rules as `build.py` (WARN for lines longer than the measured lengths); the detail ends with the two links exactly as a guest's phone opens them: `wa.me/<number>` and the Maps directions URL; read both | wording quality, spellings, tone; that the number or the place is the family's |
| demo content | names differ from the example's, yet a photo is byte-identical to `examples/photos/` or greetings / blessings / landmarks / venue / `whatsapp.text` (also families, from, parents) are still the example's = FAIL, naming each one; the example's own names = WARN "this is the demo invite" | that the family's own photos and lines are the right ones |
| date / countdown | `iso` = the five numbers; the countdown target in IST and days away (a past date = WARN; the page then leaves the countdown out and keeps the date card) | that the date is the family's real date |
| date strings | no locale date functions (dates are built by the template) | — |
| build hygiene | no slot marker left; paintings and photos embedded; title holds both names; lang + viewport | that the photos are the right ones |
| forbidden words | no RSVP, no add-to-calendar wording | other unwanted wording |
| script syntax | every inline script parses (`node --check`; SKIP without Node) | that the scripts run without errors (the layout audit reports page errors) |
| layout | in the states a guest reaches: no text on text, text on opaque pictures, clipped text, sideways overflow, extra wraps, small taps or tiny text (quick = hi + en, normal, 360×800 + 402×758; full = also A+, 393×873, 320×700). States of a section the invite leaves out (no gallery, game off, fewer cards, one window) are skipped and listed as "skipped" in `audit.json` | colour, taste, crops, motion, sound, iPhone Safari (it runs Chromium) |
| web fonts | (only when the layout audit ran) in every audit run both page fonts really loaded: the names font (first family of `--font-names`, at the gold names' weight) and the text font (`--font-text`); FAIL = the layout row was measured in fallback fonts (offline or blocked): connect and run again | that the fonts load on the guest's phone |

## 3. Eye checks no script can do

Open the built page at phone size (or take phone-size screenshots) and go through these, in Hindi AND English:
1. Both languages, every section: switch with the हिंदी | English pill; no line left in the other language.
2. Normal text and A+ (the bigger-text button): nothing cut, nothing overlapping, nothing pushed off screen.
3. The names line on the arrival screen: both names, right matras and spelling in both scripts, on one line or a clean stacked fallback.
4. The date facts against the maker's own message, word by word: weekday, day, month, year, time with its period word (सुबह / दोपहर / शाम / रात, AM / PM), city; the envelope "d · m · y"; the countdown counts to that moment.
5. Each function card: day tile, weekday, time, dress line, tags, fun line, in the maker's order; the "N दिन, M जश्न" heading. With ONE function: one centred card, no dots.
5b. Missing data looks intended: one gallery photo = one centred window; only one photo in all = it is the portrait and there is no moments section (`01-intake.md` §6); no gallery photos = no moments section; no blessings = label + title + one warm line + WhatsApp button (v20); fewer landmarks = no empty tag; no parents = no gap under the names.
6. The personal `#code` link: open `index.html#<code>` for at least one greeting; the envelope shows that guest's line; without a code it shows the default greeting.
6b. The map: each landmark tag matches what is drawn at its spot (`landmarks[0]` the railway station, `[1]` the bazaar stall, `[2]` the lake; `01-intake.md` §1). A tag that contradicts its drawing = fix the order or the label with the maker, then rebuild.
7. The Maps button: its link (printed in the config row) ends in the destination text, and that text finds the venue in Google Maps. `venue.mapsDestination` is the place name and city as text; build.py refuses a Maps share link or any web address there.
8. The WhatsApp button: `wa.me/<number>` with the family's number (country code first, no +; the config row prints it). build.py adds India's 91 to a 10-digit number and warns: if the family's number is not Indian, write it with its own country code. The message is in Roman letters in both languages.
9. Photos: portrait in the jharokha with faces in the upper part and not cut; both windows open on the right photos; the lightbox shows the whole photo; the mehendi game finds the name on the empty medallion.
10. Sound: nothing plays before the first tap (on an iPhone the ring / silent switch mutes web sound: a guest with the switch on silent hears nothing; the page must still read perfectly); the tune starts with the seal tap and fades out at the date section (with `music: "none"`: no tune, small sounds only); the music button turns all sound off and on again; the page reads perfectly with sound off.
11. The first screen at 360×800 and at 402×758 (an iPhone in-app browser): envelope, seal and family line fully visible, no scroll needed to tap the seal.
12. Nothing appears after the closing स्वागतोत्सुक block.

## 4. Tell the maker to check on their own phone before sending to guests

- Open the link (or file) on their own phone, in WhatsApp's in-app browser too, in Hindi and English.
- Read every name, date, time and place once, slowly; tap the Maps and WhatsApp buttons once each.
- Open one personal `#code` link they will send.
- Turn the sound on, then off with the music button.
- Only after their "yes, it is right" call it final (fixed rule: never final before the maker has opened it on a phone).

## 5a. In claude.ai: the short audit

claude.ai's chat sandbox cuts any one foreground command that runs too long (about 100 s) and blocks Google Fonts. A long foreground run is stopped there, so never improvise font downloads. So there:
1. Decide with `python3 scripts/where_am_i.py` (`claude-ai` = `/mnt/user-data` exists or Google Fonts unreachable; `unsure` = take this short path and say so; `computer` = the normal full path).
2. Static checks first: `qa_check.py out/index.html --layout off` (seconds).
3. **Say first, in one plain Hindi line, that the checks and the cover often take 15 to 20 minutes in this chat.** Then the layout audit, one size per run, each in the BACKGROUND with its own log (runs may go in parallel) (in claude.ai one size can take 4 to 8+ minutes against ~2 minutes on a typical computer, and a foreground command was cut at about 100 seconds; that limit is claude.ai's own, our scripts set no timeout): `nohup python3 scripts/qa_check.py out/index.html --layout quick --vps SIZE > /tmp/qa-SIZE.log 2>&1 &`, then `tail -5 /tmp/qa-SIZE.log` about every 60 seconds until that size's final line is printed (up to 10 minutes per size). **Before the summary, quote each size's final log line (the `layout PASS ...` / `layout FAIL ...` line) for EVERY size, A+ included; a size whose log has no final line yet is still running, so keep polling and never report it as passed.** SIZE = `360x800`, `402x758`, `393x873`, `320x700`, and `--vps 320x700 --sizes big` (A+). If a size passes 10 minutes, repeat it with `--langs hi`, then `--langs en`. Keep `nice` and the background log; never one long foreground chain.
4. **Fonts:** `assets/fonts/` holds the two OFL font files. `layout_audit.mjs` and `sending_kit.mjs` try Google Fonts first and, when it cannot load, answer the page's request from those files, so the "web fonts" row PASSes with the real fonts (say in the final message that the real invite fonts were used) and the kit pictures are the same bytes as with Google Fonts. The guest page still loads Google Fonts and embeds nothing. Test flags: `--block-fonts` (pretend Google is blocked), `--no-local-fonts` (with it: the old FAIL / exit 4). `qa_check.py --sandbox` (web fonts FAIL -> WARN) is only a last resort if the font files are missing; then say plainly that the check ran in substitute fonts.
5. NEVER install Playwright / Chromium / fonts, never download font packages, never build a QA copy with other fonts. The scripts find a preinstalled Playwright themselves (`npm root -g`, `/home/claude/.npm-global/lib/node_modules`, `/opt/npm-tools/node_modules`, `/opt/node-tools/node_modules`, `/usr/lib/node_modules`, `/usr/local/lib/node_modules`, `NODE_PATH`). If audit and kit both still say not found: run `npm root -g` and `ls` those folders once, set `WEDDING_INVITE_PLAYWRIGHT` to the folder that holds `playwright/`, retry; if still none, the layout row is SKIP (§5) and you tell the maker in one plain line that the cover and photo cards could not be made in this chat (the card page itself is complete). If Playwright is found but Chromium will not start, the message names `PLAYWRIGHT_BROWSERS_PATH` / `~/.cache/ms-playwright`: check that, never install a browser.
6. Tell the maker honestly: sizes checked, the full 16-run audit NOT done, so they look at their phone in Hindi, English and A+. A layout FAIL is still a FAIL.

## 5. When Node or Playwright are missing

Many sandboxes (for example the claude.ai ZIP upload) have Python but no Node or browser. Then:
- The table shows `script syntax` and/or `layout` as SKIP. Say so plainly to the maker: "The automatic layout check could not run here; I checked the rules and the facts, please look at every section on your phone in both languages and with A+."
- Never write "layout checked", "no overlaps" or "audited" when the layout row is SKIP.
- Do the eye checks in §3 with extra care, and ask the maker for screenshots of anything that looks off.
- To run it elsewhere: Node 18+ and the Playwright package with its Chromium; point `WEDDING_INVITE_PLAYWRIGHT` at a `node_modules` folder that holds it (`scripts/layout_audit.mjs` header lists the search order, including the global npm folders). Never install it from inside a chat.
