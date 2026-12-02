# Legal checklist

This is a list of open questions with sources, prepared by an engineer. It is **not legal advice and not a claim of compliance**. Items marked "counsel" need a qualified lawyer; the privacy notice and terms in the app are drafts with placeholders and say so on the page. Sources were read on 2026-12-02 unless noted; details in `docs/research/infrastructure-and-legal.md`.

## A. Before inviting the public

| # | Item | Status | Source / note |
| --- | --- | --- | --- |
| 1 | Who is the operator (person or company, country, address, contact)? Fill the placeholders in `/privacy` and `/terms`. | Open, founder | Needed for every notice below |
| 2 | **Tunisia, Law 2004-63:** prior declaration of processing to the data protection authority (Art. 7); conditions on the controller (Art. 22); express consent (Art. 27); transfers abroad need authorisation (Art. 50 to 52); criminal penalties for processing without declaration (Art. 90). Hosting in the EU with US-based sub-processors is a transfer abroad. | Open, counsel | French text: https://www.ins.tn/sites/default/files/2020-04/Loi%2063-2004%20Fr.pdf. The authority's website could not be reached from the build environment; the founder must find the current forms. A reform bill was reported in committee; the 2004 law is treated as in force. |
| 3 | **GDPR applicability:** offering the service to people in the EU brings it in scope (Art. 3(2)). Consequences: lawful bases (Art. 6), notice (Art. 13), processor contracts (Art. 28), breach notification within 72 hours (Art. 33), transfer rules (Chapter V), and possibly an EU representative (Art. 27). | Open, counsel | https://eur-lex.europa.eu/eli/reg/2016/679/oj; EDPB Guidelines 3/2018 |
| 4 | Lawful bases as drafted: consent for matching, sharing and emails; contract for the account; legitimate interest for safety records. Confirm, and confirm the consent wording and records (`consent_events`) are sufficient. | Open, counsel | The app stores each consent with a timestamp and version |
| 5 | Is a music list "sensitive" data? Taste can hint at religion, origin or orientation. The product avoids inference and shows only overlaps, but the question should be answered. | Open, counsel | GDPR Art. 9; Tunisia Art. 14 to 15 |
| 6 | Accept the processors' data processing agreements and record them: Supabase, Cloudflare, Resend. Note Resend processes in the United States. | Open, founder | https://supabase.com/legal/dpa, https://www.cloudflare.com/cloudflare-customer-dpa/, https://resend.com/legal/dpa |
| 7 | Age: adults only by self-declaration. Decide whether that is enough for the countries served and what to do on a report (current procedure: remove). | Open, counsel | GDPR Art. 8; Tunisia Art. 28 |
| 8 | Retention periods in the privacy draft ([30] days for email records, [12] months for reports) are placeholders. Decide and implement the housekeeping in OPERATIONS.md. | Open, founder | |
| 9 | Terms: liability limits, governing law, dispute resolution, consumer rights. | Open, counsel | Placeholders in `/terms` |

## B. Spotify and trademarks

| # | Item | Status | Source / note |
| --- | --- | --- | --- |
| 10 | The product does not use the Spotify API, login, logo, colours or artwork. It names "Wrapped" and "Audio Twin" only descriptively and carries a non-affiliation notice on every page and email. | Done in product | Verify against the current Spotify brand and developer terms before launch |
| 11 | The name and wordmark avoid "Wrapped", "Audio Twin", "Spot-" and "-ify". Search trade mark registers for "Samewave" in the countries served. | Open, founder | Not searched |
| 12 | Users upload nothing; screenshots are read on the device and discarded. Confirm this position on screenshots of a third party's interface with counsel if marketing shows real cards. Marketing assets use synthetic cards only. | Open, counsel | |
| 13 | Never claim to find an official Audio Twin. Checked in app copy and marketing drafts. | Done, keep checking | LAUNCH_PLAN.md ground rules |

## C. Communications

| # | Item | Status | Source / note |
| --- | --- | --- | --- |
| 14 | Transactional email only, opt-in for alerts, one-click unsubscribe in every alert. Confirm no marketing consent is needed for these. | Built; counsel to confirm | |
| 15 | Sender domain authentication (SPF, DKIM, DMARC). | Open, founder | DEPLOYMENT.md step 2 |
| 16 | Community rules for each launch channel. None of the subreddit rules could be read from the build environment. | Open, founder | LAUNCH_PLAN.md |

## D. Safety

| # | Item | Status | Source / note |
| --- | --- | --- | --- |
| 17 | Reports are stored; handling is manual (OPERATIONS.md). Decide response times and who covers absences. | Open, founder | |
| 18 | Law-enforcement or third-party data requests: decide a policy; get advice before disclosing anything. | Open, counsel | |
| 19 | The EU Digital Services Act places duties on online platforms (contact point, terms clarity, notice handling), lighter for micro enterprises. Check which apply. | Open, counsel | Regulation (EU) 2022/2065; not researched in detail |

## E. Before any payment

| # | Item | Status | Source / note |
| --- | --- | --- | --- |
| 20 | Payment provider that supports the operating entity. Stripe does not list Tunisia. | Open, founder | https://stripe.com/global; MONETIZATION.md |
| 21 | Terms of sale, withdrawal/refund rights for digital services, VAT/tax registration, invoicing. | Open, counsel | |

## What the build already does (facts, for the lawyer)

- Data stored: sign-in email, nickname, age confirmation timestamp, music list, optional minutes, optional social handle, matches, requests, grants, blocks, reports, consent events, notification rows, aggregate daily counters without identifiers.
- Not collected: screenshots or OCR text, Spotify credentials or data, location, contacts, payment data, advertising or third-party analytics identifiers. No cookies beyond the sign-in session held in browser storage.
- Access control: row-level security on every table; other users' identifiers are never sent to the browser; identity fields are released only by a mutual-consent grant and can be revoked.
- User rights in product: export as JSON, delete account (immediate, cascading), pause discovery, switch off email, remove handle.
- Hosting region is chosen at project creation and cannot be changed later.
