# Samewave launch plan

Drafted 2026-12-02. Status: draft for the founder.

**Nothing has been posted.** No accounts were created, no moderators were contacted, no links were shared. The founder reads, edits, approves and publishes every post personally, from the founder's own accounts. Nothing in this plan is automated.

**Launch is gated.** docs/spec/PRIVACY.md says no public launch until the founder has explicitly cleared the legal, naming and Spotify-terms gates. This plan starts at "T", the moment the founder clears those gates and the production domain is live. Until then, the only allowed work is preparation (recording videos with synthetic data, writing to moderators to ask about rules is fine, sharing a live link is not).

**Timing reality.** Wrapped 2026 came out on 2026-12-02 (Spotify Newsroom, published 2026-12-02). Interest in Wrapped fades quickly after release; how quickly this year is not something we measured. Every day between now and T costs reach. That is a reason to clear the gates fast, not a reason to skip them.

Links are written as `https://[DOMAIN]/...` because the production domain is not chosen.

---

## 1. What we can and cannot say

Say:

- Samewave is an independent site. You type your top artists and songs (or read them from your own Wrapped screenshots, on your device, nothing uploaded), then wait.
- "Join once, wait, get an alert if a compatible listener joins."
- A match is anonymous: a 0-100 similarity score plus the artists, songs and genres in common. Nothing identifying is shown until both people agree.
- Free. Adults only (18+). No Spotify login. Not affiliated with Spotify.
- The pool is new. Many early users will wait, some for a long time, some forever.

Never say:

- That it finds your official Spotify Audio Twin. It does not and cannot.
- That anyone will get a match, or when.
- Any user count, match count, testimonial or "people are loving it" line that is not a real number the founder can show.
- Anything implying Spotify endorses, powers or knows about the site.

Naming: "Wrapped" and "Audio Twin" may appear descriptively in a sentence with the non-affiliation line. They never appear in the product name, logo, domain, handle or share card. No Spotify logo, no green circle mark, no screenshots of Spotify's own Wrapped artwork in our assets. Do not tag or @-mention Spotify's accounts.

---

## 2. Channel list, in priority order

### How rules were checked

- Prior research (docs/research/wrapped-and-communities.md, accessed 2026-12-02) could not fetch Reddit at all and relied on third-party summaries.
- Re-check on 2026-12-02 for this plan: reddit.com and old.reddit.com were again blocked from this environment, a public mirror returned 404, and web search returned no rules text for r/spotify, r/truespotify, r/lastfm or r/musicsuggestions.
- Result: **no subreddit rule is verified first-hand.** Every Reddit row below says so. The founder must open `https://www.reddit.com/r/<sub>/about/rules`, the sidebar and the pinned posts before writing to moderators or posting.
- Verified first-hand: Product Hunt launch guide (availability requirement, re-read 2026-12-02) and Hacker News Show HN rules (prior research, 2026-12-02).

"Rule status" values used below: **verified** (read on the official page, with date), **third-party** (a summary site said so; treat as a hint), **unverified** (nothing found).

### Priority 1: start here

| # | Channel | Why | Rule status | Route |
| --- | --- | --- | --- | --- |
| 1 | r/SideProject | Built for "I made this" posts. Audience is builders, not Wrapped fans, so it brings feedback more than matches. Good first post because it is the least likely to be removed. | Third-party: a guide and a rules-summary site say self-promotion is allowed if you say what you built and why (github.com/xFerdino/first-1000-users-guide; threadotter.com/subreddit-rules/sideproject; both read 2026-12-02 by prior research). Not confirmed on Reddit. Founder must check `https://www.reddit.com/r/SideProject/about/rules`. | Direct post, with developer disclosure, once the founder has read the rules. |
| 2 | TikTok | Wrapped reactions live here in early December. Short screen-recording videos fit the product. | Unverified (platform rules not fetched). Organic posts about your own free site are generally normal. Founder should skim the community guidelines on spam and misleading content. | Founder's own account. No Spotify logo, no Spotify artwork, no copyrighted audio the account has no right to use (use TikTok's own licensed sound library or voiceover only). |
| 3 | Instagram Reels | Same videos, second audience. Stories are where people post their Wrapped cards. | Unverified, same as TikTok. | Founder's own account. Same asset rules. |
| 4 | X | Press coverage on launch day said people want to find and contact their twins (HuffPost UK via Yahoo, 2026-12-02; Forbes headline only, 2026-12-02). X is where that conversation is searchable. | Unverified (platform rules not fetched). | Founder's own account. Replies only where the reply is on-topic and adds something; never reply-spam, never paste the same reply twice. |

### Priority 2: only with permission

| # | Channel | Why | Rule status | Route |
| --- | --- | --- | --- | --- |
| 5 | r/truespotify | Smaller Spotify community, likely more tolerant of tools than the main sub. | Third-party: a rules-summary site says to contact moderators before promotional posts (threadotter.com/subreddit-rules/truespotify, read 2026-12-02 by prior research). Not confirmed on Reddit. Founder must check `https://www.reddit.com/r/truespotify/about/rules`. | Moderator permission first (message in MARKETING_CONTENT.md). Post only after a clear yes. |
| 6 | r/spotify | Largest relevant audience, and the highest removal risk. | Unverified. Third-party summary found no clear position on promotion. A search snippet of a mirror suggested the sub ran a Wrapped megathread in 2024 and has a "Self Promo" flair; neither is confirmed and neither says tools are welcome. Founder must check `https://www.reddit.com/r/spotify/about/rules` and the pinned posts. | Moderator permission first. If mods point to a Wrapped megathread or a self-promo thread, post one comment there and nothing else. If no answer within 48 hours, treat as no. |
| 7 | r/lastfm | People who track listening carefully and already have ranked lists. Manual entry suits them because many do not use Wrapped at all. | Unverified: no data found in either research pass. Founder must check `https://www.reddit.com/r/lastfm/about/rules`. | Moderator permission first. |
| 8 | Artist communities (subreddits or Discords the founder already belongs to) | Best lever for cold start: people in one fandom share artists, so they are far more likely to match each other than random visitors are. | Unverified, and different for every community. Many fan subreddits ban self-promotion outright. | Moderator permission first, one community at a time, and only communities where the founder is a real member with history. Pick two or three, not twenty. |

### Priority 3: second half of week one

| # | Channel | Why | Rule status | Route |
| --- | --- | --- | --- | --- |
| 9 | Product Hunt | Durable listing and a feedback audience. Not a Wrapped audience, so do not expect it to fill the pool. | Verified, Product Hunt launch guide, re-read 2026-12-02: "We only feature products that are currently available"; waitlisted products are excluded unless immediate access is provided (https://help.producthunt.com/en/articles/9883485-product-hunt-launch-guide). Prior research adds: self-hunting is normal, ask for feedback and not upvotes. The 60-character tagline limit used in the content file is from the brief and was not confirmed on that page; check the submission form. | Founder self-posts. Needs a Product Hunt account, which only the founder may create or use. Never ask anyone for upvotes. |
| 10 | Hacker News (Show HN), optional | Technical audience may care about on-device screenshot reading and the consent model. | Verified by prior research, 2026-12-02 (https://news.ycombinator.com/showhn.html): must be something people can try, ideally without signup; no asking for upvotes; non-trivial. | Only if the product can be tried meaningfully without an account at that point. Samewave requires sign-in, so this is marginal. Skip unless a no-account demo is live in production. |
| 11 | r/webdev (Showoff Saturday), r/indiehackers, optional | Builder feedback only. | Third-party: guide says r/webdev allows project posts on Showoff Saturday only; summary says r/indiehackers wants a SHOW IH flair, one time (prior research, 2026-12-02). Not confirmed on Reddit. | Founder checks rules. First Saturday after today is 2026-12-05. Low priority: these readers will not improve match coverage. |

### Exclude list

Do not post in these unless the stated condition changes.

| Community | Reason | Status |
| --- | --- | --- |
| r/musicsuggestions | The sub is for asking for and giving music recommendations. A tool announcement is off-topic there regardless of the self-promotion rule. Prior research verdict: "likely excluded". | Unverified rules. Excluded by default. If the founder reads the rules and they explicitly welcome tools, ask moderators first; otherwise leave it alone. |
| r/InternetIsBeautiful | Third-party guide: free sites only and no sign-up wall. Samewave requires sign-in to do anything useful. | Third-party. Excluded. |
| r/Music, r/listentothis | Search results on 2026-12-02 quoted third-party copies of their rules as prohibiting self-promotion (r/Music: "strictly prohibited" outside stated exceptions; r/listentothis: "self promotion is not allowed"). | Third-party. Excluded. |
| r/spotifywrapped | Named in press; rules unverified. Not excluded for a known prohibition, but not approved either. | Unverified. Hold: founder reads the rules, asks moderators, and posts only on an explicit yes. |
| Any community whose rules prohibit promotion, or whose moderators say no or do not answer | A no is final. Silence is a no. | Applies everywhere. |
| Any community the founder is not already a member of, where the first contribution would be the launch post | That is drive-by promotion even where it is technically allowed. r/SideProject and Product Hunt are the exceptions because launch posts are their purpose. | Applies everywhere. |
| Replies under Spotify's own posts, and Spotify's community forum | Implies affiliation and reads as hijacking. | Excluded. |

---

## 3. Launch sequence

T is the hour the founder clears the gates and the production site is live. Pick T so the founder is awake and available for the following 12 hours. Day and hour of the week are the founder's call; there is no data here that favours one.

### Before T (preparation, nothing public)

- [ ] Gates in docs/spec/PRIVACY.md cleared and written down by the founder. Domain chosen. Replace `[DOMAIN]` everywhere.
- [ ] Founder reads the rules page, sidebar and pinned posts of every Reddit community in section 2 and fills in a dated note per community. Sends the moderator-permission messages (these may go out before T; they contain no link unless a moderator asks for one).
- [ ] Record the five videos from MARKETING_CONTENT.md using synthetic data only. Label match screens "example data" on screen.
- [ ] Open every UTM link from section 4 in a private window and confirm it loads and that a visit shows on /admin.
- [ ] Check sign-up capacity. Research notes that custom SMTP on Supabase starts at 30 auth emails per hour and Resend's free tier allows 100 emails per day and 3,000 per month. If those limits are still in place, email sign-ups and match alerts are the first things to break. Google sign-in does not use the auth email limit. Raise the limits or accept that posts must be spaced out.
- [ ] Report contact address exists and is monitored: `[CONTACT EMAIL]`.
- [ ] Founder creates a real Samewave profile with the founder's own real lists. One real profile. No test or synthetic profiles in the production pool.

### First 24 hours

| Time | Action | Notes |
| --- | --- | --- |
| T+0h | Final check of the live site on a phone: sign up, enter lists, reach the waiting room, open the card. | If anything fails, stop here. |
| T+0h30 | Post in r/SideProject (draft 1), if the founder has read the rules and they allow it. | First post goes where removal risk is lowest. Stay in the thread. |
| T+1h | X post 1. | Pin it. |
| T+1h to T+3h | Answer every r/SideProject comment personally. Fix copy that confuses people. | Do not post anywhere else during this window. One channel at a time makes the funnel readable. |
| T+3h | Read /admin. Check sign-ups against visits and profiles completed against sign-ups (thresholds in section 6). | If the sign-up or email step is failing, fix before the next post. |
| T+4h | TikTok video 1 and the same cut as an Instagram Reel. | Link in bio with the bio UTM link. |
| T+6h | If a moderator has approved by now: post in the first approved community (truespotify, lastfm or one artist community). If not, wait. | Never post on a pending request. |
| T+8h | X thread. | |
| T+10h | Read /admin again. Note match coverage and how many people reached the waiting room. | Expect coverage to be low on day one. |
| T+12h | TikTok/Reels video 2. | |
| T+12h to T+16h | Check reports and the contact inbox. Reply to comments. | |
| Overnight | Nothing scheduled. No automated posting. | |
| T+24h | Read /admin. Write down the day-one numbers in a private note: visits, sign-ups, profiles completed, waiting, matches, coverage, shares. | These are for the founder. Do not publish them unless they are real and the founder chooses to. |

### Days 2 to 7

| Day | Action |
| --- | --- |
| 2 | Second approved Reddit community if there is one, at least 12 hours after the first. Video 3. X post 2. Review reports. |
| 3 | Decision point on cold start (section 8): which taste cluster has the most profiles? Aim the next post at that cluster. Video 4. |
| 4 | Product Hunt launch, only if the site has been stable for 48 hours. Founder posts the maker comment and answers questions that day. X post 3. |
| 5 | Third approved Reddit community if there is one. Video 5. If 2026-12-05 falls in this week and the founder wants builder feedback, r/webdev Showoff Saturday after checking its rules. |
| 6 | No new channels. Reply to everything outstanding. Read the funnel for the week. |
| 7 | Week review: what was the first-match median, what was coverage, which channel brought people who completed a profile. Decide whether to keep posting, pause, or change the product. Update HANDOFF.md with anything that needs the founder. |

Limits that apply all week: at most one Reddit post per community, ever, unless a moderator invites another. At most two Reddit posts per day in total. No cross-posting the same text.

---

## 4. UTM table

Pattern: `https://[DOMAIN]/?utm_source=...&utm_medium=...&utm_campaign=...`

One row per post. If two posts go to the same community, add a new row with a new campaign value.

| Channel / post | Link |
| --- | --- |
| r/SideProject post | `https://[DOMAIN]/?utm_source=reddit&utm_medium=community&utm_campaign=sideproject_launch` |
| r/truespotify post | `https://[DOMAIN]/?utm_source=reddit&utm_medium=community&utm_campaign=truespotify_launch` |
| r/spotify megathread comment or approved post | `https://[DOMAIN]/?utm_source=reddit&utm_medium=community&utm_campaign=spotify_megathread` |
| r/lastfm post | `https://[DOMAIN]/?utm_source=reddit&utm_medium=community&utm_campaign=lastfm_launch` |
| Artist community post (one row per community, replace `[ARTIST]`) | `https://[DOMAIN]/?utm_source=reddit&utm_medium=community&utm_campaign=artist_[ARTIST]` |
| r/webdev Showoff Saturday (optional) | `https://[DOMAIN]/?utm_source=reddit&utm_medium=community&utm_campaign=webdev_showoff` |
| TikTok bio link | `https://[DOMAIN]/?utm_source=tiktok&utm_medium=social&utm_campaign=bio` |
| TikTok video 1 to 5 (if a per-video link is possible, replace `N`) | `https://[DOMAIN]/?utm_source=tiktok&utm_medium=video&utm_campaign=video_N` |
| Instagram bio link | `https://[DOMAIN]/?utm_source=instagram&utm_medium=social&utm_campaign=bio` |
| Instagram story link sticker | `https://[DOMAIN]/?utm_source=instagram&utm_medium=story&utm_campaign=launch_story` |
| X post 1 | `https://[DOMAIN]/?utm_source=x&utm_medium=social&utm_campaign=post_1` |
| X post 2 | `https://[DOMAIN]/?utm_source=x&utm_medium=social&utm_campaign=post_2` |
| X post 3 | `https://[DOMAIN]/?utm_source=x&utm_medium=social&utm_campaign=post_3` |
| X thread | `https://[DOMAIN]/?utm_source=x&utm_medium=social&utm_campaign=thread_1` |
| Product Hunt listing | `https://[DOMAIN]/?utm_source=producthunt&utm_medium=listing&utm_campaign=ph_launch` |
| Hacker News (optional) | `https://[DOMAIN]/?utm_source=hackernews&utm_medium=community&utm_campaign=show_hn` |
| In-app share card (already built, do not change) | `https://[DOMAIN]/?utm_source=share&utm_medium=card&utm_campaign=listener_card` |

Notes:

- Some communities dislike tracking parameters in links. If a moderator asks for a clean link, use the clean link and accept losing attribution.
- UTM values carry no personal data. Do not add user ids or anything identifying to a link.
- This plan does not assume /admin splits numbers by UTM source. If it does not, the practical attribution method is spacing: one channel per window of a few hours, and compare the before and after counts.

---

## 5. Visuals

All product visuals use synthetic data. Files are in `docs/screenshots/final/`. Each has a `-mobile` and `-desktop` version.

| Use | File | Note |
| --- | --- | --- |
| Reddit post image, Product Hunt gallery 1 | `01-landing-desktop.png` | The promise in one frame. |
| Product Hunt gallery 2, video "how it works" | `06-music-filled-mobile.png` | Typing lists. |
| Screenshot import explanation | `05-music-import-open-mobile.png` | Pair with the line "read on your device, never uploaded". |
| Honest waiting state | `07-waiting-searching-mobile.png` | Use this more than the match screen. It is what most early users will see. |
| A match appears | `08-waiting-found-mobile.png`, `09-match-new-mobile.png` | Always captioned "example data". Never presented as a real user's match. |
| Consent step | `10-match-pending-mobile.png`, `11-match-connected-mobile.png` | Shows that both sides choose what to share. |
| Share card | `14-card-desktop.png`, `14-card-mobile.png` | The 1080x1920 card itself is the best asset for Stories and Reels. |
| Safety and control | `12-report-dialog-mobile.png`, `15-settings-mobile.png`, `17-privacy-mobile.png` | For the privacy video and FAQ answers. |
| Do not use publicly | `16-admin-*.png` | Founder-only page. |

Rules for visuals:

- No Spotify logo, wordmark, green circle or Wrapped artwork in any frame. If a video shows someone reading from their Wrapped, show the Samewave import screen, not Spotify's app.
- Use only the founder's own lists or the synthetic screenshots. Never film a real user's match or profile.
- Vertical video at 1080x1920. Add captions; many people watch muted.
- End card on every video: "Independent. Not affiliated with Spotify. 18+."

---

## 6. Feedback loop

Source: the founder-only /admin page. It shows aggregate counts only: visits, sign-ups, profiles completed, reached waiting room, matches created, requests sent, requests accepted, card shares, hit the free limit, match coverage, median hours to first match.

Read it at T+3h, T+10h, T+24h, then once each morning for the week. Keep a dated private note of each reading.

The thresholds below are starting points chosen for this plan, not benchmarks from data. Adjust them after the first two days.

| Signal | Threshold | What to do |
| --- | --- | --- |
| Sign-ups / visits | Under 5% after 200 visits | The landing page is not making the case, or the audience is wrong. Re-read comments for the confusion, fix the first screen, and hold new posts until it is fixed. |
| Profiles completed / sign-ups | Under 50% | People are dropping at email verification or list entry. Check the auth email limit first, then check whether list entry is too long on mobile. |
| Reached waiting room / profiles completed | Under 90% | Likely a bug between saving the profile and the waiting room. Test on a phone. |
| Match coverage (share of waiting users with at least one match) | Under 10% once 100 people are waiting | Expected early, but do not widen further. Apply section 8: aim the next posts at the biggest taste cluster instead of new audiences. |
| Match coverage | Under 10% once 500 people are waiting | The matching threshold or the amount of list overlap required may be too strict for a pool this size. Review the score distribution in aggregate before changing anything, and say so in public replies if the rule changes. |
| Median hours to first match | Over 72 | Tell people plainly in replies and the FAQ that waits are running to days. Make sure the email alert opt-in is visible, because nobody will keep checking a site for three days. |
| Requests sent / matches created | Under 10% | People see a match and do not act. Check whether the match screen explains what a request shares and what it does not. |
| Requests accepted / requests sent | Under 20% | Recipients are not returning. Check that alert emails are going out and not landing in spam (research notes Resend may pause sending above a 4% bounce rate or 0.08% spam rate). |
| Card shares / waiting users | Under 3% | The card is not worth sharing as it is. Try another headline from MARKETING_CONTENT.md. |
| Hit the free limit | Any meaningful number in week one | No payment exists, so these people are simply stuck. The founder may turn on the temporary unlimited launch mode in server configuration. Do not build or hint at a checkout. |
| Sign-ups per hour | Near the auth email limit (30 per hour if unchanged) | Stop posting until it clears. A failed sign-up email in front of a new audience is worse than a late post. |
| Reports received | More than a handful per day, or any report naming a minor or a threat | Stop new posts. Work through section 7 before resuming. |

Qualitative loop: keep a plain list of every question and objection from comments. If the same question appears three times, the answer goes on the landing page or FAQ, not just in a reply.

---

## 7. Moderation and safety

There is no chat in the product, which removes the most common abuse route. What two connected people can see is the nickname and whatever each chose to share (optionally a social handle and full lists). Abuse can still happen through offensive nicknames, misleading handles, harassment after a handle is shared, and under-18 sign-ups.

### Owner and hours

The founder is the only moderator. During launch week, check the report queue and `[CONTACT EMAIL]` at least every 4 waking hours, and once before sleep. State realistic response times on the site; do not promise 24/7 cover.

### Response targets

| Report type | First action | Target |
| --- | --- | --- |
| Threat, sexual content, or anything involving a possible minor | Pause the reported account's discovery and pending requests while reviewing. Review the same day. | Within 4 waking hours of seeing it, same day at the latest. |
| Harassment after a connection | Confirm the reporter knows how to block and revoke sharing. Review the reported account's reports history. | 24 hours. |
| Offensive nickname or handle | Review. Ask the user to change it or remove it. | 24 to 48 hours. |
| Impersonation | See below. | 24 hours. |
| Spam or bulk requests | Check the request rate limits are holding. Review. | 48 hours. |
| Everything else | Acknowledge and review. | 72 hours. |

Principles, from docs/spec/PRIVACY.md: no automatic punitive action without human review. A reversible pause during review is not a punishment; a ban or deletion is, and needs the founder to have looked. Keep a private log of each report: date, type, action, date closed. Keep only the minimum needed for abuse handling and note the retention period in the privacy notice.

The founder tools for this are documented database procedures in OPERATIONS.md (review reports, remove an account, grant admin). There is no in-app moderation console yet.

### Blocks

Users can block and report from every match screen (`12-report-dialog-mobile.png`). A block is immediate and needs no founder action. Revoking sharing is immediate too, with the standing warning that what the other person already saw cannot be recalled. Repeat this in the FAQ and in replies whenever safety comes up.

### Under-18 reports

The site is 18+ by self-attestation. It does not verify age and must never claim to.

1. On any credible signal that an account belongs to someone under 18 (the user says so, a report with specifics, a nickname or handle that states an age): pause the account's discovery and pending requests immediately.
2. Review the same day. Do not ask for identity documents; the product is not set up to handle them.
3. If the signal holds up, or the user does not contest it, delete the account and its data through the normal deletion path. Revoke any sharing grants so connected users lose access to what was shared.
4. If the report involves an adult seeking contact with a minor, or any sexual content involving a minor: preserve what is legally required, do not investigate alone, and contact the appropriate authority and a lawyer. The correct reporting route for the founder's jurisdiction is an open item for LEGAL_CHECKLIST.md and HANDOFF.md; it is not settled in this plan.
5. Do not mention the reporter to the reported user.

### Impersonation

Nicknames and social handles are self-declared and unverified. The product should not suggest otherwise.

- If someone reports that an account uses their name or handle, or pretends to be an artist or public figure: pause the shared handle from view while reviewing, ask the reporter for a simple proof of control of the real handle (for example, a message sent from it), then remove the handle or the account if the report holds.
- Never confirm to a third party who is behind an account.
- People asking the founder to identify their official Audio Twin, or to tell them who an anonymous match is: the answer is always no. Samewave cannot do the first and will not do the second.

### Public comment moderation

On the founder's own posts: answer criticism plainly, correct factual errors once, do not argue. Remove nothing except spam and personal information. If someone posts another person's Wrapped details or tries to crowd-source the identity of a twin in the comments, ask them not to and report it to the platform if it continues.

---

## 8. Cold-start plan

The honest position: a match needs two people with overlapping lists in the pool. On day one the pool is nearly empty. Most early users will see the waiting screen, and some will never get a match. The plan is to raise the odds without pretending.

1. **Concentrate by taste, not by reach.** A hundred people from one fandom will match each other far more often than a thousand people with unrelated lists. After the r/SideProject post, the next Reddit posts should go to two or three artist or genre communities the founder really belongs to (with permission), not to the broadest audience available.
2. **Concentrate in time.** Run the main posts inside the same few days so the people who arrive overlap with each other while they still care. A slow drip over a month means each cohort has left before the next arrives.
3. **Follow the pool.** On day 3, look at which artists are most common among completed profiles, in aggregate only. Aim the next post and the next video at that cluster. Do not publish per-artist counts if they are small enough to point at individuals.
4. **Make waiting workable.** The email alert is what makes "join once, wait" real. Keep the opt-in clear at sign-up and mention it in every post. Someone who has to remember to come back will not.
5. **Let people bring their own overlap.** People tend to share taste with friends. The share card ("Who else had this year?") is the honest growth loop: a user posts it, a friend with similar lists joins, both have a better chance. Encourage it in the waiting room; do not gate anything behind it.
6. **Ask for full lists.** More artists and songs entered means more chances to overlap. Say so on the entry screen and in posts.
7. **Say the wait out loud.** Every post and video uses the line "join once, wait, get an alert if a compatible listener joins" and says the pool is new. People who were told to expect a wait complain less and come back more than people who were promised a twin.
8. **Consider unlimited launch mode.** With a small pool, the five-connection limit adds friction and no revenue, since payments do not exist. The founder may enable temporary unlimited mode for launch. This is the founder's decision.

What is off the table: synthetic or seeded profiles in the production pool, fake "someone just matched" activity, invented counts, lowering the match threshold quietly so that weak matches look strong, and telling anyone a match is coming.

The founder joining with a real profile and real lists is fine. It is one real listener.

---

## 9. What not to do

- No fake engagement: no bought or traded upvotes, no alternate accounts, no asking friends to upvote or to comment as if they were strangers, no vote rings on Reddit, Product Hunt or Hacker News.
- No fake traction: no invented user counts, match counts, testimonials, press quotes or "trending" claims. If a number is quoted, it is a real number from /admin and the founder chose to share it.
- No scraping identities: no collecting usernames, handles or Wrapped details from Reddit, TikTok, X or anywhere else. No attempt to work out who anyone's official Audio Twin is from the clues Spotify shows (city, age, star sign and so on).
- No mass DMs: no direct messages to people who posted their Wrapped, no reply-spam under Wrapped posts. A reply is fine only when it answers what the person actually asked.
- No automated posting: no schedulers posting to Reddit, no bots, no auto-replies. The founder posts by hand.
- No claim of finding the official twin: never "find your Audio Twin", never "meet your Spotify twin", in any copy, hashtag, video caption or alt text.
- No Spotify branding: no logo, green circle, Wrapped artwork, or "Wrapped"/"Audio Twin" in the name, handle, domain or card.
- No promise of a match, and no promised wait time.
- No posting where rules prohibit it, where moderators said no, or where moderators did not answer.
- No posting the same text in several communities.
- No paid ads, influencer payments or any spending without the founder's explicit decision.
- No payment, premium or checkout language. Premium is disabled and no payment exists.
- No collecting or showing anything about users in public replies. If someone asks "is my friend on there", the answer is that there is no search and no directory.
- No public launch before the founder has cleared the gates in docs/spec/PRIVACY.md.

---

## 10. Founder actions before anything goes out

1. Clear and record the launch gates (docs/spec/PRIVACY.md; legal and naming items).
2. Choose the domain and replace `[DOMAIN]` in both documents.
3. Read each Reddit community's rules, sidebar and pinned posts; record date and outcome per community.
4. Send moderator-permission messages; wait for explicit approval.
5. Record the videos with synthetic data.
6. Set up `[CONTACT EMAIL]` and confirm reports reach the founder.
7. Check email and sign-up limits against expected traffic.
8. Approve each draft individually, edit it into the founder's own voice, and publish it personally.

## Sources and dates

- Spotify Newsroom, Wrapped 2026 and Audio Twin, published 2026-12-02: https://newsroom.spotify.com/2026-12-02/wrapped-audio-twin/ and https://newsroom.spotify.com/2026-12-02/2026-wrapped-user-experience/ (read by prior research, 2026-12-02).
- Press on people wanting to find twins, 2026-12-02: https://uk.news.yahoo.com/spotify-wrappeds-feature-2026-given-145434269.html ; Forbes (headline only, page returned 403).
- Spotify terms and naming: https://www.spotify.com/us/legal/end-user-agreement/ (updated 2026-09-04), https://www.spotify.com/us/legal/user-guidelines/ , https://developer.spotify.com/policy , https://developer.spotify.com/documentation/design (read by prior research, 2026-12-02).
- Product Hunt launch guide: https://help.producthunt.com/en/articles/9883485-product-hunt-launch-guide (re-read 2026-12-02).
- Hacker News Show HN rules: https://news.ycombinator.com/showhn.html (prior research, 2026-12-02).
- Third-party subreddit summaries, not authoritative: https://www.threadotter.com/subreddit-rules/spotify (and /truespotify, /sideproject, /webdev, /indiehackers, /internetisbeautiful); https://github.com/xFerdino/first-1000-users-guide (prior research, 2026-12-02).
- Reddit rules pages: not reachable on 2026-12-02 from this environment. Canonical form: `https://www.reddit.com/r/<sub>/about/rules`.
- Email and sign-up limits: docs/research/infrastructure-and-legal.md (2026-12-02).
