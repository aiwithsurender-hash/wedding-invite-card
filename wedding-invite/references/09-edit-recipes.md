# 09 · Edit recipes: a one-line request → what to change

Read this for any change after the first build. Every recipe = edit the maker's config (or a build flag) → rebuild with `scripts/build.py` → run `scripts/qa_check.py` → re-check what the last column says.
Keep everything the maker liked; change only what was asked. Key names: `01-intake.md`; option values: `05-themes.md`.

## 1. Recipes

| The maker says | Change | Re-check afterwards |
|---|---|---|
| "naam badal do" / "change the name" | `couple.groom` or `couple.bride` (hi + en; write the other script yourself and confirm it) | arrival line fits on one line or falls back to stacked cleanly; envelope name; mehendi game name; page title; `whatsapp.text` and gallery `alt` texts that repeat the name |
| "spelling galat hai" | the same key, both scripts | every place that name appears (see above) |
| "mummy-papa ka naam theek karo" | `parents.groom` / `parents.bride` | honorific stays glued to the name; line breaks in hi + en, normal + A+ |
| "parivar ka naam badlo" | `families` (closing) and `from` (opening screen) | opening family line ≤ 2 lines; closing line |
| "tareekh badal gayi" / "date changed" | `date.iso` (keep `+05:30`) AND `date.day/month/year/hour/minute`; function `date`s if they move too | weekday and month words, envelope "d · m · y", dial target, countdown (must count to the new moment), function cards' day tiles, "N दिन, M जश्न" heading |
| "time badal do" | `date.iso` + `date.hour/minute` | the period word (सुबह / दोपहर / शाम / रात); the dial's time mark; the wedding card's free-text `time` |
| "venue badal gaya" | `venue.name`, `venue.mapsDestination`, maybe `city`, `landmarks` | Maps button opens the right place; venue heading; map tags |
| "landmark badlo" | `landmarks[0..2]` (up to 3, 1-3 words each; fewer = only those tags), in the map's spot order: station, bazaar, lake (`01-intake.md` §1) | tags fit their spots on the map at 320 px; each tag matches the drawing beside it |
| "reception hata do" | remove that item from `functions` | card count, dots, "N दिन, M जश्न" heading; carousel still centres |
| "ek function aur jodo: tilak" | add one `functions` item: `id`, `icon`, `date`, `colour` (#RRGGBB), `name`, `time`, `dress`, `tags`, `fun` (ideas: `03-functions-rituals.md`) | there is no tilak painting yet: pick an existing icon (`03-functions-rituals.md` §1; a missing icon = an empty picture area and a warning, an unknown name stops build.py); card text fits in hi + en; card sound (unknown icons play the ting) |
| "baad mein koi bhi function jod sakein" / a page that must take a new function with any icon later, without the skill folder | build with `--all-paintings` (every painting in `assets/paintings/manifest.json` is embedded, ~+170 KB) | the build prints "all paintings: N of N"; file size still fine for WhatsApp |
| "function ka time / dress badlo" | that item's `time` / `dress` / `tags` / `fun` | card text fit, normal + A+ |
| "photo badlo" | the file path in `photos` (`portrait`, or the key a `gallery` item points to), or `--photo key=file.jpg` | all photos together ~300 KB at most (01-intake.md section 6), 3:4 portrait; faces in the upper third for `portrait`; window crop; lightbox |
| "ek hi photo hai" | keep `portrait`; `gallery` with 1 item (one centred window) or `[]` (no photo section). A `photos` key no section uses is not embedded (build.py prints a "not embedded" note), so it may stay or go | one window centred with its caption, singular hint ("Tap the window to open it"); or the page goes from the cards straight to the next section |
| "mummy-papa ka naam nahi chahiye" / the couple hosts | remove `parents` (or one side) | no blank line or gap under the names on the arrival screen |
| "aashirwad wale message nahi hain" | `blessings: []` (or remove it) | no notes; the label, the title and one warm line sit over the WhatsApp button (v20) |
| "mehendi wala khel hata do" | `options.game: false` | the page goes from moments straight to venue with one divider |
| "English mein kholo" | top-level `lang: "en"` | full English pass; a guest who chose a language before keeps their own choice |
| "music band rakho" | `options.music: "none"` (or `--music none`): no tune at all; the small sounds (seal, wheel, cards) stay. For "sirf chhoti dhun": `"m0"` (one ~10 s pass) | file ~26 KB smaller; no tune after the seal tap; the button switches all sound off and on (struck through = off) |
| "doosri dhun lagao" | `options.music: "bhoopali"` / `"yaman"` / `"shagun"` | piece starts on the seal tap and fades out at the date section |
| "date wala chakra hata ke dhol lagao" | `options.dateVariant: "dhol"` (or `--date dhol`) | dhol reveals in 3 taps and by itself after ~6 s; date card text |
| "scratch card wala do" | `options.dateVariant: "scratch"` (or `--date scratch`) | scratch works by finger and by the tap fallback |
| "pandit ji wali line hatao" | `options.dialLine: "neutral"` | the line after the wheel stops ("शुभ घड़ी तय हो गई!") |
| "cards rangeen chahiye" | `options.cardStyle: "filled"` (or `--cards filled`) | dark colours get light text; contrast |
| "khidki ka rang badlo" | `options.shutters: "honey"` or `"sage"` | the windows, closed and open |
| "Gupta ji ke liye alag link" | add `greetings.gupta = {hi: "प्रिय गुप्ता जी", en: "Dear Gupta ji"}`; their link = `…/index.html#gupta` | key is lower-case English; open the `#gupta` link and see the envelope greeting |
| "sabke liye ek hi greeting" | `defaultGreeting` | envelope with no `#code` |
| "WhatsApp number jodo" | `whatsapp.number` = country code + number (e.g. `919812345678` or `+91 98123 45678`; a 10-digit number gets India's 91 added, with a warning) | the config row of `qa_check.py` prints `wa.me/<number>`: read it |
| "message badlo" | `whatsapp.text` (Roman letters, hi + en) | button link text in both languages |
| "aashirwad wale message badlo" | `blessings[]` items `{who, text}` | notes fit; no orphan word |
| "Maps sahi jagah nahi khulta" | `venue.mapsDestination` (the place name and city as text that finds it in Google Maps; never a share link, build.py refuses one) | the config row prints the directions URL; tap the button: the destination is right |
| sends a Google Maps link (`maps.app.goo.gl/…`) | never paste a URL: ask for the place name exactly as Google Maps shows it, or the full address, and put that text in `venue.mapsDestination` (build.py refuses a URL) | the directions URL in the config row ends in that text; it finds the venue in Google Maps |

After ANY change: the date facts, the 2 outside links, digits 0-9 and both languages still pass `scripts/qa_check.py`. When to run `--layout full`: `07-qa-checklist.md` §1.
After an edit to names, date, time, venue or functions, the old cover, still cards and share text are wrong: remake them (`08-sending-kit.md` §6a) and tell the maker to stop using the old ones.

## 2. Never do

- Never hand-edit a built `index.html`. Change the config (or the template) and rebuild.
- Never edit the template's fixed strings (the `UI` table, headings, closing words) for one family's request unless the skill's fixed design rules are being changed on purpose. Per-family text lives in the config.
- Never add a third outside link (only Google Maps directions and WhatsApp), an RSVP form, an add-to-calendar or download button, or any external image or script.
- Never write Devanagari digits (०-९) or build a date string with a locale call.
- Never set `options.map` or `options.moments` to another value: it would remove the whole section (build.py stops on it).
- Never put gold on body text, letter-space Devanagari, or add constant petals.

## 3. If the request is not a CONFIG change

Examples: a new colour scheme, a new section, a new date reveal, a different opening, a new painting (e.g. a tilak vignette), moving the names.
1. Say plainly that this is a design change to `assets/invite.html`, not a setting.
2. Name what it would touch (the THEME block, a slot, a painting and its `manifest.json` entry, the `UI` strings, `SND`), using `04-design-system.md`.
3. Say it needs the full QA: the layout audit in hi + en, normal + A+, at 320, 360, 393 and 402 px wide; a frame-by-frame look at the motion; sound checks; and a fresh-eyes review.
4. Do it only after a clear yes, in the template (one writer at a time, backup first), never inside one family's built file.
