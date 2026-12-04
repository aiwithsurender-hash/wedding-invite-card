# Fonts: source and licence (QA + kit pictures only)

| file | font | licence | source | sha256 (first 12) |
|---|---|---|---|---|
| RozhaOne-Regular.ttf | Rozha One 400 | SIL Open Font License 1.1 (`RozhaOne-OFL.txt`) | github.com/google/fonts, ofl/rozhaone | 8491b838c31f |
| TiroDevanagariHindi-Regular.ttf | Tiro Devanagari Hindi 400 | SIL OFL 1.1 (`TiroDevanagariHindi-OFL.txt`) | github.com/google/fonts, ofl/tirodevanagarihindi | d2abcb4d352f |
| TiroDevanagariHindi-Italic.ttf | Tiro Devanagari Hindi 400 italic | SIL OFL 1.1 | same | eed07aca7291 |

Used ONLY by `scripts/layout_audit.mjs` and `scripts/sending_kit.mjs`, and only when Google Fonts cannot be reached (for example claude.ai's chat sandbox): they answer the page's Google Fonts request with these files so the audit and the cover / still cards use the real fonts. They are never embedded in `index.html`: the guest page keeps loading the fonts from Google Fonts. The OFL texts stay beside the fonts (both fonts are unmodified, so the licence is kept by shipping the files and their texts together).
