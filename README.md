# Wedding invitation skill (Hindi + English)

A Claude skill that makes an Indian wedding invitation. You fill in one form, attach photos, and Claude builds:

- **One phone-sized web page** in Hindi and English, with an opening animation (a painted envelope), the wedding functions, a map, and optional personal guest links (add `#code` to the link, for example `#gupta`, and the envelope shows that guest's name).
- **A WhatsApp kit:** a cover picture for the link preview, still cards (Hindi and English), and ready share text.

This is an independent community skill, not affiliated with Anthropic.

## Requirements

- Python 3 (to build the page and run the checks).
- Optional: Node and Playwright, for the cover picture, the still cards and the layout audit.
- Internet: the page loads its two fonts (Rozha One and Tiro Devanagari Hindi) from Google Fonts, so a guest's browser contacts Google when it opens the card.

## Install in claude.ai

1. Download `wedding-invite-skill.zip` from this repo's **Releases** page. Do not unzip it. The ZIP must have `wedding-invite/SKILL.md` inside.
2. Open claude.ai in a browser and sign in.
3. Open **Plugins**, then press **Add** (top right) and upload the ZIP.
4. If an older version is already there, remove it first.
5. Start a **new chat**. An old chat does not have the skill.

## Install in Claude Code

Copy the `wedding-invite` folder into `~/.claude/skills/`.

## Make a card

1. In a new chat say "I want to make a wedding invitation" or "शादी का न्योता बनाना है".
2. Fill in the one form Claude sends. Attach your photos in the same chat (or say "no photos").
3. Claude shows every name and line in Hindi and English. Read them, check the spelling of the names, and say yes.
4. Claude builds the card, runs its checks and makes the WhatsApp pictures. In claude.ai the checks and pictures often take 15 to 20 minutes. Keep the chat open.

## Sending the card

See `wedding-invite/assets/link-steps.md`. You can get your own free link on Cloudflare Pages or Netlify. Send the link to the family for a preview first, and check the card on your own phone before you send it to guests.

## Licences

- Code: MIT (see `LICENSE`).
- Fonts: SIL Open Font License (`wedding-invite/assets/fonts`, with their OFL texts).
- Paintings and demo photos: made with AI, included under the MIT licence of this repo.

## Good to know

- The skill runs on your own Claude usage.
- Always read every name, date, time and place on the card, in both languages, before you send it.

---

## हिंदी (सरल)

यह Claude का एक skill है जो शादी का न्योता बनाता है। आप एक फ़ॉर्म भरते हैं और फ़ोटो भेजते हैं। Claude फ़ोन में खुलने वाला हिंदी + English कार्ड बनाता है, साथ में WhatsApp पर भेजने का सामान (cover तस्वीर, फ़ोटो-कार्ड और भेजने की लाइनें)।

**claude.ai में लगाना:**
1. इस repo के **Releases** पेज से `wedding-invite-skill.zip` डाउनलोड कीजिए। इसे खोलिए मत।
2. claude.ai में जाइए, **Plugins** खोलिए, ऊपर दाईं तरफ़ **Add** दबाइए और ZIP upload कीजिए। पुराना version हो तो पहले उसे हटा दीजिए।
3. **नई chat** शुरू कीजिए और लिखिए: "शादी का न्योता बनाना है"।

**Claude Code में:** `wedding-invite` फ़ोल्डर को `~/.claude/skills/` में रख दीजिए।

**ध्यान रखिए:** भेजने से पहले कार्ड अपने फ़ोन पर खोलिए और हर नाम, तारीख़, समय और जगह दोनों भाषाओं में एक बार पढ़िए।
