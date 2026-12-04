# 02 · Wording deck (voice + ready lines, Hindi and English)

Read this when you write or change ANY text that goes into `CONFIG`: names lines, greetings, function lines, captions, blessings, the WhatsApp wish.
Function-by-function lines (names, dress, tags, two `fun` lines each) are in `03-functions-rituals.md`. Rules that must never break are in `06-owner-rules.md`.

## 1. The voice
- **आप-form, always, toward the guest:** पधारिए, आइए, दीजिए, देखिए. Never तुम / तू (no आओ, देखो). The one exception: a blessing NOTE is a quote from an elder to the couple, so "ख़ुश रहो" is natural there.
- **Register = a real printed North-Indian wedding card:** सादर आमंत्रित, सपरिवार, शुभ अवसर, पधारिए, स्वागतोत्सुक, के सुपुत्र / की सुपुत्री, एवं. Warm, never filmy; no slang, no emoji, no forced rhyme, no "!!!".
- **One register per line:** शुभ विवाह (formal) and शादी (everyday) both exist; do not put them in the same sentence. Headings stay formal; `fun` lines may be lighter.
- **Everyday English words stay English** where Hindi speakers really say them: DJ, WhatsApp, Google Maps, फ़ोटो, डांस फ़्लोर, इंडो-वेस्टर्न. Do not force शुद्ध हिंदी (no "दूरभाष", no "छायाचित्र").
- **Nuqta kept:** तारीख़, बाग़, ख़ास, ख़ुश, ज़रूर, फ़ोटो, क़दम, ग़ज़ब. Chandrabindu kept: उँगली, हाँ, अंगूठियाँ.
- **Digits 0–9 only**, in both languages: "11 दिसंबर 2026", "शाम 7:00 बजे". Never १२३.
- **English = warm, simple Indian-English wedding register:** "Smt." / "Shri", "With joy, they invite you…", "Please be on time". Headings in Title Case (as the template's own strings). Translate the meaning, never word for word.
- **No religious line by default** (see §5). No mention of gifts or money ("no gifts please" only if the family insists, and then in plain words).
- **Time words must match the clock** (the template uses these bands for the main date): सुबह 4:00–11:59 · दोपहर 12:00–3:59 · शाम 4:00–7:59 · रात 8:00–3:59. Pattern: hi "शाम 7:30 बजे", en "7:30 PM".

## 2. What you may write (CONFIG) vs what is fixed (i18n table)
**CONFIG = the family's content** (you write it, in `{ "hi": …, "en": … }` pairs; build.py stops if either language is missing): `couple`, `parents.groom` / `parents.bride` (optional, §3.9), `families`, `from`, `city`, `venue.name`, `landmarks` (0–3; each one given gets a tag on the map; none = the painted town and the venue tag only; a 4th stops build.py), `functions[]` (1 or more: name, time, dress, tags, fun), `greetings` (`#code` → line, optional), `defaultGreeting`, `whatsapp.text`, `blessings[]` (optional: none = no notes and no notes heading, only the wishes button), `gallery[]` (0–2: 2 = two windows, 1 = one centred window, 0 = no moments section; a 3rd stops build.py; cap + alt each).
**Option `dialLine`** (the line under the date wheel): `"pandit"` = "पंडित जी ने मुहूर्त निकाल दिया!" / "Pandit ji has found the muhurat!" is the default and stays for a Hindu family; it is a wheel line, not the religious top line that §1 and §5 keep off. Offer `"neutral"` = "शुभ घड़ी तय हो गई!" / "The auspicious hour is set!" when the family is not Hindu, or whenever they ask.

**Fixed strings** (the `UI` table right after CONFIG, plus words built in code). The fixed Hindi lines are set: **do not rewrite them per family.** By area:
- Envelope + top bar: seal hint "मुहर दबाकर न्योता खोलिए", हिंदी | English, A+, music button labels. The envelope date is built in digits as day · month · year ("11 · 12 · 2026").
- Arrival: "सादर निमंत्रण", "॥ शुभ विवाह ॥", the invite sentence "अपने विवाह के शुभ अवसर पर आपको सपरिवार सादर आमंत्रित करते हैं।"; "रोहन & मीरा" is built from `couple`. (The Hindi still card of the sending kit says the traditional line "शुभ विवाह के मंगल अवसर पर आप सपरिवार सादर आमंत्रित हैं।" instead, owner's decision; `08-sending-kit.md` §1.)
- Date: "शुभ तिथि", "विवाह की शुभ तारीख़", the wheel / dhol / scratch instructions and their one-tap fallbacks (the wheel's say "मुहूर्त"), the countdown title and दिन / घंटे / मिनट / सेकंड.
- Built in code: weekday (Hindi gets a comma: "शुक्रवार,"), month names, सुबह / दोपहर / शाम / रात, the time line, the function date tiles, the functions heading "4 दिन, 5 जश्न", the mehendi photo's alt "मीरा के मेहंदी लगे हाथ" (from the bride's name), the map's spoken label, the colon after each blessing name.
- Functions: "शादी के कार्यक्रम", "पहनावा:". Moments: "हमारी झलकियाँ", "कुछ प्यारे पल", window hints. Mehendi game: label, hint, found / shown lines. Venue: "समारोह स्थल", caption, "नक्शे में रास्ता देखिए", map note.
- Finale: "आशीर्वाद", "प्यार भरे संदेश", "WhatsApp पर आशीर्वाद भेजिए", the no-blessings line "आपके दो शब्द, नई जोड़ी के लिए बहुत ख़ास होंगे।" / "A few words from you will mean a lot to the couple." (`fin.empty`, shown under the title only when `blessings` is empty or left out; v20), and the closing "स्वागतोत्सुक" + [`families`] + "आपकी राह देखेंगे".
If a family needs a fixed line changed, that is a template change, not a per-family edit.

### 2.1 What the wording sheet shows the family (before the build)
Every line that will print, in both languages: the names, parents' lines, `from`, `families`, `city`, venue name and landmarks, the greetings, the WhatsApp wish, the blessing notes, AND each function's name, time, dress, **tags and fun line**, the **photo captions** (and the alt texts if they name people), and the option lines that show (the wheel line). Mark every line you wrote yourself, without their words, as "my suggestion" (dress ideas, tags, fun lines, captions, a short venue form). Also list the fixed lines they will see (॥ शुभ विवाह ॥, मुहूर्त), so a family that is not Hindu can say so.

## 3. Lines by CONFIG key
Lengths = characters as Python `len()` counts them (matras count). **Caps are measured lengths, not hard limits.** build.py warns above them; it never stops. Never shorten a real name, a parent's name or a family's own spelling to fit a cap: over a cap = run `qa_check.py --layout full` and look at the screenshots. Shorten only words that are yours (a fun line, a tag, a caption).

### 3.1 Parents' lines · `parents.groom` / `parents.bride` (up to hi 53, en 44; up to 2 lines)
| use when | hi | en |
|---|---|---|
| both parents (default) | श्रीमती सुनीता एवं श्री राजेश शर्मा के सुपुत्र | Son of Smt. Sunita & Shri Rajesh Sharma |
| single parent | श्रीमती सुनीता शर्मा के सुपुत्र | Son of Smt. Sunita Sharma |
| a late parent | श्रीमती सुनीता एवं स्व. श्री राजेश शर्मा के सुपुत्र | Son of Smt. Sunita & Late Shri Rajesh Sharma |
| bride's side | श्रीमती कविता एवं श्री अनिल वर्मा की सुपुत्री | Daughter of Smt. Kavita & Shri Anil Verma |
| the couple host | leave `parents` out (§3.9) | — |
- के सुपुत्र (son) · की सुपुत्री (daughter): the postposition follows the child. "स्व." is shorter than "स्वर्गीय"; ask the family which they prefer and use their choice.
- The code glues श्री / श्रीमती / स्व. / स्वर्गीय / डॉ. / Shri / Smt. / Late / Dr. to the name after it, and honorifics in a row stay together ("स्व. श्री राजेश शर्मा", "Late Dr. Anil Verma"), so a line never breaks between an honorific and the name.
- Grandparents' blessing: there is no separate key. Use `from` (3.3), never add it to a parents' line (it doubles the length).

### 3.2 `families` · the closing line between स्वागतोत्सुक and आपकी राह देखेंगे (up to hi 25, en 30)
| use when | hi | en |
|---|---|---|
| two families (default) | शर्मा एवं वर्मा परिवार | The Sharma & Verma families |
| one host family | समस्त शर्मा परिवार | The whole Sharma family |
| the couple host | रोहन, मीरा एवं परिवार | Rohan, Meera & family |
It must read as the subject of "आपकी राह देखेंगे". Nothing is ever added after this block.

### 3.3 `from` · the family line at the foot of the first screen (up to hi 34, en 45; max 2 lines)
| use when | hi | en |
|---|---|---|
| two families (default) | शर्मा एवं वर्मा परिवार की ओर से | With love from the Sharma & Verma families |
| one family | सप्रेम, समस्त शर्मा परिवार की ओर से | With love, from the whole Sharma family |
| the couple host | रोहन और मीरा की ओर से | With love, from Rohan & Meera |
| grandparents' blessing | दादा-दादी के आशीर्वाद से | With the blessings of Dadaji & Dadiji |
| a late grandparent, named | स्व. श्री रामप्रसाद शर्मा के आशीर्वाद से | With the blessings of Late Shri Ramprasad Sharma |

### 3.4 Personal greetings · `greetings` + `defaultGreeting` (shown ONLY on the envelope flap; up to hi 23, en 34 on one line)
Keys: lowercase Latin letters, no spaces (the code lowercases `#Gupta` → `gupta`). Never use a host family's own surname as a demo key. Leaving `greetings` out is fine: every guest then sees `defaultGreeting`.
**Fit:** a long greeting first shrinks, then wraps to 2 centred lines inside the flap (up to ~50 characters, "आदरणीय श्री एवं श्रीमती राजेंद्र प्रसाद अग्रवाल जी", at 360 px). Over hi 23 / en 34, open that `#code` link at 320 px (or run `--layout full`) and check the envelope.
| guest | hi | en |
|---|---|---|
| elder | आदरणीय शर्मा जी | Respected Sharma ji |
| close elder | पूज्य दादाजी | Dear Dadaji |
| a family | प्रिय मेहता परिवार | Dear Mehta family |
| friend | प्रिय दोस्त अंकित | Dear Ankit |
| colleague | प्रिय नेहा जी | Dear Neha ji |
| sir / ma'am | आदरणीय गुप्ता सर · आदरणीय शालिनी मैम | Dear Gupta Sir · Dear Shalini Ma'am |
| default (no code) | आपके लिए एक ख़ास न्योता | A special invitation, just for you |
| default, plainer | प्रिय अतिथि | Dear guest |
Elders get जी / आदरणीय; never a bare first name for an elder.

### 3.5 Function lines · `name`, `time`, `dress`, `tags`, `fun` (per card)
Measured lengths: `fun` hi 45 / en 51 · `dress` hi 17 / en 16 · each tag hi 14 / en 12, **at most 2 tags** per card (more = a warning) · `time` like "सुबह 10:00 बजे" / "10:00 AM". Ready sets: `03-functions-rituals.md`.
- `dress` is ONE short phrase after the fixed "पहनावा:" (masculine agreement: "कुछ भी पीला", "हरा या फूलों वाला").
- `tags` are what happens there (ढोल, चाट, DJ), never a second dress code.
- `fun`: one sentence or two short ones; light, warm, आप-form; ends with an invitation, not a joke at anyone's cost.

### 3.6 Gallery · `gallery[0..1]` (0–2 windows; caption up to hi 14, en 15; alt ≈ one plain sentence)
| caption hi | caption en | alt (plain description, for screen readers) |
|---|---|---|
| महल की सैर | A palace stroll | रोहन और मीरा महल के गलियारे में / Rohan and Meera walking in a palace corridor |
| हल्दी की मस्ती | Haldi fun | हल्दी की रस्म में रोहन और मीरा / Rohan and Meera at the haldi |
| हमारी सगाई | Our engagement | सगाई में अंगूठी पहनाते रोहन और मीरा / Rohan and Meera exchanging rings |
| पहली मुलाक़ात | Where it began | … describe what the photo shows, no jokes |
| साथ-साथ | Side by side | … |
The alt names the people in THIS family's photo; never keep the demo couple's alt.

### 3.7 Blessing notes · `blessings[]` (who up to hi 14 / en 15, text hi 20 / en 31; do NOT type a colon, the code adds it)
| who hi / en | text hi | text en |
|---|---|---|
| बुआ जी / Bua ji | ख़ूब ख़ुश रहो दोनों! | Stay happy, both of you! |
| नानी / Nani | जोड़ी सलामत रहे। | May you both always be blessed. |
| दादाजी / Dadaji | सदा सुखी रहो, सदा साथ रहो। | Be happy, and always together. |
| मामा जी / Mama ji | दोनों को ढेर सारा आशीर्वाद! | Lots of blessings to you both! |
| कॉलेज के दोस्त / College friends | संगीत में मिलते हैं! | See you at the sangeet! |
Use the real people the family names; 3 notes is the usual count. No notes from the family = leave `blessings` out; never invent elders.

### 3.8 WhatsApp wish · `whatsapp.text` (the message the GUEST sends; short, Roman letters in the hi version; up to hi 81, en 105)
| hi (Roman Hinglish) | en |
|---|---|
| Namaste! Rohan aur Meera ki shaadi ka invite mil gaya. Dher saari shubhkamnayein! | Namaste! I received the invite for Rohan and Meera's wedding. Heartiest congratulations and lots of love! |
| Badhai ho! Rohan aur Meera ko dher saara pyaar aur aashirwad. | Congratulations! Lots of love and blessings to Rohan and Meera. |
| Invite bahut sundar hai! Shaadi mein zaroor milenge. Shubhkamnayein! | What a lovely invite! See you at the wedding. Best wishes! |
`whatsapp.number` = digits with the country code (e.g. "919812345678" or "+91 98123 45678"); the code strips everything else. A bare 10-digit number gets India's 91 added by build.py, with a warning. If the family (or the person who receives the wishes) may be abroad, ask them once which country code is right; never guess one.

### 3.9 When the couple hosts (no parents' lines)
- Leave `parents` out (or leave one side's line empty). The hero then shows no parents' line and no gap; build.py warns once per side ("fine when the couple hosts"). One side only is also fine.
- `families` and `from`: use the "couple host" rows in 3.2 and 3.3.
- The share text (`share-text.txt`) is written from the families' side: the English full block says "Please join us and bless the couple." When the couple send it themselves, change that line to "Please join us and bless us." (the Hindi "पधारकर आशीर्वाद दीजिए।" reads well from the couple too). See `08-sending-kit.md` §6.

### 3.10 English-first families (`lang: "en"`)
- `"lang": "en"` opens the page in English; the हिंदी | English toggle and A+ stay. The page title and the WhatsApp preview title are then English ("Rohan & Meera · Wedding Invitation"), and the cover follows it.
- Every key still needs BOTH languages: write the Hindi too, and ask the family to confirm the Devanagari spelling of every name.
- Fixed lines still show, in English: "Shubh Vivah", the muhurat wheel lines (offer `dialLine: "neutral"` if they are not Hindu).
- The envelope date is digits only, day · month · year ("9 · 1 · 2027"); a guest abroad may read it as month · day. The date card below spells the month out. Mention this to the maker.

## 4. Two everyday checks
- Read every Hindi line aloud as an elder would: is the verb in आप-form, does every adjective agree (पीला पहनावा, बड़ी फ़ोटो), is every nuqta there?
- Read the English aloud: would an Indian family print it on a card? If it sounds translated, rewrite the meaning.

## 5. Optional religious lines (OFF unless the family asks)
**What the template supports today: nothing.** There is no CONFIG key and no slot for an invocation line. The only top line is the fixed "॥ शुभ विवाह ॥" (danda marks as on printed cards; en "Shubh Vivah"), which is not an invocation. Do not hand-edit that fixed string per family and do not invent a key; adding an invocation line is a template change that needs a deliberate design decision (where it sits, which font, both languages). The wheel's `dialLine` is a separate option (§2).
Lines to offer once such a slot exists (text only, no symbols or pictures):
| tradition | hi | en (transliterate, do not translate) |
|---|---|---|
| Hindu, most common | ॥ श्री गणेशाय नमः ॥ | Shri Ganeshaya Namah |
| Hindu, short | ॥ श्री गणेश ॥ | Shri Ganesh |
| Hindu, Goddess | ॥ जय माता दी ॥ | Jai Mata Di |
| neutral | ईश्वर की कृपा से | By God's grace |
Never pick a religious line for a family; use the exact line they give, spelled as they spell it.

## 6. Common mistakes
- तुम-form toward the guest ("आओ", "देखो") → आप-form ("आइए", "देखिए").
- Devanagari digits (११ दिसंबर) → 11 दिसंबर.
- A request to make body text gold → gold is only for ornaments and the couple's names; body text stays maroon / ink.
- A names line far over its length cap (four honorifics, both grandparents) → split: parents in `parents`, grandparents in `from`. A long real name stays as it is: run `--layout full`.
- `venue.name` longer than ~30 characters → it is also the map tag (a ~40-character name is cut off there at 320 px; build.py warns only above 40). Ask the family for a short form ("Raj Mahal Lawns"); `venue.mapsDestination` can stay long.
- Mixing शुभ विवाह and शादी, or एवं and & in one Hindi line → one register per line (the Hindi lines use एवं; "&" is only in the names pair and English).
- "RSVP", "Kindly confirm", forms → there is no RSVP; wishes go through the WhatsApp button.
- Missing nuqta (ख़ास, ज़रूर, तारीख़) or a typed colon after a blessing name.
- Writing the time band wrong ("शाम 8:00 बजे" for 20:00 → "रात 8:00 बजे").
