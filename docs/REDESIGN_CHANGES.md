# Redesign review inventory

The chosen identity is Concept D's two records with Concept E's solid orange match reveal. Product routes, guards, contracts, backends, matching, imports, validation, consent, errors and legal wording are unchanged. All screens share the new CSS system. The only new interaction is the requested dismissible, session-only match introduction.

## Visible copy: old → new

Text is normalized here to remove source-code line wrapping. Unlisted product wording is unchanged.

Global CSS casing: display headings, navigation links, list titles, revealed nicknames, loading labels, demo labels, quota/readout labels and score units previously forced to uppercase now use the case written in the source or entered by the owner. Tiny kickers remain uppercase. This is a type treatment change; the underlying accessible strings and form labels are retained unless explicitly listed below. For example, “SEARCH / REQUESTS / MY LIST / SETTINGS” → “Search / Requests / My list / Settings”, and “DEMO” → “Demo”.

### Landing

| Old | New |
| --- | --- |
| For listeners who got their year in review | Good music finds good company |
| Someone out there shares your soundtrack. | Different lives. / Same soundtrack. |
| Add your top artists and songs once. When a listener with the same habits joins, we tell you both. You stay anonymous until you each say otherwise. | Somewhere in the world, someone listens just like you. Find them. |
| Start your search (both CTAs) | Find my music twin (both CTAs) |
| Free. Two minutes. Adults only. | Free to start. Adults only. |
| Two waveforms drawing close to the same shape (artwork accessible title) | Two records meeting through music |
| Fig. 1 — Two listeners, nearly in phase. Illustration, not real data. | Two worlds. One very good overlap. |
| How it works (visually hidden heading) | Bring your top five. (visible heading) |
| Type your top artists and songs, or read them from your own Wrapped screenshots. The reading happens on your device; the images never leave it. | Type your top artists and songs, or read your own Wrapped screenshots on your device. |
| Each listener who joins is compared with your list. There is no feed and nobody to browse. If no one fits yet, we say so. | We compare your list with listeners as they join. A match appears when there is enough in common. |
| A match is a score and the music you share, nothing else. Names and handles appear only after both of you choose to share them. | Start with shared music. Choose what to share only when you both want to connect. |
| Plain answers | Your music. Your choice. |
| What this is, and what it is not. | The music first. / The introduction later. |
| The pool is new. Early listeners wait longest and match first. | Your kind of listener is out there. |

The four FAQ entries below are removed to meet the compact landing brief. Their replacement is one privacy promise: **“Your name and handle stay private until you both agree to connect. You choose what to share and can stop at any time. Screenshots are read on your device and never uploaded.”**

- “Is this my official Audio Twin?” / “No. Samewave cannot see who Spotify paired you with and does not try to. It compares the lists people enter here and finds whoever is closest among them.” → the privacy promise above.
- “Do you connect to my Spotify account?” / “No. There is no Spotify login and no access to your account. You type your list or read it from your own screenshots.” → the privacy promise above. The non-affiliation footer remains unchanged.
- “What does a match see about me?” / “A similarity score and the artists, songs and genres you have in common. Your nickname, a social handle or your full list are shared only if you choose to, and you can take that back.” → the privacy promise above. Detailed sharing choices remain on Match.
- “What does it cost?” / “Searching is free. You can make 5 connections for free; a connection only counts when the other listener accepts.” → removed from the compact landing; the actual allowance and explanation remain in Waiting, Match, Settings and the unchanged legal pages.

The decorative step numbers 01/02/03 are removed. Step titles are unchanged.

### Navigation, waiting and match

- Wordmark “SAMEWAVE” (uppercase via CSS) → “samewave” (lowercase); accessible “Samewave home” remains unchanged.
- Browser favicon: two waves → two records; browser theme colour `#F3EFE5` → `#121212`. Document title and description are unchanged.
- “Waiting room · {your nickname}” → “Your discovery · {your nickname}”. This is the owner's identity, never another listener's.
- “Listener 01”, “Listener 02”, etc. → “Anonymous listener” for every match row, including rows whose connection has not been accepted.
- No found-state invitation → “Your music has company. Open a match to hear what you have in common.” and “Open your match”.
- “Two waveforms, {score} percent aligned” (match artwork accessible title) → “Two records meeting through music”. The score and “estimated similarity” wording are unchanged.
- No reveal → “Different lives.” / “A familiar soundtrack.”, the actual score, “out of 100 · estimated similarity”, up to two actual shared entries per category, “Ask to connect”, and “Skip”. Its accessible dialog name is “Your music match reveal”. The full evidence lists and all request controls remain on the settled screen.
- Development concept header “Concept D · Preview” / “Concept E · Preview” → removed. Development-only routes and their other preview disclosures remain.

### Canvas share card

- Canvas brand “SAMEWAVE” → “samewave”.
- With artists: “WHO ELSE / HAD THIS / YEAR?” → “Different lives. / Same soundtrack.”
- Without artists: “SOMEONE / SHARES MY / SOUNDTRACK.” → “Different lives. / Same soundtrack.”
- Artist names forced to uppercase → artist names in the user's original entered case.
- Canvas accessible name “Share card. Who else had this year? My top artists: {artists}.” → “Share card. Different lives. Same soundtrack. My top artists: {artists}.”
- Canvas accessible name “Share card. Someone shares my soundtrack.” → “Share card. Different lives. Same soundtrack.”
- All other canvas wording, the artist toggle, download/share/copy controls, and plain-text sharing message are unchanged. The host and artist strings remain real local/account data, never invented counters or another listener's information.

## Selectors and hooks

| Old | New |
| --- | --- |
| `getByRole('link', { name: 'Start your search' })` in screenshots | `getByRole('link', { name: 'Find my music twin' })` |
| Landing h1 assertion `toContainText('shares your')` | `toContainText('Different lives.Same soundtrack.')` (the two block spans' DOM text) |
| Direct `.signal-card` click followed immediately by product assertions | Same click, followed by `skipMatchReveal(page)` in demo and Supabase journeys; every original product assertion remains |
| Screenshot match wait plus fixed 1500ms delay | Wait for `.match__score`, click exact “Skip” if visible, wait for `.reveal` to detach, then assert the same settled heading |
| Screenshot capture at the current scroll position | Reset scroll to the top before capture, so page headers are included |
| Shell `data-theme='room'` / default paper | One dark `.shell`; `.shell--member` enables the mobile tab bar |
| Wave/tuner internals `.signals__a`, `.signals__b`, `.signals__axis`, `.dial__base`, `.dial__tick`, `.dial__tick--major`, `.dial__label`, `.dial__needle` | Original record geometry styled by `.records`, `.record--you`, `.record--other`, `.record__groove`, `.record__label`, `.record__hole`, `.record__star` |
| `.hero__head em`, `.steps__n`, `.honest__list` | `.hero__head span`; step numbers and FAQ list removed in the compact landing |

Established hooks retained: `.signal-card`, `.found`, `.outcome--ignored`, `.revealed__name`, `.demo-panel__result`, `.drop__input`, `.badge`, `.dial--searching .dial__svg`, `.match__score`, `.signals`, `.signals--in`, `.dial`, `.dial--locked`, `.dial__readout`, `.wordmark` and its children. The old `.room`/`.glass` layout class names remain as compatibility hooks, without theme/glass styling.

New reveal hooks: `.reveal`, `.reveal__skip`, `.reveal__scene`, `.reveal__intro`, `.reveal__records`, `.reveal__score`, `.reveal__caption`, `.reveal__shared`, `.reveal__action`. New waiting invitation: `.found-invite`.

## Verification

Validation results and reproducible commands are recorded in the redesign checkpoint in `STATUS.md`. No servers, network access, package installs, protected-directory edits or commits are used. Screenshots use synthetic demo data and local browser interception of built files under the production CSP.

## Changed files by area

- Identity/system: `src/styles/tokens.css`, `base.css`, `app.css`; `src/components/Signals.tsx`, `Shell.tsx`, new `MatchReveal.tsx`; `src/main.tsx`, `src/vite-env.d.ts`, `index.html`, `public/favicon.svg`.
- Screens: `src/screens/Landing.tsx`, `Waiting.tsx`, `Match.tsx`, `Card.tsx`. The remaining screens and shared controls receive the new system through CSS without logic or wording edits.
- Concept housekeeping: `src/concepts/v2/shared.tsx` (remove header preview labels only).
- Journeys: `e2e/steps.ts`, `demo.journey.spec.ts`, `demo.edge.spec.ts`, `supabase.journey.spec.ts`, new `demo.reveal.spec.ts`; `scripts/screenshots.mjs`.
- Documentation: `docs/spec/DESIGN.md`, `DESIGN_DECISION.md`, this inventory and `STATUS.md`.

Commit: none, as requested. All changes remain reviewable in the working tree.

## Match story follow-up — 2026-12-03

- `src/screens/Card.tsx`: `/card?match=<id>` loads only available matches through the existing backend contract. The new 1080×1920 story receives only score and up to three shared artists, never connection grants or identity. It uses local Satoshi/General Sans, converging records, the orange meeting point, and the current site host. No Spotify branding or “Wrapped” appears in the match image. `/card` keeps the original listener card and artist toggle.
- Font loading and PNG creation complete before enabling image sharing, preserving the user gesture for Web Share. Unsupported file sharing uses text; unavailable/rejected native sharing directs people to download/copy. Clipboard denial leaves selectable text. Downloads use `samewave-music-twin.png`; listener downloads remain `samewave-card.png`.
- Match text is exactly `I found my music twin on Samewave: <score>% the same soundtrack. Find yours: <origin>/?utm_source=share&utm_medium=story&utm_campaign=match_card #musictwin #wrapped`. No match ID, nickname, handle, or music list is included in the link or text. Existing aggregate share counting is retained.
- `src/screens/Match.tsx`: secondary **Share my match** link below the connection controls, available in all visible match states. The existing modal reveal makes underlying actions unavailable until it settles.
- `src/styles/app.css`: match share separator and responsive preview layout; mobile places the compact preview and three actions together before explanatory text. No new animation, font assets, dependencies, or CSP changes.
- `e2e/demo.journey.spec.ts`: checks the story before and after acceptance, its ready canvas and accessible score description, exact copied/shared text without the other nickname, and a nonempty PNG file payload. Existing journey assertions remain.
- `scripts/screenshots.mjs`: captures `09-match-story`, `09-match-story-preview`, and the actual 1080×1920 `09-match-story-export` at mobile and desktop sizes.

Visible labels: **Share my match**, **I found my music twin.**, **Share**, **Download image**, **Copy link**, **Back to match**, **Share my listener card**. Both variants retain **Or post this text**. Listener card action labels change from **Share…** / **Copy text and link** to **Share** / **Copy link**; all three actions remain visible, including when native sharing is unavailable.

New hooks: `.match__share`, `.cardpage--match`, `.cardpage__actions`, `getByTestId('match-story-preview')`, `getByTestId('listener-card-preview')`, and canvas `data-ready="true"` after successful drawing/PNG generation. Accessible story description includes the actual score, shared artists, and host.

Actual validation and offline limitations are recorded in the match-story checkpoint in `STATUS.md`. Preview artifacts are in `test-results/match-story-screenshots/` (ignored local output).
