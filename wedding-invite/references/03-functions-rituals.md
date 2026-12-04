# 03 · Functions and rituals (cards for the carousel)

Read this when you fill `CONFIG.functions`: which functions exist, what each one is, its time, dress ideas, tags, two `fun` lines, a card colour and the painting (`icon`) to use.
Voice and length caps come from `02-wording-deck.md` §3.5 (`fun` hi ≤ 45 / en ≤ 51, `dress` ≤ 17 / 16, at most 2 tags of ≤ 14 / 12).

## 1. How the template treats a function card (read from the code)
- **Paintings that exist today** (`assets/paintings/manifest.json`): function paintings `haldi`, `mehendi`, `dholak`, `mandap`, `chandelier`, plus `rings` (painted for an engagement card, never yet shown on one) and `mare` (faint tail). Any other manifest name also works as an `icon`, e.g. `diya-lit`, `bell`, `groom` (groom on a mare), `drummer`, `venue-gate`, `dhol`. There is NO painting yet for tilak, pooja, cocktail, bhaat / mayra, baraat card, jaimala, vidaai or griha pravesh.
- **Missing `icon`:** build.py warns ("the card shows an empty picture area") and the card gets an empty 122 px box at its top-right (no fallback drawing). **Unknown name** (not in the manifest): build.py STOPS with an error. Always set an `icon` that exists; use a stand-in from §3 when the function has no painting.
- `chandelier` is special: it hangs from the top and floats instead of rocking.
- **Sound comes from the `icon`, not the `id`:** `haldi` → fnTing, `mehendi` → fnBangles, `mandap` → fnShehnai (a soft santoor-style pluck), `chandelier` → fnClink (a glass clink), any other icon → fnTing. `dholak` is different: two soft dholak taps every 3 s while that card is centred. The `id` is not used for sound or picture.
- **Number of cards:** at least 1 (none = build.py stops); build.py warns above 7 ("long to swipe"); 5 or fewer is the usual size. Keep it to the functions the family really invites guests to; above ~7, run `--layout full`.
- **Exactly 1 function** (e.g. only the wedding): one centred card, no dots and no swipe hint; the heading reads "1 दिन, 1 जश्न" / "1 Day, 1 Celebration". On the still cards of the sending kit, a single function that is the wedding on the main date leaves the schedule out (the date block already says it).
- **Order = the order in `CONFIG.functions`.** The code does not sort; you sort by date, then time.
- **Heading "4 दिन, 5 जश्न"** is built in code: days = the number of DIFFERENT `date` values, celebrations = the number of cards (English: "4 Days, 5 Celebrations", with singular forms for 1). A function after midnight counts its own date.
- Each card needs `id` (unique), `name`, `time`, `date` as "YYYY-MM-DD" and `colour` as a 6-digit hex "#RRGGBB"; build.py stops on a missing or wrong one. A missing `dress` or `fun` only warns (the card shows that line empty).
- **Colour:** in the default PAPER cards the colour is the 10 px top band, the thin border and the dress-chip tint; in FILLED cards (`cardStyle: "filled"`) it fills the card, and a colour darker than luminance 0.55 switches the card to light text. Used so far: `#F2C94C` `#6FCF97` `#9B51E0` `#C0392B` `#1F3A5F`. Every other hex below is a suggestion [unverified on the phone]; keep neighbouring cards visibly different.

## 2. The functions (use only the ones the family has)
Format: id · name hi / en · what it is · usual time · icon · colour. Then dress, tags, two `fun` lines (hi / en).

### 1. `sagai` · सगाई / Engagement (also रोका / Roka)
Roka = the two families formally agree; sagai = the ring exchange. Many families do both on one day; names vary. Afternoon or evening. Icon `rings` (its own painting, new on a card; sound fnTing). Colour `#C9B6D9` (lilac, light).
- Dress: पेस्टल रंग / Pastels · इंडो-वेस्टर्न / Indo-western · हल्का पारंपरिक / Light ethnic
- Tags: अंगूठी / Rings · रोका / Roka · डिनर / Dinner · फ़ोटो बूथ / Photo booth
- Fun: रिश्ता पक्का होने की ख़ुशी में शामिल होइए! / Join us as the rishta becomes official!
- Fun: दो अंगूठियाँ, दो परिवार और ढेर सारी ख़ुशियाँ! / Two rings, two families and a lot of joy!

### 2. `tilak` · तिलक / Tilak
The bride's family visits the groom's home, applies tilak and gives shagun; common in UP, Bihar, MP and parts of Rajasthan; who attends varies by family. Morning or evening, by family: ask. Icon `diya-lit` [stand-in]. Colour `#D9472B` (kumkum, dark).
- Dress: पारंपरिक कुर्ता / Ethnic kurta · केसरिया या लाल / Saffron or red · सफ़ेद और सुनहरा / White and gold
- Tags: तिलक की रस्म / Tilak ritual · शगुन / Shagun · भोज / Dinner
- Fun: तिलक की शुभ घड़ी में आपके आशीर्वाद की प्रतीक्षा है। / Join us for the tilak and bless the couple. (hi 51: over the 45 cap, run `--layout full`)
- Fun: पहला तिलक, पहला शगुन, आप साथ हों तो बात बने! / First tilak, first shagun. Do be there!

### 3. `pooja` · गणेश पूजा / Ganesh Pooja, or माता की चौकी / Mata ki Chowki
Ganesh pooja opens the wedding rites (morning). Mata ki chowki is an evening of devotional songs to the Goddess, common in Punjabi and Delhi families; the name and form vary. Keep the lines gentle. Icon `diya-lit` [stand-in] (or `bell` [stand-in], small on a card). Colour `#E8833A` (marigold).
- Dress: पारंपरिक / Traditional · पीला या केसरिया / Yellow, saffron · लाल चुनरी / Red chunri
- Tags: पूजा / Pooja · भजन / Bhajans · प्रसाद / Prasad · जगराता / Jagrata
- Fun: शुभ काम से पहले गणपति का आशीर्वाद, पधारिए। / Ganpati's blessings come first. Please join us.
- Fun: माता रानी की चौकी में सपरिवार पधारिए। / Mata Rani's chowki. Please come with your family.

### 4. `haldi` · हल्दी / Haldi
Turmeric paste on the bride or groom at home; playful, messy. Morning. Icon `haldi`. Colour `#F2C94C`.
- Dress: कुछ भी पीला / Something yellow · पीला या सफ़ेद / Yellow or white · पेस्टल पीला / Pastel yellow
- Tags: ढोल / Dhol · फूलों की होली / Flower Holi · गेंदे के फूल / Marigolds
- Fun: पीला पहनकर आइए, हल्दी के रंग में रंग जाइए! / Wear yellow and come ready to be coloured in haldi! (in use)
- Fun: हल्दी लगेगी, रंग चढ़ेगा, बस आप आ जाइए! / Haldi, colour and laughter. All we need is you!

### 5. `mehendi` · मेहंदी / Mehendi
Henna for the bride and the women of the family, with songs. Afternoon or evening. Icon `mehendi`. Colour `#6FCF97`.
- Dress: हरा या फूलों वाला / Green or floral · पेस्टल रंग / Pastels · लहरिया / Leheriya
- Tags: मेहंदी / Mehendi · चाट / Chaat · लोकगीत / Folk songs · ढोलक / Dholak
- Fun: मेहंदी जितनी गहरी, प्यार उतना ही गहरा! / The darker the mehendi, the deeper the love. (in use)
- Fun: हाथों पर मेहंदी, होंठों पर गीत, आप भी आइए! / Henna on the hands, songs in the air. Do come!

### 6. `sangeet` · संगीत / Sangeet
An evening of songs and dances by both families (also "ladies sangeet" or a dholak night). Evening. Icon `dholak` (dholak taps). Colour `#9B51E0`.
- Dress: इंडो-वेस्टर्न / Indo-western · चमकीला और रंगीन / Bright, shimmery · ब्लैक और गोल्ड / Black and gold
- Tags: DJ / DJ · डांस फ़्लोर / Dance floor · परफ़ॉर्मेंस / Performances
- Fun: ढोलक तैयार है, बस आपके ठुमकों का इंतज़ार! / The dholak is ready and waiting for your moves! (Hindi in use; the example's English says "dhol", which does not match ढोलक)
- Fun: गाने, डांस और दोनों परिवारों की जुगलबंदी! / Songs, dance and a friendly family face-off!

### 7. `cocktail` · कॉकटेल पार्टी / Cocktail Party
A modern evening party, usually for friends and cousins. Never assume alcohol: ask; if none is served, use the tag "मॉकटेल / Mocktails". Night. Icon `chandelier` [stand-in] (its clink sound suits it). Colour `#1F7A78` (teal, dark).
- Dress: वेस्टर्न फ़ॉर्मल / Western formal · ऑल ब्लैक / All black · कॉकटेल वियर / Cocktail wear
- Tags: DJ / DJ · मॉकटेल / Mocktails · लाइव बैंड / Live band · डिनर / Dinner
- Fun: संगीत, रोशनी और गपशप, शाम आपके बिना अधूरी! / Music, lights, good company. Join us!
- Fun: एक ख़ास शाम, दोस्तों के साथ, आप ज़रूर आइए! / A special evening with friends. Do join us!

### 8. `bhaat` · भात / Bhaat, or मायरा / Mayra
The mother's brother (mama) and her family bring clothes, jewellery and gifts for the bride or groom; strong in Rajasthan, Haryana and western UP; timing and form vary. Usually daytime, a day before or on the wedding day. Icon `rings` [stand-in, weak: a gift-tray painting is missing]. Colour `#E0607E` (rani pink).
- Dress: पारंपरिक / Traditional · राजस्थानी साफ़ा / Rajasthani safa · चुनरी और लहरिया / Chunri, leheriya
- Tags: मामा जी / Mama ji · मायरा के गीत / Mayra songs · शगुन / Shagun · भोज / Lunch
- Fun: ननिहाल से भात आ रहा है, स्वागत में आप भी आइए! / The bhaat is arriving. Come and welcome them!
- Fun: मामा जी का मायरा, पूरे परिवार की शान! / Mama ji's mayra, the pride of the family!

### 9. `chak-bhaat` · चाक-भात / Chak-Bhaat, or `mandap-pooja` · मंडप पूजन / Mandap Pooja
Pre-wedding home rites: in chak-bhaat the women worship the potter's wheel and invite blessings; in mandap pooja the canopy is set up and worshipped (some Rajasthani families call it मांढा / Mandha: use the family's own name and spelling). Varies a lot by region and family. Daytime. Icon `diya-lit` [stand-in] for chak-bhaat, `mandap` [stand-in] for mandap pooja (it then plays the wedding card's pluck). Colour `#A0522D` (terracotta, dark).
- Dress: पारंपरिक / Traditional · पीला या लाल / Yellow or red
- Tags: लोकगीत / Folk songs · रस्में / Rituals · भोज / Lunch
- Fun: रस्मों की शुरुआत, लोकगीतों के साथ, आप भी आइए! / The rituals begin with folk songs. Do join us!
- Fun: घर में मंडप सजेगा, शुभ काम शुरू होंगे! / The mandap goes up and the rituals begin!

### 10. `baraat` · बारात / Baraat
The groom's procession to the venue with band and dhol, often on a decorated mare (ghodi); the bride's family welcomes it (milni). Evening, before the wedding. Icon `groom` [stand-in] (alt `drummer` [stand-in]; `mare` has a faint tail). Colour `#2E86AB` (peacock blue, dark). Many families put the baraat time on the wedding card as a tag instead.
- Dress: साफ़ा और शेरवानी / Safa, sherwani · चमकीले रंग / Bright colours · पारंपरिक / Traditional
- Tags: बैंड-बाजा / Band baaja · ढोल / Dhol · साफ़ा / Safa · मिलनी / Milni
- Fun: घोड़ी सजी है, ढोल तैयार है, बस आप आइए! / Ghodi dressed, dhol ready. Come and dance!
- Fun: बारात में आपकी जगह पक्की है, बस आ जाइए! / Your place in the baraat is saved. Just come!
(The dhol date variant already says "बैंड-बाजा तैयार है, बस आप आ जाइए!": do not repeat it on a card.)

### 11. `jaimala` · जयमाला / Jaimala (also वरमाला / Varmala)
The bride and groom exchange flower garlands, usually on a stage on the wedding evening. Best as a TAG on the wedding card; a card of its own only if the family wants one. Icon `mandap` [stand-in]. Colour `#F29E8E` (coral rose, light).
- Dress: पारंपरिक / Traditional · फूलों वाला / Floral
- Tags: जयमाला / Jaimala · स्टेज / Stage · फ़ोटो / Photos
- Fun: पहले माला कौन डालेगा? देखने ज़रूर आइए! / Whose garland lands first? Come and see!
- Fun: फूलों की माला, दो मुस्कानें और आपकी तालियाँ! / Flower garlands, two smiles and your applause!

### 12. `wedding` · शुभ विवाह / Wedding (फेरे / Pheras)
The marriage rites around the sacred fire: kanyadaan, seven pheras, the vows. Evening or night, by the muhurat. Icon `mandap`. Colour `#C0392B`.
- Dress: पारंपरिक / Traditional · शाही पारंपरिक / Royal ethnic · लाल या मरून / Red or maroon
- Tags: बारात / Baraat · फेरे / Pheras · जयमाला / Jaimala · कन्यादान / Kanyadaan
- Fun: सात फेरों की शुभ घड़ी, समय पर ज़रूर पधारिए! / Seven vows, one big moment. Please be on time! (in use)
- Fun: सात फेरे, सात वचन और आपका आशीर्वाद। / Seven pheras, seven vows and your blessings.

### 13. `vidaai` · विदाई / Vidaai
The bride leaves her parents' home; an emotional moment, often at dawn after the pheras. Many cards do not list it; list it only if the bride's family asks, with gentle words (no jokes). Icon `venue-gate` [stand-in]. Colour `#9DB4C0` (misty blue, light).
- Dress: पारंपरिक / Traditional · हल्के रंग / Soft colours
- Tags: डोली / Doli · आशीर्वाद / Blessings
- Fun: बिटिया की विदाई पर अपना आशीर्वाद ज़रूर दीजिए। / Please be there to bless her as she leaves home.
- Fun: नई राह पर निकलती बेटी को आपकी दुआ चाहिए। / Your blessings as she begins a new journey.

### 14. `reception` · प्रीतिभोज / Reception
The families host a dinner to present the newlyweds. Night. Icon `chandelier`. Colour `#1F3A5F`.
- Dress: शाम का फ़ॉर्मल / Evening formal · इंडो-वेस्टर्न / Indo-western · वेस्टर्न फ़ॉर्मल / Western formal
- Tags: शुद्ध शाकाहारी / Pure veg · फ़ोटो बूथ / Photo booth · लाइव म्यूज़िक / Live music
- Fun: नई जोड़ी को आशीर्वाद दीजिए, फिर दावत का मज़ा! / Bless the newlyweds, then enjoy the feast! (in use)
- Fun: नई जोड़ी से मिलिए, साथ में शाही दावत! / Meet the newlyweds over a royal feast!

### 15. `griha-pravesh` · गृह प्रवेश / Griha Pravesh
The bride first enters the groom's home: aarti at the door, the rice kalash. Usually family only; list it only if the groom's family invites guests. Icon `diya-lit` [stand-in]. Colour `#4E7A4A` (leaf green, dark; keep it away from the mehendi card).
- Dress: पारंपरिक / Traditional · हल्के रंग / Soft colours
- Tags: आरती / Aarti · कलश / Kalash · मुँह दिखाई / Munh dikhai
- Fun: नई बहू के स्वागत में घर सजा है, आप भी आइए! / Our home awaits the new bride. Do come!
- Fun: पहला क़दम, नया घर और आपका आशीर्वाद। / A first step, a new home and your blessings.

### 16. `mehendi-cocktail` · मेहंदी और कॉकटेल / Mehendi & Cocktails
One evening that joins the mehendi with a party (common for smaller or destination weddings). Ask about alcohol as for `cocktail`. Afternoon into night. Icon `mehendi` (bangles sound; alt `chandelier` [stand-in] for the clink). Colour `#1E6F5C` (emerald, dark) [unverified on the phone]; keep it away from a separate mehendi or cocktail card.
- Dress: हरा या पेस्टल / Green or pastels · इंडो-वेस्टर्न / Indo-western · हल्का और रंगीन / Light and bright
- Tags: मेहंदी / Mehendi · DJ / DJ · मॉकटेल / Mocktails · डिनर / Dinner
- Fun: दिन में मेहंदी, शाम को महफ़िल, ज़रूर आइए! / Henna first, then music and lights. Do join us!
- Fun: मेहंदी के रंग और शाम की रौनक, आपके साथ! / Mehendi colours and an evening glow, with you!

### 17. `after-party` · आफ़्टर-पार्टी / After-party
Music and dancing after the pheras or the reception, mostly for friends and cousins. List it only if the family invites guests to it. Late night (often after midnight: check the date the family means). Icon `dancer-woman` [stand-in, unverified on a card] (alt `dhol` [stand-in]). Colour `#4B2E83` (indigo, dark) [unverified on the phone]; keep it away from the sangeet card.
- Dress: कुछ भी आरामदायक / Comfortable · चमकीला और रंगीन / Bright, shimmery · वेस्टर्न / Western
- Tags: DJ / DJ · डांस फ़्लोर / Dance floor · देर रात तक / Till late
- Fun: फेरों के बाद डांस फ़्लोर पर मिलते हैं! / See you on the dance floor after the pheras!
- Fun: शादी के बाद की मस्ती, देर रात तक, आप भी आइए! / The wedding's done, the dancing isn't. Join us!

## 3. Stand-in icons (no painting of their own yet)
| function | stand-in icon | sound it gets |
|---|---|---|
| tilak, pooja, chak-bhaat, griha pravesh | `diya-lit` [stand-in] | fnTing |
| pooja (alternative) | `bell` [stand-in] | fnTing |
| cocktail | `chandelier` [stand-in] | fnClink |
| bhaat / mayra | `rings` [stand-in, weak] | fnTing |
| mandap pooja, jaimala | `mandap` [stand-in] | fnShehnai |
| baraat | `groom` [stand-in] (alt `drummer`) | fnTing |
| vidaai | `venue-gate` [stand-in] | fnTing |
| mehendi & cocktails | `mehendi` (alt `chandelier`) | fnBangles (fnClink) |
| after-party | `dancer-woman` [stand-in] (alt `dhol`) | fnTing |
`rings` for sagai is its own painting (new on a card: check it at 3× zoom). New paintings for these functions are a separate job (new artwork).

## 4. Rules
- List only the functions the family actually invites guests to. Never add one to fill the carousel.
- Order them by date, then time, in `CONFIG.functions`.
- Never invent a ritual, a custom or its meaning for a family. Where customs vary, use the family's own name, spelling and timing.
- Times follow the clock bands (सुबह / दोपहर / शाम / रात) in `02-wording-deck.md` §1.
- Religious functions (pooja, chowki) are family content and may be listed when they are on the family's schedule; the invite still has no religious line at the top (see `02-wording-deck.md` §5).
- **If the tradition is unclear, ask** (a surname or a name alone does not tell you). Tell the maker which fixed lines will show whatever you write: ॥ शुभ विवाह ॥ at the top, मुहूर्त on the date wheel, the wheel line ("पंडित जी ने मुहूर्त निकाल दिया!" by default, or `dialLine: "neutral"`), and the baraat map (a procession, captioned "बारात यहीं पहुँचेगी, द्वार पर आपका स्वागत होगा।" / "The baraat arrives here. We will welcome you at the gate."). Let them decide before you build.
- **Non-Hindu weddings: not covered by this version.** The fixed strings say ॥ शुभ विवाह ॥, मुहूर्त and (with `dialLine: "pandit"`) पंडित जी, and the functions above are Hindu North-Indian rites. A Sikh (Anand Karaj), Muslim (Nikah, Walima), Christian, Jain or Parsi wedding would need its own fixed strings and function set; say so plainly to the maker instead of forcing this template. `dialLine: "neutral"` removes only the pandit line.
