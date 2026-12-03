# SAMEWAVE design system

## Direction

A consumer music app built around two records meeting through music. The founder selected Concept D (identity) with Concept E (solid-colour match reveal). One dark theme across every product route; no paper/room theme split, glass, gradients, artwork from music services, fake listeners or activity, or design-preview labels in product UI.

## Palette and hierarchy

- Background `#121212`; quiet surfaces `#181818` and `#242424`.
- Primary text `#FFFFFF`; secondary text `#B3B3B3` (at least 4.5:1 on all dark surfaces).
- Lime `#C7FF42`: primary actions and the owner's record.
- Lavender `#B7A1FF`: another listener's record and the landing privacy section.
- Orange `#FF784E`: the meeting point, match score section and reveal; also error/danger affordances.
- Use `#121212` text on coloured fills. Use one background and one dominant text colour per section. Colour accents in the record artwork express the brand; do not turn each content row into a different coloured card.

Central tokens are in `src/styles/tokens.css`; the reset and artwork primitives in `base.css`; product layouts and controls in `app.css`. Content is arranged with whitespace and a few quiet separators. Rounded surfaces are reserved for purposeful groups such as import, request choices, demo controls and dialogs. No decorative card piles.

## Typography and spacing

Only local `public/fonts/Satoshi-Variable.woff2` and `GeneralSans-Variable.woff2`, unchanged, loaded with `@font-face`. Satoshi 800–900 for tight sentence-case headlines (line height about 1, negative tracking); General Sans for body and UI. No font CDN or fontsource imports. Body 16px minimum; regular labels and secondary text usually 14px; tiny tracked caps limited to kickers and metadata. Wordmark is lowercase Satoshi with the original asterisk detail from Concept D.

Use an 8px spacing grid (8, 16, 24, 32, 40, 48, 64px), 24px mobile gutters and up to 56px on desktop. Buttons are pills with 44px minimum targets, usually 48–56px. Inputs have quiet dark fills, readable borders and 12px corners. Headlines scale for 390px widths; desktop uses deliberate split compositions, not stretched phone columns.

## Reusable artwork and motion

`src/components/Signals.tsx` exports `RecordDisc`, `RecordArtwork`, and the compatibility names `TwoSignals`, `TunerDial`, `Wordmark`. Records are original SVG geometry with concentric grooves, contrasting centre labels and a shared orange star. Artwork is decorative unless given a title. No listener identity or third-party artwork is embedded.

Waiting uses a distinct stateful illustration: slow lime rotation beside a lavender outline slot with restrained drift. Paused and incomplete states are still; found records are solid. The animation represents comparison as listeners join, not polling, progress or fabricated activity.

`MatchReveal` is presentation only. Each match's first session opening has a solid orange field, build-up line, converging records, huge black estimated similarity score, actual shared artists/songs/genres, then a connection invitation. It automatically settles in 3.8s and is dismissible by the Skip button, click or Escape. A native dialog traps focus; closing returns focus to the settled score heading. A sessionStorage key per match remembers the introduction, with graceful fallback if storage is unavailable. Reduced motion skips the reveal and disables every loop/transition, leaving artwork in its final state.

## Screens

- Landing: “Different lives.” / “Same soundtrack.”, a short promise, Find my music twin, two records, compact three-step explanation, lavender privacy promise, closing CTA, non-affiliation footer. No invented social proof or promised wait time.
- Sign-in and profile: focused reading-width forms, unchanged email-code/Google paths, optional choices, errors and consent wording. AuthCallback and loading/error states use the same shell.
- Music and My list: generous ranked rows; mobile reorder/remove controls have their own row so inputs and 44px targets fit. Import guidance, drop input, progress, missing/conflicting fields and review/apply states share the dark system. Manual entry always works; OCR stays local.
- Waiting: all incomplete/paused/searching/found states remain. Real matches, own list counts, email-alert status, discovery control and quota remain visible; found matches offer Open your match.
- Match: settled orange score field and records, anonymous label before acceptance, evidence and scoring explanation, sharing chooser, all send/accept/decline/cancel/update/revoke states, quota, block/report dialogs and demo controls. Desktop splits music evidence from connection choices; mobile stacks them. Identity is rendered only from an accepted connection's scoped grants.
- Requests: real request/connection rows, unread badge and activity; no anonymous identity inference.
- Settings: readable grouped sections, clear data controls and danger actions. Legal wording is unchanged. Admin remains a plain report with horizontally contained table scrolling.
- Share card: original 1080×1920 dark canvas, white Satoshi headline, lime/lavender records, orange footer; own artists only when selected, never any match identity. Wait for `document.fonts.load` before drawing/export. Keep canvas text alternatives and plain-text sharing fallback.
- Miscellaneous and notices: same dark type, controls and spacing for NotFound, Unsubscribe, Misconfigured, errors, progress and status messages. Demo controls remain explicitly labelled, functional and separate from product content.
- Navigation: compact masthead, desktop horizontal links; signed-in mobile uses a fixed four-tab bottom bar, with page and sticky-action padding to keep content accessible. No sidebars.

## Accessibility and CSP

Keep real controls, labels, role=alert errors, status announcements, skip link and page-change heading focus. Visible lavender focus rings on dark sections; dark focus rings on coloured sections. Native dialogs keep keyboard trapping/Escape. No page overflow at 390px; wide admin tables scroll only inside their region. Text contrast at least 4.5:1. Reduced motion shows the settled product immediately.

CSP remains compatible with style-src self, style-src-attr unsafe-inline, script-src self/wasm-unsafe-eval, font-src self and img-src self/data/blob. No inline style elements, external fonts, images or scripts. SVG geometry and external CSS supply all illustration and motion.

## Verification contract

Preserve routes, guards, data flow, validation, consent and privacy. Keep established journey hooks: `.signal-card`, `.found`, `.outcome--ignored`, `.revealed__name`, `.demo-panel__result`, `.drop__input`, `.badge`, `.dial--searching .dial__svg`. Update changed visible copy selectors in the same change. Reveal helpers skip only the introduction; no assertions are removed or weakened. See `docs/REDESIGN_CHANGES.md` for the complete visible-copy and selector inventory and actual validation results. Browser review uses synthetic data only.
