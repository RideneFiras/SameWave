import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Shell } from '../components/Shell';
import { Notice, PageHead } from '../components/ui';
import { LIMITS } from '../lib/contracts';

const CONTACT = import.meta.env.VITE_CONTACT_EMAIL || '[CONTACT EMAIL]';

function Doc({ title, lede, children }: { title: string; lede: string; children: ReactNode }) {
  return (
    <Shell narrow>
      <PageHead kicker="Draft · not yet in force" title={title} lede={lede} />
      <Notice tone="warn" title="Draft for review">
        This text describes how the product works today. It has not been reviewed by a lawyer, and items in
        [BRACKETS] are still to be completed by the operator before launch.
      </Notice>
      <div className="prose">{children}</div>
    </Shell>
  );
}

export function Privacy() {
  return (
    <Doc
      title="Privacy notice."
      lede="What Samewave stores, why, who can see it, and how to remove it."
    >
      <h2>Who is responsible</h2>
      <p>
        Samewave is operated by [OPERATOR NAME], [ADDRESS, COUNTRY]. Contact: {CONTACT}. Samewave is an
        independent project and is not affiliated with, sponsored by or endorsed by Spotify.
      </p>

      <h2>What we store</h2>
      <ul>
        <li>
          <strong>Your sign-in email.</strong> Used to sign you in and, only if you switch alerts on, to tell
          you about a match or request. Never shown to other listeners.
        </li>
        <li>
          <strong>Your nickname and your confirmation that you are 18 or older.</strong>
        </li>
        <li>
          <strong>The music list you enter</strong>: top artists, songs, genres and, optionally, minutes
          listened. Minutes are shown only to you and are not used for matching.
        </li>
        <li>
          <strong>A social handle</strong>, if you add one. Stored privately and shown only to connections you
          choose.
        </li>
        <li>
          <strong>Matches, requests, connections, blocks and reports</strong> that involve you, and a record
          of the consent choices you make and when.
        </li>
        <li>
          <strong>Aggregate counts</strong> such as how many people signed up today. These are totals with no
          identifier attached.
        </li>
      </ul>

      <h2>What we do not collect</h2>
      <ul>
        <li>
          <strong>Your screenshots.</strong> If you use the screenshot reader, the images are read inside your
          browser and discarded. They are not uploaded, and neither is the raw text found on them. Only the
          list you review and save is stored.
        </li>
        <li>No Spotify login, password, account data or listening history from any music service.</li>
        <li>No advertising trackers, third-party analytics, fingerprinting or cross-site cookies.</li>
        <li>No location, contacts, photos or payment details.</li>
        <li>Anything about another person that appears on a card you import is ignored and not kept.</li>
      </ul>

      <h2>How matching uses your list</h2>
      <p>
        If you switch discovery on, your list is compared automatically with other listeners' lists to produce
        a similarity score. Matching is based only on the lists; it does not profile you in any other way and
        has no legal or similarly significant effect. You can switch discovery off at any time.
      </p>

      <h2>What other listeners can see</h2>
      <p>
        A match sees a score and the artists, songs and genres you have in common. They see your nickname,
        your handle or your full list only after both of you agree to connect, and only the items you chose.
        You can stop sharing with a connection at any time; it takes effect immediately.
      </p>

      <h2>Why we are allowed to do this</h2>
      <p>
        We rely on your consent for matching, for sharing with a connection and for email alerts, and on the
        need to provide the service you asked for when we store your account and list. Safety records such as
        blocks and reports are kept on the basis of a legitimate interest in protecting users. [CONFIRM LEGAL
        BASES AND ANY LOCAL REGISTRATION WITH COUNSEL.]
      </p>

      <h2>Who processes data for us</h2>
      <ul>
        <li>Supabase: database and sign-in, hosted in [EU REGION].</li>
        <li>Cloudflare: delivers the website.</li>
        <li>[EMAIL PROVIDER, e.g. Resend]: sends sign-in codes and the alerts you opt into.</li>
      </ul>
      <p>
        We do not sell personal data or share it for advertising. [DESCRIBE INTERNATIONAL TRANSFERS AND
        SAFEGUARDS.]
      </p>

      <h2>How long we keep it</h2>
      <ul>
        <li>Your account and list: until you delete your account.</li>
        <li>Unanswered requests lapse after {LIMITS.requestExpiryDays} days.</li>
        <li>Queued emails and delivery records: [30] days.</li>
        <li>Reports and the minimum needed to honour blocks: [12] months, then deleted or anonymised.</li>
      </ul>

      <h2>Your choices and rights</h2>
      <p>
        In <Link to="/settings">settings</Link> you can download your data, pause discovery, switch off
        emails, remove your handle and delete your account. Deleting is immediate and removes your profile,
        list, matches and everything you shared. You may also ask us for access, correction, deletion,
        restriction or portability, object to processing, withdraw consent, and complain to your data
        protection authority. Write to {CONTACT}.
      </p>

      <h2>Age</h2>
      <p>Samewave is for adults aged 18 or over. Accounts found to belong to minors are removed.</p>

      <h2>Changes</h2>
      <p>If this notice changes in a way that matters, we will ask you again before relying on it. Version: [DATE].</p>
    </Doc>
  );
}

export function Terms() {
  return (
    <Doc title="Terms of use." lede="The short agreement between you and Samewave.">
      <h2>The service</h2>
      <p>
        Samewave compares the music lists that people enter and tells two listeners when their lists are
        similar. It is provided by [OPERATOR NAME]. It is independent and is not affiliated with, sponsored by
        or endorsed by Spotify. It does not identify, and does not claim to identify, anyone that a music
        service has paired you with.
      </p>

      <h2>Who can use it</h2>
      <p>You must be 18 or older and use one account for yourself.</p>

      <h2>Your list</h2>
      <p>
        Enter your own listening only. If you use the screenshot reader, use your own exports and do not
        upload or enter details about other people. A similarity score is an estimate from what both people
        typed; it is not a fact about either of you.
      </p>

      <h2>How to behave</h2>
      <ul>
        <li>No harassment, threats, hate, sexual content sent without invitation, or spam.</li>
        <li>Do not pretend to be someone else or try to work out who an anonymous match is.</li>
        <li>Keep what a connection shares with you private.</li>
        <li>Do not scrape, automate or interfere with the service.</li>
      </ul>
      <p>
        You can block or report any match. We may suspend or remove accounts that break these rules or put
        others at risk.
      </p>

      <h2>Connections</h2>
      <p>
        Each account can make {LIMITS.freeConnections} connections for free. A connection is used when another
        listener accepts a request you sent; accepting a request is free. There is nothing to buy at present.
        If paid options are introduced, they will be offered separately with their own terms.
      </p>

      <h2>Meeting people</h2>
      <p>
        We do not verify who anyone is. Take the care you would with any stranger online: share little at
        first, move to other platforms only when comfortable, and never send money.
      </p>

      <h2>No guarantees</h2>
      <p>
        The service is provided as it is. We do not promise that you will find a match, or that it will always
        be available. [LIABILITY, GOVERNING LAW AND DISPUTE TERMS TO BE COMPLETED WITH COUNSEL.]
      </p>

      <h2>Leaving</h2>
      <p>
        You can delete your account at any time in <Link to="/settings">settings</Link>. How data is handled is
        set out in the <Link to="/privacy">privacy notice</Link>.
      </p>

      <h2>Contact</h2>
      <p>{CONTACT}. Version: [DATE].</p>
    </Doc>
  );
}
