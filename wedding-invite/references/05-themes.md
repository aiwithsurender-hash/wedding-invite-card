# 05 · Themes and the option menu

Read this at step 3, when you choose the look, and before you offer the maker any choice.
Offer only what is listed here. Anything marked [untested] needs a full QA round before a maker sees it.

## 1. Themes: one exists

Only ONE theme is built: **"हवेली की शाम" (haveli at dusk)**: a painted Rajasthani haveli wall under one sky that turns afternoon → dusk → night as the guest scrolls, ivory plaster, maroon text, gold ornaments, gouache paintings. Do not promise a second theme; it does not exist yet.

### Its THEME block (`:root` in `assets/invite.html`), by group

- Wall and paper: `--plaster`, `--plaster-deep`, `--plaster-shade`, `--recess`, `--card`, `--ivory`, `--blush`
- Text: `--maroon`, `--ink`, `--muted`, `--on-dark`
- Gold and metal: `--gg`, `--gold-text`, `--dgold`, `--brass-d`, `--brass`, `--brass-l`, `--gold-line`
- Accents: `--mari`, `--leaf`, `--lilac`, `--peach`
- Special surfaces: `--velvet-1`, `--velvet-3` (date card), `--wa`, `--wa-d` (WhatsApp button)
- Skies: `--sky-day`, `--sky-dusk`, `--sky-night`
- Fonts: `--font-text` (Tiro Devanagari Hindi), `--font-names` (Rozha One 400, one weight only)
- Textures: `--grain`, `--frieze`, `--pilasters`
- Motion and size: `--EN`, `--LA` (eases), `--ew` (envelope width), `--cw`

### What a second theme would have to supply

1. A second `:root` block with the SAME token names (the header comment plans "a second theme = a second block").
2. A font pair: one Devanagari family + its Latin partner, both open-licence Google Fonts, checked with long names in Hindi and English, normal and A+, at 320-402 px wide (Devanagari fonts differ in width and weight and break layouts).
3. Its own paintings, or re-coloured ones: every painting today has its colours baked in (gouache WebP), so they do not follow the tokens.
4. Its own three skies and the code-drawn skyline colours.
5. A full QA round and a fresh-eyes review before any maker sees it.

### Parts that are NOT theme-ready yet

- About 700 colour literals live outside `:root`: ~296 in the CSS, ~277 in the inline SVG (seal, dial, map, envelope details), ~127 in the JavaScript (sky lights, skyline, pilasters, map tags, henna, petals, fireworks, card colour mixing). A theme that changes only the tokens would leave most of the page in the old colours.
- The names font is read only through `--font-names` (envelope name, gold names `.gn`, henna name and its canvas measure). The TEXT font is still named directly in a few places instead of `--font-text`: the two dial label groups (SVG `font-family` attributes) and the scratch card's canvas text.
- The paintings (opening flat-lay, envelope, seal, jharokha, windows, shutters, courtyard, toran, dividers, map objects, baraat figures) are fixed pictures.
- `--EN`, `--LA`, `--ivory`, `--blush`, `--mari`, `--leaf`, `--frieze` are declared but no CSS rule reads them.

## 2. The option menu (CONFIG `options`)

| Option | Values (default first) | What the guest sees | build.py flag | Status |
|---|---|---|---|---|
| `dateVariant` | `dial` · `dhol` · `scratch` | dial = a brass muhurat wheel the guest spins (day, month, time rings), then a bell and the velvet date card · dhol = tap a painted dhol 3 times (धिन · धिन · धा!), the day, month, year drop into slots · scratch = scratch a gold foil off the velvet date card, with a tap fallback. All three reveal by themselves after ~6 s untouched on screen, and all have a one-tap button. | `--date dial\|dhol\|scratch` | supported |
| `cardStyle` | `paper` · `filled` | paper = ivory cards with a light wash of each function's colour · filled = cards filled with the colour (dark colours get light text). If the key is missing, build.py writes `paper` (the bare template alone would show `filled`). | `--cards paper\|filled` | supported |
| `shutters` | `sage` · `honey` | the colour of the painted wooden shutters on the two photo windows | `--shutters sage\|honey` | supported (sage ships) |
| `music` | `shagun` · `bhoopali` · `yaman` · `m0` · `none` | shagun / bhoopali / yaman = a code-made santoor piece that starts with the seal tap, loops softly and fades out when the date section comes into view · m0 = the older short tune, one pass (~10 s); the music engine is left out of the file · none = no tune at all (engine left out as for m0); every small sound (seal, wheel, cards, windows, map) still plays, and the music button becomes a plain sound on / off switch (bars = sound on, struck through = off; labels "आवाज़ बंद / चालू कीजिए") | `--music <id>` | supported; `shagun` is the default |
| `dialLine` | `pandit` · `neutral` | the line after the wheel stops: "पंडित जी ने मुहूर्त निकाल दिया!" or "शुभ घड़ी तय हो गई!" | none (edit the config) | supported |
| `game` | `true` · `false` | true = the mehendi game section (find the groom's name hidden in a henna medallion) · false = the section and its divider are left out | none (edit the config) | true = default; false = removes a whole section [untested look] |
| `kitHonorifics` | `false` · `true` | nothing on the web invite. Sending kit only: true = "चि." before the groom's name and "सौ.कां." before the bride's on the Hindi still card `card-hi.jpg` (`08-sending-kit.md` §1). A family setting: use it only when the family asks. Missing = off; build.py does not fill it in. | none (edit the config) | supported |
| `moments` | `windows` | painted windows with shutters (2, or 1 centred with one gallery photo); tap to open, tap again for the full photo | none | only value. build.py stops on any other value. With 0 gallery photos the section and its divider are left out by themselves. |
| `map` | `baraat` | an illustrated map: a dotted route past up to 3 landmark tags (each beside a fixed drawing, in order: railway station, bazaar, lake; `01-intake.md` §1), a painted baraat walks it with dhol beats, then the Maps button | none | only value. build.py stops on any other value (it would drop the venue section, including the Maps button). |

Not an option but read at start: top-level `lang` (`hi` default, or `en`) sets the first language; the guest can switch with the हिंदी | English pill at any time, and their choice is remembered in their browser.

## 3. Defaults to use unless the maker asks

`dateVariant: "dial"`, `cardStyle: "paper"`, `shutters: "sage"`, `music: "shagun"`, `dialLine: "pandit"`, `game: true` only when a fitting mehendi picture is set up (otherwise `false`, see `01-intake.md` §7), `moments: "windows"`, `map: "baraat"`. build.py fills every one of these when the key is missing, except `game` (missing = on, which needs a `game` block; build.py stops without it).

Offer a choice only where the maker cares (most often: dial vs dhol vs scratch, music on or off). For "no music": `music: "none"` (or `--music none`) = no tune at all; the small sounds stay (they are part of the feel; the guest can still mute everything with the button). `m0` = one short ~10 s tune at the seal tap, no loop. No sound ever plays before the first tap.
