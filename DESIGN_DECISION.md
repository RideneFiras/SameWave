# Design decision

The founder chose **Concept D's two records as SAMEWAVE's identity, with Concept E's solid-colour reveal for the match moment**. The local concepts live in `src/concepts/v2/`; they remain development-only routes.

Two separate records make the promise tangible: lime is your music, lavender is another listener, orange is the meeting point. A lowercase Satoshi wordmark, oversized sentence-case headlines, pill actions and one dark background carry the identity through the entire product. General Sans keeps forms and explanations readable. Both fonts are local.

Waiting has its own illustration: a slowly rotating lime record and drifting lavender outline represent an open possibility as real listeners join. It displays no progress, activity count or promised arrival time. Paused and incomplete states are still, and found matches invite the listener to open the reveal.

The first opening of each match in a browser session stages an orange full-screen introduction, converging records, the real estimated similarity score, real shared music and a connection invitation. It ends within 3.8 seconds; Skip, click and Escape settle it immediately. Reduced motion and return visits show the settled screen directly. Consent, privacy and all request actions are unchanged.

The paper/listening-room split, glass tuner and condensed uppercase display type are retired. The new system is documented in `docs/spec/DESIGN.md`. No deployment, network access, package installation or commit is part of this redesign.
