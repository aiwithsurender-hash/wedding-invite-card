# 06 · Fixed design rules (the non-negotiables)

Read this before you build, before you edit a finished invite, and again before you hand it over. Every line is a pass / fail test.
Marks: **[in code]** = the template already enforces or does it (line numbers in `assets/invite.html`; keep it that way when you edit) · **[process]** = nothing in code stops a mistake; you must check it yourself.
A rule here wins over any request in a chat; if a maker asks to break one, say which rule and why, and offer the nearest allowed option.

## 1. Text and language
- Every number is in digits 0–9, never Devanagari digits (१२३), in both languages. Reason: Devanagari digits are harder to read for many guests. [in code for dates and times, built from `WORDS` / `DT` ~l.1735–1757] [process for every CONFIG text]
- Date and time strings are built by hand, never with `toLocaleString` or `Intl` date formatting. Reason: phones format them differently and can return Devanagari digits. [in code: no locale call; `Intl.Segmenter` at ~l.3122 only splits the mehendi name into letters]
- Hindi first by default; English first when the family asks (`lang: "en"`: English title, `<html lang="en">`, the guest can still switch). The हिंदी | English toggle and the A+ (bigger text) button are always on the page. Reason: the guests are mostly Hindi-reading families, including elders. [in code: `CONFIG.lang` "hi", top pill ~l.1331–1333; a guest's saved language choice wins on a second visit of the SAME invite (key `invite-lang:<hash>`, `LANG_KEY` ~l.1820), ~l.3412]
- All Hindi addresses the guest in the आप-form, in the register of a printed North-Indian card. Reason: तुम-form reads as rude on a wedding card. [process]
- Gold is only for ornaments, frames and the couple's names; all body text and headings are maroon or ink on ivory, contrast ≥ 4.5:1. Reason: gold text on ivory has too little contrast. [in code: `data-gold` only on the names] [process for any new text]
- Exactly 2 font families: Tiro Devanagari Hindi (all text) and Rozha One 400 (the couple's names only: envelope, arrival screen, henna name). Rozha One has one weight: never bold it (no `font-weight:700`, no fake bold). Devanagari is never letter-spaced. [in code ~l.27 (the `<link>`), `--font-names` ~l.42; `qa_check.py` FAILS a third family] [process for edits]
- No religious line by default (no invocation, no religious symbol); only if the family asks, and the template has no slot for it yet. Reason: the default is neutral; families differ. [in code: no such key] (`02-wording-deck.md` §5)
- The fixed Hindi strings in the `UI` table are fixed; change one only deliberately and for every family. [process]
- The haldi line reads "पीला पहनकर आइए, हल्दी के रंग में रंग जाइए!". Reason: this wording reads naturally in Hindi. [in code: example CONFIG]
- English headings are in Title Case; English is natural Indian-English, never a word-for-word translation. [in code for the fixed strings] [process for CONFIG]
- The closing block is "स्वागतोत्सुक · [families] · आपकी राह देखेंगे" and NOTHING comes after it. Reason: it is the card's signature; anything after it weakens the ending. [in code ~l.1312–1317: only an empty end pad follows] The sending kit's still cards close on स्वागतोत्सुक · [families] only (Hindi) / "Eagerly awaiting you" · [families] (English). [in code: `scripts/sending_kit.mjs`]
- The personal `#code` greeting appears only on the envelope, never repeated inside. Reason: one personal touch, at the moment of opening. [in code ~l.2354, l.2385]

## 2. Links and interaction
- Exactly 2 outside links a guest can tap: Google Maps directions (`/maps/dir/?api=1&destination=…`) and WhatsApp (`wa.me`); `qa_check.py` prints both as a guest's phone opens them (build.py adds India's 91 to a 10-digit number and refuses a Maps link as the destination). Google Fonts are a stylesheet request, not a link. Reason: fewer exits, nothing that looks like a website. [in code ~l.3181, l.3275]
- No RSVP form; wishes go through the WhatsApp button with a short Roman-letter message. Reason: WhatsApp is what families use. [in code: no form]
- No add-to-calendar button and no download button. [in code: none]
- The scroll arrow auto-scrolls on tap and carries no "नीचे देखें" text (only an aria label). [in code ~l.942 and the floating cue]
- Every hero interaction has a one-tap fallback an elder can use: "मुहूर्त निकालिए", "टैप नहीं हो रहा? सीधे तारीख़ देखिए", "Scratch नहीं हो रहा? यहाँ टैप कीजिए", "नहीं मिला? दिखाइए". [in code: `dl.auto`, `dh.auto`, `sc.tap`, `mh.show`]
- The date wheel (`dateVariant: "dial"`) is the default; dhol and scratch are options. Any of the three reveals the date by itself if untouched ~6 s after it is ≥ 80 % on screen; a touch cancels that timer. Reason: the date stays a surprise but no guest is left without it. [in code ~l.2020, l.2666, l.2873, l.2913]
- The photo windows open on the guest's tap; the first opens by itself after ~6 s untouched. [in code ~l.3080]
- The page scroll is never locked; tap targets are ≥ 48 px. [process: layout audit]

## 3. Motion and layout
- Petals only as one burst on an event (arrival, date reveal, mehendi name found, map arrival), never a constant fall. Reason: a constant fall is distracting; one burst per event keeps it special. [in code: `PET.burst` calls ~l.2363, 2713, 2855, 2911, 3162, 3234]
- No big empty gaps; only the opening screen is full height. Reason: big gaps make the page feel unfinished. [process: check at 360×800, 393×873, 402×758, 320×700]
- Both names sit on ONE line on the arrival screen ("रोहन & मीरा"); the line shrinks to fit down to 30 px, and only then falls back to stacked names. [in code ~l.3331–3348]
- The countdown counts to the India time of the event (`date.iso` with `+05:30`), ticks every second and shows the day number plain (no leading zero). From the wedding moment on, the countdown and its title leave the page and the date card stays (no "0 · 00 · 00 · 00"). [in code: `DT` ~l.1765, `CD` ~l.2015] [process: `date.iso` must match `day` / `month` / `year` / `hour`, because the words come from those fields and the countdown from `iso`]
- Motion uses transform and opacity only; reduced motion shows end states without the journey. [in code: `RM` checks] [process for new code]
- No horizontal scroll at any checked size. [process: layout audit]

## 4. Sound
- All music and sounds are made in code with Web Audio; no audio files. Reason: nothing to licence, nothing to load. [in code: `AUD`, `SND`, the music engine]
- Nothing sounds before the guest's first tap; the music starts with the seal tap, ~0.3 s into the opening. [in code ~l.2300, l.2316]
- "No music" is `options.music: "none"`: no tune at all, the small sounds stay, and the button is a sound on / off switch that never shows "playing". [in code: `NONE` in `AUD`]
- The default piece is "shagun" (`options.music`); it fades out (~2.5 s) when the date heading comes into view, or after two full passes; it does not come back on scroll-up; the button restarts it by hand. Reason: an endless tune would cover the small sounds further down. [in code ~l.1832–1894, l.3361]
- Small sounds sit well under the music, and the page reads perfectly with sound off. [process]
- All small sounds live in the one `SND` table by name, so recordings can replace them later. [in code ~l.1926]

## 5. Photos and people
- Demo photos show fictional adults (18+), urban, AI-made; never a real person and never a celebrity look-alike. [process]
- A real family's photos come only from that family, with their consent. [process] [in code: once the names are the family's, `qa_check.py` FAILS a photo byte-identical to `examples/photos/` and greetings / blessings / landmarks / venue / WhatsApp lines left from the example ("demo content" row)]
- Photos and paintings are embedded in the page as data URIs (the claude.ai frame blocks outside images). [in code + `build.py`]
- The map is our own illustration with a "नक्शा सांकेतिक है" note; never a Google Maps screenshot (Google's attribution rules). [in code: drawn map + `ven.note`]
- No logos, no emoji, no clip-art line icons in circles. [process]

## 6. Process
- Keep what the maker liked; change only what is flagged. For more than two changes, write a keep / change list first and get a yes. Reason: a full redesign can lose what already works. [process]
- Edit a liked version from its own config; never "start fresh" to fix a detail. [process]
- Before anyone sees a new build: `scripts/qa_check.py` passes, and where Node + Playwright exist the layout audit reports 0 findings. If the layout audit could not run, say so; never claim it did. [process]
- If a FAIL cannot be fixed in the CONFIG without changing the family's own facts (names, date, venue), it is a template fault. Do not change their text or options to hide it without their yes. Hold the page, tell the maker in one plain line what touches what, send the screenshot, and report the config to the skill's maintainers (issue tracker). A page with an open FAIL is never sent to guests. [process]
- A change to the template itself (not a config change) also needs a fresh-eyes review from pictures only, in Hindi and English, before it ships. [process]
- Show looks as pictures or a short clip before asking for a choice; text alone is not enough. [process]
- Nothing that costs money or needs an account (a host, a domain, paid tools) happens without the maker's clear yes; sign-ups are always done by the maker. [process]
- Never call a build final before the maker has opened it on a phone. [process]
- Missing data must look intended, never broken: 1 or 0 gallery photos, 0-2 landmarks, no blessings, 1 function, no parents' lines each have a designed state (`01-intake.md` §2). [in code + build.py warnings]
- Line numbers in this file are approximate; they move when the template changes. [note]
