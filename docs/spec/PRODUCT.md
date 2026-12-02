# SAMEWAVE — product specification
Working name only; verify trademarks/domain before public launch. Independent music discovery, not affiliated with Spotify. Never claim to identify Spotify's official Audio Twin. No attempt to reverse-identify anonymous third parties using demographic clues.

## Promise
Someone out there shares your soundtrack. Join once, wait, connect when a compatible consenting listener joins. English-first, mobile-first, adults only (18+). No dating positioning, public directory, chat, subscriptions or paid AI in v1.

## Flow
1. Landing: clear promise, example marked fictional, privacy explanation, CTA.
2. Onboarding: verified email or Google login; adult attestation; nickname; optional broad age band, country, self-reported gender (private, not used for matching); explicit discoverability and separate optional email alerts. Do not collect exact DOB, location, or another person's Wrapped details.
3. Music profile: enter ranked top artists/tracks, optional genres and listening minutes; optionally import OWN Wrapped screenshots using lazy-loaded local OCR, preview/edit extracted fields, never upload original images. Manual entry always works. No Spotify OAuth, scraping or private APIs. Check applicable terms before enabling screenshot import publicly.
4. Waiting dashboard: honest search status, profile editing, pause discovery, shareable card without private info. No fabricated activity, fake counts, fake urgency or promised match dates.
5. Match: anonymous music similarity and shared artists/tracks only; no demographics or contact info. Explain score is heuristic, not probability or official twin. Multiple matches allowed. Notify opted-in users on meaningful new match; returning via authenticated link.
6. Request: initiator selects fields they consent to share; recipient accepts and selects their own fields, declines or blocks. Reveal only explicitly approved fields to the connected pair; default nickname only, optional social handle; never reveal auth email. No chat. Revoke sharing and block; warn that previously seen information cannot be recalled.
7. Settings: edit preferences, pause, opt out, block/report, revoke, export and delete account.

## Monetization
Five free accepted outgoing connections per account, lifetime counter. Incoming acceptance is free. Reserve a credit for pending outgoing requests to prevent oversubscription; release on decline/cancel/expiry (7 days); consume atomically on acceptance. No charge for rejected requests. Disconnect does not refund consumed credits. Rate-limit requests independently. Prepare entitlement interface and server-side feature flag; premium purchase UI and payment routes OFF. At limit show transparent explanation, no fake checkout. Founder may enable a temporary unlimited launch mode via server configuration. Future one-time unlock price $4.99 is hypothesis only; no payment integration until provider approves Tunisian business and product category. No referrals in MVP.

## Success metrics
Aggregate counts: completed profiles, time to first meaningful match, match coverage, request/acceptance rates, shares, users reaching quota. No third-party tracking by default. Do not claim virality. Reddit launch copy must disclose developer affiliation and respect community rules. Launch gated by PRIVACY.md.
