import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Shell } from '../components/Shell';
import { PageHead } from '../components/ui';
import { LIMITS } from '../lib/contracts';
import { EMAIL_FEATURES } from '../lib/features';

export const OPERATOR = {
  name: 'Firas Ridene',
  country: 'Tunisia',
  email: 'firas.ridene@outlook.com',
};

const VERSION = '3 December 2026';

function Mail() {
  return <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>;
}

function Doc({ title, lede, children }: { title: string; lede: string; children: ReactNode }) {
  return (
    <Shell narrow>
      <PageHead kicker={`Effective ${VERSION}`} title={title} lede={lede} />
      <div className="prose">{children}</div>
    </Shell>
  );
}

export function Privacy() {
  return (
    <Doc title="Privacy notice" lede="What Samewave stores, why, who can see it, and how to remove it.">
      <h2>Who is responsible</h2>
      <p>
        Samewave is a personal side project run by {OPERATOR.name}, based in {OPERATOR.country}. For anything
        about your data, write to <Mail />. Samewave is an independent project and is not affiliated
        with, sponsored by or endorsed by Spotify.
      </p>

      <h2>What we store</h2>
      <ul>
        <li>
          <strong>Your sign-in details.</strong> When you continue with Google, Google tells us your email
          address, name and profile picture. We use the email address to recognise your account
          {EMAIL_FEATURES ? ' and, only if you switch alerts on, to tell you about a match or request' : ''}.
          Your Google name and picture are kept by the sign-in system and are never shown to other listeners.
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
          <strong>Matches, requests, connections, blocks and reports</strong> that involve you, and a record of
          the consent choices you make and when you made them.
        </li>
        <li>
          <strong>Technical records</strong> kept by our hosting providers to run and protect the service, such
          as IP addresses in security logs.
        </li>
        <li>
          <strong>Aggregate counts</strong> such as how many people signed up on a given day. These are totals
          with no identifier attached.
        </li>
      </ul>

      <h2>What we do not collect</h2>
      <ul>
        <li>
          <strong>Your screenshots.</strong> If you use the screenshot reader, the images are read inside your
          browser and discarded. They are not uploaded, and neither is the text found on them. Only the list you
          review and save is stored.
        </li>
        <li>No Spotify login, password, account data or listening history from any music service.</li>
        <li>No advertising trackers, third-party analytics, fingerprinting or cross-site cookies.</li>
        <li>No location, contacts, photos or payment details.</li>
        <li>Anything about another person that appears on a card you import is ignored and not kept.</li>
      </ul>

      <h2>How matching uses your list</h2>
      <p>
        If you switch discovery on, your list is compared automatically with other listeners' lists to produce
        a similarity score. Matching uses only the lists. It does not profile you in any other way and has no
        legal or similarly significant effect on you. You can switch discovery off at any time.
      </p>

      <h2>What other listeners can see</h2>
      <p>
        A match sees a score and the artists, songs and genres you have in common, never your name or email.
        They see your nickname or your handle only after both of you agree to connect, and only the items you
        chose. You can stop sharing with a connection at any time and it takes effect immediately.
      </p>

      <h2>Why we are allowed to do this</h2>
      <ul>
        <li>
          <strong>Your consent</strong>, given with a clear choice in the app, for matching
          {EMAIL_FEATURES ? ', email alerts' : ''} and sharing with a connection. You can withdraw it at any
          time in settings; this does not affect what happened before.
        </li>
        <li>
          <strong>Providing the service you asked for</strong>: keeping your account and your list.
        </li>
        <li>
          <strong>Keeping people safe and the service working</strong>: blocks, reports and security logs.
        </li>
      </ul>

      <h2>Who processes data for us</h2>
      <ul>
        <li>Supabase: database and sign-in. Your data is stored in Ireland (EU).</li>
        <li>Cloudflare: delivers the website and protects it from abuse.</li>
        <li>Google: only if you choose to sign in with Google.</li>
        <li>
          Your browser's push service (for example Google, Apple or Mozilla): only if you turn on match
          notifications. It receives an encrypted message with no personal details; we keep the device address it
          gives us until you turn notifications off or delete your account.
        </li>
        {EMAIL_FEATURES ? <li>Resend: sends sign-in codes and the alerts you opt into.</li> : null}
      </ul>
      <p>
        These providers act on our instructions under data processing agreements. Some of them are based in the
        United States or may handle data there; such transfers rely on the EU standard contractual clauses or
        the EU-US Data Privacy Framework. We do not sell personal data and do not share it for advertising.
      </p>

      <h2>How long we keep it</h2>
      <ul>
        <li>Your account, list and connections: until you delete your account.</li>
        <li>Unanswered requests lapse after {LIMITS.requestExpiryDays} days.</li>
        {EMAIL_FEATURES ? <li>Queued emails and delivery records: 30 days.</li> : null}
        <li>Reports, and the minimum needed to keep a block in place: 12 months, then deleted or anonymised.</li>
        <li>Hosting security logs: as set by the provider, usually a few days to a few weeks.</li>
      </ul>

      <h2>Your rights</h2>
      <p>
        In <Link to="/settings">settings</Link> you can download your data, pause discovery
        {EMAIL_FEATURES ? ', switch off emails' : ''}, remove your handle and delete your account. Deleting is
        immediate and removes your profile, list, matches and everything you shared.
      </p>
      <p>
        You can also ask us to give you a copy of your data, correct it, delete it, restrict or object to its
        use, or move it elsewhere, and you can withdraw consent. Write to <Mail />; we answer within one month.
        If you are unhappy with our answer you can complain to the data protection authority where you live. In
        Tunisia this is the Instance Nationale de Protection des Données Personnelles (INPDP); in the EU it is
        your national supervisory authority.
      </p>

      <h2>Cookies and storage</h2>
      <p>
        Samewave keeps your sign-in session and a few preferences in your browser's storage so that you stay
        signed in. It sets no advertising or tracking cookies, so there is nothing to accept or refuse.
      </p>

      <h2>Age</h2>
      <p>Samewave is for adults aged 18 or over. Accounts found to belong to a minor are removed.</p>

      <h2>Changes</h2>
      <p>
        If this notice changes in a way that matters, we will tell you in the app and, where the law requires
        it, ask for your consent again. Version of {VERSION}.
      </p>
    </Doc>
  );
}

export function Terms() {
  return (
    <Doc title="Terms of use" lede="The agreement between you and Samewave, in plain words.">
      <h2>Who we are</h2>
      <p>
        Samewave is a personal side project made by {OPERATOR.name}, based in {OPERATOR.country}. Contact:{' '}
        <Mail />.
      </p>

      <h2>The service</h2>
      <p>
        Samewave compares the music lists that people enter and tells two listeners when their lists are
        similar. It is free. It is independent and is not affiliated with, sponsored by or endorsed by Spotify.
        It does not identify, and does not claim to identify, anyone that a music service has paired you with.
        Spotify and Wrapped are trademarks of Spotify AB, mentioned only to describe where your lists can come
        from.
      </p>

      <h2>Who can use it</h2>
      <p>
        You must be 18 or older and use one account, for yourself. By creating an account you accept these
        terms and confirm what you tell us about your age.
      </p>

      <h2>Your list</h2>
      <p>
        Enter your own listening only. If you use the screenshot reader, use your own images and do not enter
        details about other people. You keep any rights you have in what you enter and you allow us to store
        and compare it for as long as your account exists. A similarity score is an estimate from what both
        people entered; it is not a fact about either of you.
      </p>

      <h2>How to behave</h2>
      <ul>
        <li>No harassment, threats, hate, unwanted sexual content or spam.</li>
        <li>Do not pretend to be someone else or try to work out who an anonymous match is.</li>
        <li>Keep what a connection shares with you private.</li>
        <li>Do not scrape, automate, overload or interfere with the service.</li>
      </ul>
      <p>
        You can block or report any match. We review reports and may hide content or suspend or remove an
        account that breaks these rules or puts others at risk. If we act against your account you can ask us
        to look again by writing to <Mail />.
      </p>

      <h2>Connections</h2>
      <p>
        Connections are free and unlimited, and there is nothing to buy. We may add fair-use limits if needed
        to stop spam, and will say so in the app first. Donations are optional, give you nothing extra in the
        app, and are not refundable.
      </p>

      <h2>Meeting people</h2>
      <p>
        We do not verify who anyone is. Take the care you would with any stranger online: share little at
        first, move to other platforms only when you are comfortable, meet in public if you ever meet, and
        never send money. What happens between you and another listener outside Samewave is your own
        responsibility.
      </p>

      <h2>Availability and liability</h2>
      <p>
        We work to keep Samewave running and your data safe, but we cannot promise that you will find a match
        or that the service will always be available or free of errors. We may change or stop the service; if
        we stop it we will tell you in advance where we can and give you time to download your data.
      </p>
      <p>
        We are responsible for harm we cause through our own fault where the law makes us responsible.
        Otherwise, as far as the law allows, we are not liable for indirect losses or for what other listeners
        do. Nothing in these terms limits rights you have as a consumer that cannot be limited by contract.
      </p>

      <h2>Ending</h2>
      <p>
        You can delete your account at any time in <Link to="/settings">settings</Link>. We may close an
        account that seriously or repeatedly breaks these terms. How data is handled is set out in the{' '}
        <Link to="/privacy">privacy notice</Link>.
      </p>

      <h2>Changes</h2>
      <p>
        If we change these terms in a way that matters, we will tell you in the app before the change takes
        effect. If you do not agree you can delete your account.
      </p>

      <h2>Law and disputes</h2>
      <p>
        These terms are governed by Tunisian law. Please write to us first and we will try to settle any
        disagreement amicably. Failing that, the competent Tunisian courts decide. If you live in the European
        Union or another country whose consumer law protects you, you keep that protection and may also go to
        the courts where you live.
      </p>

      <p>Version of {VERSION}.</p>
    </Doc>
  );
}
