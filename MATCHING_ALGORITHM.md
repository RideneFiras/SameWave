# Matching algorithm (v1)

A score is an estimate of how alike two entered lists are. It is not a statement about the people, and it has nothing to do with any pairing a music service makes.

The reference implementation is `src/lib/matching.ts`. The production implementation is SQL (`app_private.compute_match`). Both must produce identical results for the shared fixtures in `tests/fixtures/` (`npm test` checks TypeScript, `npm run test:integration` checks SQL).

## Inputs

Per listener: up to 20 ranked artists, 20 ranked songs (title + artist), 10 ranked genres. Minutes listened are never used.

## Normalisation

Two entries are the same when their keys are equal.

1. Unicode NFKD, strip combining marks (Beyoncé = Beyonce), lowercase.
2. Unify quote and dash variants, collapse whitespace.
3. Remove all spaces for the comparison key ("Lil Peep" = "LilPeep"), because the screenshot reader sometimes drops or adds one.
4. Songs: strip "(feat. X)", "ft. X", "with X" from the title; take the first credited artist; key = title key + separator + artist key. A song matches only when both title and primary artist match, so two different songs with the same name are not confused.

Duplicates inside one list are dropped (first position wins).

## Per-category similarity

Rank-weighted Jaccard. Rank r has weight `1 / log2(r + 1)`: rank 1 = 1.00, rank 2 = 0.63, rank 5 = 0.39, rank 10 = 0.29.

Both lists are cut to the same depth (the shorter list's length), so someone who entered 20 artists is not penalised against someone who entered 5. Then:

```
similarity = sum over shared keys of min(weight in A, weight in B)
           / sum over all keys   of max(weight in A, weight in B)     (0 if absent)
```

Sharing a number one counts for much more than sharing a number five, and the same artist at rank 1 for one person and rank 5 for the other counts as the lower of the two weights.

A category is comparable only when both listeners have at least 3 entries in it.

## Score

```
score = 100 x weighted mean of comparable categories
weights: artists 0.45, songs 0.40, genres 0.15   (renormalised over the comparable ones)
```

Guards:

- A listener is searchable with at least 5 artists or 5 songs.
- A pair needs at least 3 shared artists + songs in total. Otherwise there is no match at all (not a low score), so genre overlap alone never creates one.
- If only one of artists/songs is comparable, the score is capped at 80 and the match says so.
- Rounded to an integer. Ties are ordered by score, then age, then id.

Each match stores what was shared per category, the per-category similarity, the compared depths, the cap flag and `algorithm_version = 'v1'`, so a score can always be explained on the match screen and recomputed later.

## Thresholds

| | Value | Effect |
| --- | --- | --- |
| Dashboard | 35 | Match is shown to both |
| Alert | 60 | In-app notification, and one email if opted in |

The specification suggested 70/85 as a starting point "to be calibrated". On the synthetic fixtures those values were too strict for five-item lists, which is what most people will enter:

| Fixture pair | What it represents | Score |
| --- | --- | --- |
| identical | same lists | 100 |
| close | 4 of 5 artists and 4 of 5 songs shared, small rank changes | 67 |
| similar | 3 of 5 artists, 2 of 5 songs, mixed order | 37 |
| weak | one or two overlaps | 11 |
| dissimilar | fewer than 3 shared items | no match |
| artists only | identical artists, no songs entered | 80 (capped) |

At 70/85 a "close" pair would not even be shown and nothing short of near-identical lists would alert. 35/60 shows "similar" and better, and alerts on "close" and better. These are settings in `app_private.config`, not code. **They were tuned on invented data.** Revisit them after launch using the real score distribution (the only place to read it is the database: `select width_bucket(score, 0, 100, 10), count(*) from public.matches group by 1 order by 1;`).

## How it runs at scale

Never all pairs. When a list is saved, a job is queued and run for that user: candidates are other searchable, discoverable, unblocked listeners sharing at least 3 artist/song keys, found through an index on `(kind, key)`, at most 200 per run with a cursor for the rest. Each pair is one canonical row. Matches that no longer qualify after an edit are marked stale. A cron job every five minutes drains anything left.

## Known limits

- Exact-key matching: "The Beatles" and "Beatles", or a typo, do not match. Mitigated by review after import; fuzzy matching was left out deliberately to avoid false matches.
- Song matching needs the artist. Songs imported from a summary card have no artist and are not saved until the user adds it.
- Five-item lists make scores coarse: one more shared artist moves the score by 10 or more.
- Popular artists create many weak overlaps. The 3-shared-items floor and rank weighting limit this; an inverse-popularity weight is the obvious v2 once there is real data.
- Genres are free text and inconsistent between people, hence the low weight.
