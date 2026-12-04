# 04 · Design system: the rules for anyone who edits `assets/invite.html`

Read this only when a request needs a TEMPLATE change (not a CONFIG change). It describes what the code does today.
Where the code breaks an older rule, it says so under "Known gaps"; do not make those gaps bigger.

## 1. Colour tokens (THEME block, `:root` at the top of the CSS)

| Token | Value | Job |
|---|---|---|
| `--plaster` / `--plaster-deep` / `--plaster-shade` / `--recess` | #F6EEDF / #EFE3CD / #E7D8BD / #EDE1CB | the haveli wall, pilasters, recessed boxes |
| `--card` | #FFFDF8 | card stock behind text |
| `--ivory`, `--blush` | #FBF6EE, #F6E4DE | page ivory, soft blush (declared, not used by any rule) |
| `--maroon` | #5E1220 | headings, labels, buttons, important text |
| `--ink` | #2A1C18 | body text |
| `--muted` | #6b4a40 | sub-lines |
| `--on-dark` | #FFF8EC | text on maroon buttons and dark cards |
| `--dgold` | #8A5A12 | dark-gold small details |
| `--brass-d` / `--brass` / `--brass-l`, `--gold-line` | #7A5512 / #B8862B / #E9C46A, #C9A253 | metal and frame lines |
| `--gg` | gold gradient #9C6A16 → #D4A440 → #F3DCA0 → #A8761E | ornaments, gold edges, label rules |
| `--gold-text` | #F3DCA0 → #D4A440 → #E8C877 | gold lettering (names, date card) |
| `--velvet-1` / `--velvet-3` | #7e1e31 / #430b16 | the maroon velvet date card |
| `--wa` / `--wa-d` | #2f8a55 / #226b41 | the green WhatsApp button only |
| `--mari`, `--leaf`, `--lilac`, `--peach` | #E8833A, #4E7A4A, #C9B6D9, #F4C7A1 | accent family (mostly repeated as literals in SVG) |
| `--sky-day` / `--sky-dusk` / `--sky-night` | three gradients | the one fixed sky that turns afternoon → dusk → night with scroll |
| `--grain`, `--frieze`, `--pilasters` | data-URI textures | static paper grain, frieze, pilaster bands |

Rules: gold (`--gg`, `--gold-text`) is for ornaments, frames and the couple's names only. Body text is ink or maroon on ivory / card, contrast ≥ 4.5:1. The one allowed exception is gold text on the maroon velvet date card (a deliberate exception). No blurred shadow behind text; the only text shadows are a 1 px light line (`.lp`) and a 1.5 px card-colour outline on one dial label.

## 2. Fonts

- Exactly two Google families, loaded by one `<link>` with `display=swap` (`family=Rozha+One&family=Tiro+Devanagari+Hindi:ital@0;1`): **Tiro Devanagari Hindi** (all text, Hindi and English; `--font-text`) and **Rozha One 400** (the couple's names only: the envelope name, the gold names `.gn` on the arrival screen and the henna name; `--font-names`).
- Every names rule reads the token `var(--font-names)` (and the henna name's canvas measure reads the token too), so a later theme changes the names font in ONE place. Rozha One has ONE weight: never give the names `font-weight:700` (that would be a fake bold); the names rules carry `font-weight:400;font-synthesis:none`.
- Never letter-space Devanagari. The code letter-spaces only the envelope date (digits) and the English section labels (uppercase, .08em).
- Every number in digits 0-9; date strings are built by hand (`WORDS`, `DT`), never with `toLocaleString`.

## 3. Type sizes

- Root 16 px; **A+** (the pill button) sets the root to 18.5 px, so every `rem` size grows by ~16 %.
- Body 1.1875rem (19 px), line-height 1.6, weight 500. `h2` 1.6rem maroon bold. Section label 1rem maroon bold between two gold rules.
- Arrival screen: ॥ शुभ विवाह ॥ 1.55rem; names (Rozha One) 4.05rem Hindi, 3.2rem English (under 370 px wide 3.75 / 2.9rem); one-line fit down to a 30 px floor; parents 1.02rem. (Rozha One's letters are smaller per px than a wider names font's, so the Hindi size is larger than 3.6 / 3.3rem; the English size is set by the column width in the one-line form.)
- Envelope names: `calc(var(--ew) * .084)` Hindi, `.070` English.
- Gold names stroke: `-webkit-text-stroke:.25px #5f3c08` on `.gn` and `.2px #7a5212` on the small "&" (so Rozha One's thin hairlines keep a crisp edge without a dark rim).
- No text size is fixed in px any more: the invite sentence on the arrival screen is 1.1875rem (19 px, grows with A+); the opening hint (18 px) and the opening family line (16 px) are set by `OPEN.layout()` as 18 × and 16 × the root size ÷ 16, so they are 18 / 16 px at the normal size and ~16 % bigger with A+ (they are readability floors, never shrunk).
- Floors from the layout audit: English labels never under 14 px, countdown captions ≥ 13 px, map tags ≥ 12.4 px, the dial's revealed day ~17.4 px (15.6 px at 320 wide).
- The dial's lens: the day, month and time lines are placed from their measured ink (`INK`, canvas text metrics), because Tiro's figures are old-style (3 4 5 7 9 hang below the line, 6 8 rise) and Hindi months rise and fall. Lines keep ≥ 7.9 units of ink gap (≥ 4.1 px at 320 wide); the default places stay whenever they already clear; else the lines move apart and the gold rules sit midway; only a rare date that still does not fit gets a slightly smaller day number (then month), never under 23.4 units (12.2 px at 320). Swept: every day 1-31 × 12 months × 17 hours × 4 minute values (:00 :05 :30 :45), hi + en = 50,592 lenses per size: at 360-402 px all keep ≥ 4.47 px between lines; at 320 px 272 of them (the worst are जुलाई with a tall or hanging day number and a दोपहर / सुबह time) reach the last resort: lines at 4.0 px and the day up to 0.7 px into the bell's clapper box. [known gap]
- The venue heading: a long name first shrinks (floor 1.25rem) and only then wraps, at most 2 lines up to ~40 characters; the venue's map tag shrinks to fit the map (floor 12 px on screen).
- The arrival screen's names: the names' ink (Rozha One's deep stacked conjuncts such as द्ध, the u-matra, Latin descenders) keeps ≥ 4.4 px above the parents' line in the one-line and the stacked form; the parents' line moves down only when needed. Measured with Rozha One (3 name pairs × 320-402 px × hi / en × normal / A+, one-line and stacked): ≥ 8.4 px of ink air in every case.
- The envelope's names line: a descender in the names (y, g, j, the stacked द्ध, the u-matra) keeps ≥ ~4.6 px of ink gap to the date line as the eye sees the tilted envelope: the date moves down at most 1.5 px (the painted gold rule sits below it), then the names shrink (floor 84 %), then both lines move up together; names without one keep today's size and place.
- Buttons ≥ 58 px tall; link buttons ≥ 48 px; tap targets ≥ 48 px.

## 4. Spacing and section rhythm

- Order: opening (stage) → arrival (hero) → date → functions → moments → mehendi game → venue → finale.
- Only the opening is full height (`#stage`, fixed, 100svh). Every other section is as tall as its content (`.sec` padding 8 px top and bottom); no empty bands.
- Column: `.wrap` max 440 px, 16 px side padding (hero 12 px). No horizontal scroll at 320-402 px wide.
- Sections meet at a **join**: a calm join holds one painted divider (`div-marigold`, `div-paisley`, `div-jaali`, `div-jasmine-bell`, rotating), min 44 px; the join before the finale is a carved ledge from which the lush toran hangs. A full toran appears only at the arrival and before the finale: the arrival has its own **door toran** (`toran-door`: one straight marigold rope with a mango-leaf row and three stepped strands at each end, box `--torD` = min(100vw,560px) × .431), the finale join keeps the lush toran (`toran-lush`, `--torH`).
- Arrival frame: the jharokha is `1.00 × min(80vw, 300px, 53svh × .586)` wide (a `vh` line before it for old phones) and starts `min(100vw,560px) × .1166 + 4px` below the hero's top, i.e. a constant ~10 px under the door toran's lowest centre leaf at every width; measured ink to ink, worst of the ±0.5° sway: ≥ 9.3 px at 320-402 px, normal and A+. Toran and frame never touch. "सादर निमंत्रण" sits 4 px under the frame; the names line `margin-top: calc(6px - .18em)`. (×1.00 and the width-linked top keep the names high in all 32 measured arrival cases.)
- Nothing comes after the closing lines (स्वागतोत्सुक · families · आपकी राह देखेंगे) except a 28 px end pad.

## 5. Motion

- Eases: enter `cubic-bezier(.2,.8,.2,1)`, landing `cubic-bezier(.34,1.56,.64,1)` (JS constants `EN` / `LA`; the CSS tokens `--EN` / `--LA` exist but nothing reads them).
- Opening (~4.5 s; a second tap skips to the end): seal press 120 ms → seal cracks in two halves (250 ms) → flap lifts in 3D (900 ms) → card rises (900 ms, a 5 px dip first) → card flies onto the arrival jharokha (1400 ms) while the card stock grows into the page → names, toran and pill fade in → one petal burst → scroll cue.
- Hero actions follow anticipation → action → overshoot → settle, then petals. Petals: one burst per event (≤ 16), never more than 45 alive, removed after.
- Animate transform and opacity only. One rAF scroll loop (`LOOP`) and one IntersectionObserver (`VIS`); sections pause their CSS loops when off screen (`.live`).
- Date reveal safety: if the guest has not touched the wheel / dhol / scratch card for ~6 s while it is ≥ 80 % on screen, it reveals by itself. The first photo window opens by itself after 6 s on screen.
- Page scroll is never locked; only the dial and the scratch canvas use `touch-action:none` on themselves.

## 6. Ban list (from the prototype spec; the code keeps these)

No backdrop-filter · no animated blur, drop-shadow or box-shadow · no device tilt / gyro · no constant petals · no GSAP or other libraries · no `toLocaleString` · no RSVP form, calendar or download button · no third outside link (only Google Maps directions and WhatsApp) · no emoji, religious symbols or logos · sound never before a tap.

Known gaps (code differs from the spec; do not add more): the henna name uses a live SVG filter (`feTurbulence` + `feDisplacementMap` + blur) on one small element · `mix-blend-mode` on three small layers (velvet grain, henna rosette, henna name) · `will-change` on the toran strip, the dial rings and every function card's text · several 3D motions can run together (flap, two shutter leaves, the carousel's per-card tilt) · durations are not limited to 240 / 480 / 900 ms · painted images carry static `drop-shadow` filters · the static grain textures are `feTurbulence` data URIs (allowed: not live).

## 7. Sound

- One module `AUD`: tune/piece → music bus → duck → master (mute) → speakers; small sounds → foley bus → limiter → master. Audio starts only on a tap (`AUD.unlock`). One mute state for everything.
- `SND` table (all code-made, by name, so a recording can replace one later): `winOpen` (a photo window opens) · `fnTing` (haldi card, and any card whose icon has no sound) · `fnBangles` (mehendi card) · `fnShehnai` (wedding / mandap card; today a two-note santoor pluck) · `fnClink` (reception / chandelier card) · `fnDholak` (sangeet / dholak card: repeats every 3 s while centred) · `mapDhol` (beats while the baraat walks, alternating low and high). Card sounds play only after the guest has swiped the row once and only while the section is on screen.
- The date variants keep their own small sound sets on the same foley bus: dial = ticks, clack, ghanti bell; dhol = dhin, dha. The opening uses `AUD.noise` for the seal crack, flap, card rise and flight. `AUD.duck` (−6 dB, ~1.2 s) lowers the music under the seal crack, the ghanti and the final "dha".
- Music slot `options.music`: `m0` = the old v2 tune, one pass of ~10 s (engine block left out, ~26 KB smaller) · `bhoopali` / `yaman` / `shagun` = code-made santoor pieces (rendered at idle before the first tap) that loop; first pass at full level, then ~3 dB lower. A looping piece starts with the seal tap and fades out over ~2.5 s when the date heading comes into view, or after 2 full passes; it does not come back by itself. The page is NOT muted then. A tap on the music button restarts it at 0.6 level and it loops until turned off; a tap while it plays stops and mutes everything.

## 8. Reduced motion (`prefers-reduced-motion: reduce`)

All CSS animations and transitions off. The opening jumps to the arrived page; no petals, no fireworks, no auto-reveal timers; the dial and the dhol jump to the revealed date on the first touch (scratch: [unverified]); both windows are open; the map shows the arrived baraat; diyas are lit at once; the countdown changes without flips.

## 9. Paintings system

- `assets/paintings/*.webp` (transparent, by name) + `manifest.json`: `file`, `width`, `height`, `bytes`, `baseline` (pixel row where the object stands; used for ground shadows and placing objects on a line), `source`, `crop`, `scale`, `quality`, optional `note`. Licence notes: `LICENSE-NOTES.md`.
- In the page: `var PAINT = {name: {w, h, b, src}}` between `/*@PAINT*/ … /*@END PAINT*/`. Unbuilt, `src` is empty and the image loads from `paintings/<name>.webp`.
- A section declares what it needs by `data-paint="name"` in markup or a `/*@paints: a b c*/` comment in its code block; `{shutters}` in a name is replaced by `options.shutters`. Function icons come from the config.
- build.py embeds ONLY the paintings named by the blocks it keeps, plus the function icons; an unknown name prints a warning.
- In the folder but used by no build today: `bell`, `mare`, `rings`, `shutter-l`, `shutter-r`, `toran`.

## 10. Performance budget

- Measured on the default build: ~1,768 KB (1,810,509 bytes), ~1,330 DOM nodes at rest, 60 fps at CPU ×4 (CPU-only throttling in a desktop browser; GPU cost is not measured).
- The size target is ≤ ~1.5 MB; the current build is above it. `qa_check.py` fails a page over 2000 KB.
- Pictures below the opening decode one at a time at idle; the venue section uses `content-visibility:auto`.
