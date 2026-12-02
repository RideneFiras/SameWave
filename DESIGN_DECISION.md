# Design decision

## The brief

A consumer music product that feels made by someone, not generated: warm paper `#F3EFE5`, ink `#181A17`, one orange signal `#E84C25`, muted olive; a recurring motif of two signals approaching resonance; no generic SaaS cards, gradients or stock illustration; nothing that borrows Spotify's look.

## Three concepts

Built as real pages with the same copy and data, screenshotted at 390 x 844 and 1440 x 900 (`docs/screenshots/concepts/`). They remain viewable in development at `/concepts/a`, `/b`, `/c` (add `/waiting` for the second screen) and are excluded from production builds.

| | A. Editorial | B. Tuner | C. Poster |
| --- | --- | --- | --- |
| Idea | A music zine: masthead, hairline rules, numbered sections, huge condensed headline, mono captions | A piece of hi-fi equipment: dark panel, glass dial, needle, indicator lamp | A gig poster: full-bleed orange, overprinted type, rotated blocks |
| Strength | Reads instantly, strong hierarchy, works at any width, forms feel natural in it | The waiting state has a real object to look at; "searching" is felt, not explained | Most striking first impression |
| Weakness | Waiting screen was plain: text and a list | Landing felt like a gadget demo; long copy and forms sit badly on a dark instrument panel | Orange behind body text failed contrast; rotated type broke at 390 px; hard to extend to settings and forms |

## Choice

**A as the system, with B's instrument inside it for the two moments that deserve it.**

- Paper editorial theme for everything you read or fill in: landing, sign-in, onboarding, list editor, inbox, settings, share, legal.
- The dark "listening room" theme, with B's glass tuner panel, for the waiting room and the match screen. Moving from paper into the room marks the change from doing something to waiting for something, and the dial gives the empty state a centre without inventing activity.
- C was rejected on legibility and extensibility. Its one good idea, type as the image, survives in the share card.

## What makes it specific

- **Type:** Big Shoulders Display (condensed, uppercase, tight leading) against Instrument Sans for reading and DM Mono for labels, ranks and readouts. All self-hosted; no font CDN.
- **Rules instead of boxes:** content hangs from 1.5 px ink rules and hairlines. There are almost no rounded cards or shadows; the only shadowed objects are dialogs and the share card, which are meant to feel like physical cards.
- **Two signals:** drawn mathematically (`src/components/Signals.tsx`). On the landing they are nearly in phase; on a match their alignment is the score, animated once from apart to together.
- **The dial is honest:** it is labelled as an illustration in code, the needle rests while searching and moves to a position derived from the best score when a match exists. No fake progress, counters or "people online".
- **Numbers as type:** the match score is the largest thing on its screen, in signal orange, with "estimated similarity" beside it.
- **Wordmark:** two offset strokes and a condensed name. Deliberately not a circle with waves, not green.

## Refinements made from screenshots

1. The desktop hero pushed the call to action below the fold at 1440 x 900: headline now scales with viewport height and the button sits at about 760 px.
2. The masthead was full-bleed while content was in a centred column: both now share the column.
3. The mobile masthead wrapped: navigation is mono, smaller, with tighter gaps.
4. The match score overlapped its kicker at large sizes: spacing added.
5. Before the display font loads, the fallback face was wide enough to push the page sideways on phones: a size-adjusted fallback face keeps the headline width stable, and the page can no longer scroll horizontally.
6. Dialogs render outside the themed page, so in the dark room they were unstyled: they are fixed to the paper palette.

## Accessibility decisions

- Contrast: body ink on paper 15:1; muted text 5.6:1; small orange text uses the darker `#B5330F` (5.6:1) and the bright orange is kept for large type and graphics; room theme text 7.5:1 or better.
- Every control is a real button, link, input or switch with a visible 3 px focus ring; touch targets are at least 44 px.
- Page changes move focus to the page heading; errors use `role="alert"`; a skip link is first in the tab order.
- `prefers-reduced-motion` turns off the dial drift, lamp pulse, signal animation and loading bars (tested).
- The share card canvas has a text alternative and a plain-text version of the same message.

## Final screens

`docs/screenshots/final/`, each at `-mobile` (390 x 844) and `-desktop` (1440 x 900): 01 landing, 02 sign-in, 03 profile, 04 to 06 music editor and import, 07 waiting (searching), 08 waiting (found), 09 to 11 match (new, pending, connected), 12 report dialog, 13 inbox, 14 share card, 15 settings, 16 funnel, 17 privacy, 18 not found. All data shown is invented.
