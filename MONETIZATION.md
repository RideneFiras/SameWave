# Monetisation plan

Nothing is for sale and no payment code exists. This is a plan to decide from real usage, not a commitment.

## What exists today

- Every account has 5 free connections. One is used when another listener accepts a request you sent. Pending requests hold one and release it on decline, withdrawal or expiry (7 days). Accepting incoming requests is always free.
- `premium_enabled` is `false` and nothing reads it yet. `unlimited_launch_mode` removes the limit for everyone; only the founder can switch it (SQL), and it is off.
- The funnel counts how many people hit the limit (`quota_reached`).
- When the limit is reached the app says so plainly, says nothing can be bought, and reminds the user that incoming requests still work.

## Decide from data, after launch

Do not build payments until all of these are true:

| Signal | Why it matters | Where to read it |
| --- | --- | --- |
| Match coverage is healthy (a clear majority of searchable profiles have a match) | Selling connections into an empty pool is selling nothing | `/admin` |
| A meaningful share of active users hit the limit (suggested bar: 5% of profiles with a match) | Otherwise the limit is not the constraint | `/admin`: hit the free limit / matches |
| Acceptance rate is decent (suggested bar: one in three requests) | If requests mostly go unanswered, more requests are not worth paying for | `/admin` |
| People ask for it unprompted | Strongest signal | Feedback inbox |

If coverage is low, the right move is the opposite of charging: consider `unlimited_launch_mode` for a limited, announced period so that every possible connection happens.

## Options, in order of preference

1. **Connection packs** (one-off, for example 10 more connections). Simple to explain, no subscription to cancel, fits a seasonal product.
2. **Season pass** (unlimited connections until a fixed date). Fits the yearly rhythm.
3. **Subscription.** Poor fit: usage is concentrated in a few weeks of the year.

Not acceptable under any option: paying to see who someone is without their consent, paying to rank higher, paying to bypass a block, selling or sharing data, advertising based on music taste.

## Gates before any payment code

1. **Legal** (LEGAL_CHECKLIST.md): terms of sale, refund and withdrawal rights for digital services, tax registration and invoicing, consumer law in the countries served.
2. **Provider:** Stripe does not list Tunisia as a supported country (checked 2026-12-02, https://stripe.com/global). The founder needs to choose and be approved by a provider that supports the operating entity (candidates to evaluate: a merchant of record such as Paddle or Lemon Squeezy, which also handles VAT; or a company in a Stripe-supported country). No account has been created.
3. **Product:** checkout on the provider's hosted page only; entitlements changed only by a verified server-side webhook; refunds reverse them; the free allowance stays.
4. **Explicit founder approval** for the provider, the price and the launch of payments.

## Costs to cover

At the free tiers the running cost is the domain. The first paid steps are likely Supabase Pro (backups, no pausing) and a larger email plan, so the realistic first target is covering those two bills, not profit. Check current prices before deciding.
