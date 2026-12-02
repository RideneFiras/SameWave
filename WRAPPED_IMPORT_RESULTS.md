# Screenshot import: what it does and how well

Sanitised summary. No private text, names or images from the founder's examples appear here or anywhere in the repository; that folder is gitignored and was only read locally.

## How it works

1. The user picks up to 20 of their own screenshots (PNG, JPEG, WebP, 12 MB each).
2. Each image is drawn to an in-memory canvas, enlarged or reduced to about 2,000 px on the long side, converted to high-contrast greyscale (inverted when the card is dark).
3. Tesseract.js 7 reads it **in the browser**. The worker, WebAssembly core and English language data are served from the site's own `/ocr` folder (`scripts/copy-ocr-assets.mjs`). By default the library would fetch these from a public CDN; that is switched off.
4. A layout parser finds the heading (Top Artists, Top Songs, Top Genres, Minutes Listened, or a two-column summary) and the ranked lines under it. Song cards yield title + artist pairs.
5. Results from several cards are merged; duplicates collapse; disagreements are listed as conflicts.
6. The user sees what was found per image, then applies it to the editor and checks every line before saving. Nothing is saved automatically.

The image, the raw recognised text and file names are never uploaded, stored or logged. Only the list the user reviews and saves reaches the server. This is asserted by a browser test that fails if the page contacts any other origin during an import, and the production Content-Security-Policy allows connections only to the site itself and its own Supabase project.

Cards about another person (Audio Twin, "How we're connected") are recognised by their heading and refused: the parser returns an empty result for them, so none of their text is kept or shown.

## Results

### Founder's private set (13 story-format 2026 cards, 900 x 1600 JPEG), run locally

| Item | Result |
| --- | --- |
| Top artists | 5 of 5 correct |
| Top songs, with artist | 5 of 5 correct |
| Top genres | 5 of 5 correct |
| Minutes listened | read correctly |
| Conflicts between cards | 0 |
| Cards about another listener | 2 of 2 refused, nothing kept |
| Cards not used (albums, playlists, listening age, first song) | recognised and skipped |
| Duplicate uploads | merged, no repeated entries |
| Requests to other servers | 0 |
| Time | about 3 seconds per image on a laptop |

### Synthetic set (`tests/fixtures/cards`, `npm run fixtures`)

Original layouts with invented artists, built to exercise the cases below. Run in a real browser by `e2e/demo.import.spec.ts` on the production build.

| Case | Result |
| --- | --- |
| Summary card (two columns, minutes, top genre) | 5 artists, 5 song titles, minutes, 1 genre; songs flagged as missing artists |
| Top songs with cover art | 5 of 5 with artists |
| Top artists, top genres | 5 of 5 each |
| Rank digits not recognised at all | card order used (fallback) |
| Heading wrapped over two lines | found |
| Minutes written 41,250 / 41.250 / 41 250 | all read as 41250 |
| Duplicate, recompressed as JPEG | merged |
| Cropped (margins and footer gone) | 5 of 5 |
| Half resolution (450 x 800) | 5 of 5 |
| Rotated 90 degrees | 5 of 5 (retry at 90, 270, 180) |
| Card about another listener | refused, none of its text appears anywhere |
| Image with no text | reported as unreadable, manual entry offered |
| Unsupported file type | rejected with a clear message |

Parser logic is also covered without OCR by 23 unit tests (`tests/unit/import.test.ts`).

## Honest limits

- **It is OCR.** Letters that look alike get confused: a capital I and a lowercase l in a sans-serif face are the most common case seen in testing (a name starting "Il…" was read as "li…"). Stylised artist names, very small text and text over busy artwork will sometimes be wrong. This is why review is mandatory and every line stays editable.
- **English headings are the tested ones.** French, Spanish, Portuguese, German and Italian heading words are in the parser as best effort and are untested against real cards. Without a recognised heading the reader falls back to structure and asks the user which list it is.
- **Non-Latin scripts are not supported** (only the English model is bundled). Names in other scripts must be typed.
- **Layout knowledge comes from one year's cards from one account.** Other formats (square share images, other regions' designs, future redesigns) may parse partly or not at all; manual entry always works.
- **First use downloads about 7 MB** of reader code and language data from the site itself. On a slow phone, reading takes several seconds per image.
- A crop that cuts off rows loses those rows; the reader cannot know they existed.
- The summary card does not print song artists, so songs taken only from it need the artist typed in before they count.

## If the format changes

Heading vocabulary and layout rules are in `src/lib/import/parse.ts` (`LABELS`, `parseSummary`, `parseSongPairs`, `columnList`). To evaluate a new set locally: run `npm run dev:demo`, then `node scripts/ocr-eval.mjs <folder> <output.json>`, writing the output outside the repository when the images are private.
