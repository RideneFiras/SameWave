import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Shell } from '../components/Shell';
import {
  Button,
  ErrorState,
  LinkButton,
  Loading,
  Notice,
  PageHead,
  Toggle,
} from '../components/ui';
import { useApp, useLoad } from '../state/AppContext';

const PUBLIC_HOST = 'getsamewave.pages.dev';
const PLATFORMS = [
  ['x', 'X'],
  ['instagram', 'Instagram Story'],
  ['tiktok', 'TikTok'],
  ['whatsapp', 'WhatsApp'],
  ['share', 'Other'],
] as const;
type Platform = (typeof PLATFORMS)[number][0];
const PLATFORM_KEY = 'samewave.share-platform';

function initialPlatform(): Platform {
  try {
    const saved = localStorage.getItem(PLATFORM_KEY);
    return PLATFORMS.find(([id]) => id === saved)?.[0] ?? 'share';
  } catch {
    return 'share';
  }
}

function shorten(value: string, limit: number) {
  return value.length <= limit
    ? value
    : limit > 0
      ? `${value.slice(0, limit - 1).trimEnd()}\u2026`
      : '';
}

const W = 1080;
const H = 1920;
const INK = '#121212';
const LIME = '#c7ff42';
const LAVENDER = '#b7a1ff';
const ORANGE = '#ff784e';
const MUTE = '#b3b3b3';
const DISPLAY = 'Satoshi, Arial, sans-serif';
const TEXT = "'General Sans', Arial, sans-serif";

function record(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  colour: string,
  other = false,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(0, 0, 235, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#12121240';
  ctx.lineWidth = 2;
  for (let r = 210; r >= 105; r -= 18) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(0, 0, 76, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 6;
  ctx.beginPath();
  if (other) {
    ctx.moveTo(-24, -24);
    ctx.lineTo(24, 24);
    ctx.moveTo(24, -24);
    ctx.lineTo(-24, 24);
  } else {
    ctx.moveTo(-32, 0);
    ctx.lineTo(32, 0);
    ctx.moveTo(0, -32);
    ctx.lineTo(0, 32);
  }
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

async function loadCardFonts() {
  await Promise.all(
    [`900 100px ${DISPLAY}`, `800 64px ${DISPLAY}`, `400 30px ${TEXT}`, `600 40px ${TEXT}`].map(
      (f) => document.fonts.load(f),
    ),
  );
}

/** Draws text no wider than maxWidth by stepping the size down. */
function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  font: (px: number) => string,
) {
  let px = size;
  ctx.font = font(px);
  while (ctx.measureText(text).width > maxWidth && px > size * 0.45) {
    px -= 2;
    ctx.font = font(px);
  }
  let shown = text;
  while (ctx.measureText(shown).width > maxWidth && shown.length > 4)
    shown = `${shown.slice(0, -2).trimEnd()}…`;
  ctx.fillText(shown, x, y);
}

function meetingPoint(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.15);
  ctx.fillStyle = ORANGE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let i = 0; i < 16; i += 1) {
    const angle = (i * Math.PI) / 8;
    const r = i % 2 ? 28 : 64;
    if (i === 0) ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
    else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// The renderer receives music evidence only, never a connection or identity grant.
type MatchStory = { score: number; artists: string[] };

function drawMatch(canvas: HTMLCanvasElement, story: MatchStory, host: string) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = LIME;
  ctx.font = `900 56px ${DISPLAY}`;
  ctx.fillText('samewave', 80, 144);
  ctx.fillStyle = '#fff';
  ['I found my', 'music twin'].forEach((line, i) =>
    fitText(ctx, line, 72, 340 + i * 146, W - 144, 148, (px) => `900 ${px}px ${DISPLAY}`),
  );

  record(ctx, 338, 820, LIME);
  record(ctx, 742, 788, LAVENDER, true);
  meetingPoint(ctx, 540, 804);

  ctx.fillStyle = LIME;
  fitText(ctx, `${story.score}%`, 72, 1256, W - 144, 244, (px) => `900 ${px}px ${DISPLAY}`);
  ctx.fillStyle = '#fff';
  ctx.font = `800 64px ${DISPLAY}`;
  ctx.fillText('same soundtrack', 80, 1340);

  if (story.artists.length) {
    const words = `We both have ${story.artists.slice(0, 3).join(', ')} on repeat`.split(/\s+/);
    let lines: string[] = [];
    let size = 52;
    // Fit long artist names without encroaching on the story footer.
    do {
      ctx.font = `500 ${size}px ${TEXT}`;
      lines = [''];
      for (const word of words) {
        const last = lines.length - 1;
        const next = `${lines[last]} ${word}`.trim();
        if (lines[last] && ctx.measureText(next).width > W - 160) lines.push(word);
        else lines[last] = next;
      }
      if (lines.length <= 3 || size <= 28) break;
      size -= 2;
    } while (size >= 28);
    ctx.fillStyle = '#fff';
    lines
      .slice(0, 3)
      .forEach((line, i) =>
        fitText(
          ctx,
          i === 2 ? lines.slice(2).join(' ') : line,
          80,
          1464 + i * 72,
          W - 160,
          size,
          (px) => `500 ${px}px ${TEXT}`,
        ),
      );
  }

  ctx.fillStyle = '#fff';
  ctx.font = `600 34px ${TEXT}`;
  ctx.fillText('#samewavematch', 80, 1656);
  ctx.fillStyle = ORANGE;
  ctx.fillRect(0, 1712, W, H - 1712);
  ctx.fillStyle = INK;
  fitText(ctx, 'Find yours on samewave', 80, 1792, W - 160, 64, (px) => `900 ${px}px ${DISPLAY}`);
  fitText(ctx, host, 80, 1856, W - 160, 38, (px) => `600 ${px}px ${TEXT}`);
}

function draw(canvas: HTMLCanvasElement, artists: string[], host: string, story?: MatchStory) {
  if (story) return drawMatch(canvas, story, host);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.font = `900 56px ${DISPLAY}`;
  ctx.fillText('samewave', 80, 144);
  ctx.font = `500 26px ${TEXT}`;
  ctx.fillStyle = MUTE;
  ctx.textAlign = 'right';
  ctx.fillText('LISTENER CARD', W - 80, 140);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ["I'm looking for", 'my music twin'].forEach((line, i) =>
    fitText(ctx, line, 72, 344 + i * 130, W - 144, 122, (px) => `900 ${px}px ${DISPLAY}`),
  );

  record(ctx, 320, 770, LIME);
  record(ctx, 754, 732, LAVENDER, true);
  meetingPoint(ctx, 548, 754);

  if (artists.length) {
    ctx.fillStyle = MUTE;
    ctx.font = `500 28px ${TEXT}`;
    ctx.fillText('My top 3:', 80, 1080);
    artists.slice(0, 3).forEach((name, i) => {
      const y = 1190 + i * 96;
      ctx.fillStyle = MUTE;
      ctx.font = `500 28px ${TEXT}`;
      ctx.fillText(`0${i + 1}`, 80, y);
      ctx.fillStyle = '#fff';
      fitText(ctx, name, 158, y, W - 238, 58, (px) => `800 ${px}px ${DISPLAY}`);
    });
  } else {
    ctx.fillStyle = '#fff';
    ctx.font = `600 48px ${TEXT}`;
    ['I added my year in music.', 'Now waiting for the listener', 'who had the same one.'].forEach(
      (line, i) => ctx.fillText(line, 80, 1200 + i * 72),
    );
  }
  ctx.fillStyle = '#fff';
  ctx.font = `600 34px ${TEXT}`;
  ctx.fillText('#samewavematch', 80, 1656);
  ctx.fillStyle = ORANGE;
  ctx.fillRect(0, 1712, W, H - 1712);
  ctx.fillStyle = INK;
  ctx.font = `800 50px ${DISPLAY}`;
  ctx.fillText('Find yours at', 80, 1792);
  fitText(ctx, host, 80, 1848, W - 160, 30, (px) => `600 ${px}px ${TEXT}`);
  ctx.font = `400 24px ${TEXT}`;
  ctx.fillText('Independent. Not affiliated with Spotify.', 80, 1896);
}

export default function Card() {
  const [params] = useSearchParams();
  const matchId = params.get('match');
  return matchId !== null ? <MatchCard key={matchId} matchId={matchId} /> : <CardEditor />;
}

function MatchCard({ matchId }: { matchId: string }) {
  const data = useLoad((backend) => backend.listMatches());
  if (data.status === 'loading')
    return (
      <Shell>
        <Loading label="Loading your match story" />
      </Shell>
    );
  if (data.status === 'error')
    return (
      <Shell>
        <ErrorState code={data.code} retry={data.retry} />
      </Shell>
    );
  const match = data.data.find((item) => item.matchId === matchId);
  if (!match)
    return (
      <Shell narrow>
        <Notice title="This match is no longer available." role="status">
          Open an available match to share its music and score.
        </Notice>
        <LinkButton to="/waiting" variant="ghost">
          Back to search
        </LinkButton>
      </Shell>
    );
  return (
    <CardEditor
      matchId={matchId}
      story={{ score: match.score, artists: match.evidence.artists.shared.slice(0, 3) }}
    />
  );
}

function CardEditor({ story, matchId }: { story?: MatchStory; matchId?: string }) {
  const { backend, me } = useApp();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [showArtists, setShowArtists] = useState(true);
  const [platform, setPlatform] = useState<Platform>(initialPlatform);
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [image, setImage] = useState<{ key: string; blob: Blob | null } | null>(null);

  const artists = useMemo(
    () => (showArtists ? (me?.music.artists ?? []).slice(0, 3).map((a) => a.name) : []),
    [me, showArtists],
  );
  const link = `https://${PUBLIC_HOST}/?utm_source=${platform}&utm_medium=story&utm_campaign=${story ? 'match_card' : 'looking_card'}`;
  const socialVideo = platform === 'instagram' || platform === 'tiktok';
  const tags = socialVideo
    ? '#samewavematch #spotifywrapped #musictwin #wrapped2026'
    : `#samewavematch #SpotifyWrapped ${story ? '#musictwin' : '#audiotwin'}`;
  const intro = story
    ? `Found my music twin on Samewave: ${story.score}% same soundtrack.`
    : "I'm looking for my music twin.";
  const detail = story
    ? story.artists.length
      ? ` We both have ${story.artists[0]} on repeat.`
      : ''
    : artists.length
      ? ` My top 3: ${artists.join(', ')}.`
      : '';
  // X includes the full tagged URL in its character budget, even though the intent sends it separately.
  const suffix = ` ${story ? 'Find yours' : 'Find me'} ${tags}`;
  const body =
    platform === 'x'
      ? `${intro}${shorten(detail, Math.max(0, 239 - intro.length - suffix.length - link.length - 1))}${suffix}`
      : `${intro}${detail}${socialVideo ? '\n' : ' '}${story ? 'Find yours' : 'Find me'} ${tags}`;
  const text = `${body}\n${link}`;
  const externalUrl =
    platform === 'x'
      ? `https://x.com/intent/post?${new URLSearchParams({ text: body, url: link })}`
      : `https://wa.me/?${new URLSearchParams({ text })}`;
  const howTo = {
    x: 'X: we open the post and save the image; tap the photo icon in X to attach it.',
    instagram: 'Instagram: download, add to your story, add a Link sticker with the address.',
    tiktok: 'TikTok: download, post as a photo, paste the caption.',
    whatsapp: 'WhatsApp: we open the message and save the image; attach it in the chat.',
    share: 'Share the image and caption, or copy the caption to post anywhere.',
  }[platform];

  function choosePlatform(next: Platform) {
    setPlatform(next);
    setNote(null);
    try {
      localStorage.setItem(PLATFORM_KEY, next);
    } catch {
      /* Storage is optional. */
    }
  }

  const imageKey = JSON.stringify(story ?? artists);
  const ready = image?.key === imageKey;
  const blob = ready ? image.blob : null;
  const filename = story ? 'samewave-music-twin.png' : 'samewave-card.png';

  useEffect(() => {
    let active = true;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const content: MatchStory | string[] = JSON.parse(imageKey);
    loadCardFonts()
      .then(() => {
        if (!active) return;
        draw(
          canvas,
          Array.isArray(content) ? content : [],
          PUBLIC_HOST,
          Array.isArray(content) ? undefined : content,
        );
        canvas.toBlob((next) => {
          if (!active) return;
          setImage({ key: imageKey, blob: next });
          setFailed(!next);
        }, 'image/png');
      })
      .catch(() => {
        if (!active) return;
        setImage({ key: imageKey, blob: null });
        setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [imageKey]);

  const canShareImage = (() => {
    try {
      return Boolean(
        blob &&
        typeof navigator.share === 'function' &&
        navigator.canShare?.({
          files: [new File([blob], filename, { type: 'image/png' })],
        }),
      );
    } catch {
      return false;
    }
  })();

  function count() {
    void backend.trackEvent('share').catch(() => undefined);
  }

  function download() {
    if (!blob) {
      setFailed(true);
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNote('Image saved. Post it to your story and add the link.');
    count();
  }

  async function share() {
    if (typeof navigator.share !== 'function') {
      setNote('Sharing is not available here. Download the image and copy the caption.');
      return;
    }
    const file = blob ? new File([blob], filename, { type: 'image/png' }) : null;
    try {
      const hasFile = canShareImage;
      if (file && hasFile) {
        await navigator.share({ files: [file], text });
      } else {
        await navigator.share({ text });
        setNote('Text and link shared. Download the image to add it to your story.');
      }
      count();
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      setNote('Sharing did not work here. Download the image and copy the link for your story.');
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setNote('Caption copied.');
      count();
    } catch {
      setNote('Copy did not work here. Select the text and copy it by hand.');
    }
  }

  return (
    <Shell>
      <div className={`cardpage ${story ? 'cardpage--match' : ''}`}>
        <div className="cardpage__copy">
          <PageHead
            kicker="Share"
            title={story ? 'I found my music twin.' : "I'm looking for my music twin."}
            lede={
              story
                ? undefined
                : 'A match can only happen if the right person joins. This card shows your own taste and nothing about anyone else.'
            }
          />
          {story ? (
            <p>
              An estimate of your music overlap. Only shared music and your score; names and handles
              stay private, even after connecting.
            </p>
          ) : (
            <Toggle
              label="Show my top three artists"
              description="Off gives a card with no music details."
              checked={showArtists}
              onChange={setShowArtists}
            />
          )}
          <div className="cardpage__platforms" role="group" aria-label="Share platform">
            {PLATFORMS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                className="cardpage__platform"
                aria-pressed={platform === id}
                onClick={() => choosePlatform(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="cardpage__howto">{howTo}</p>
          <div className="actions cardpage__actions">
            {platform === 'x' || platform === 'whatsapp' ? (
              <a
                className="btn btn--solid"
                href={externalUrl}
                target="_blank"
                rel="noopener"
                onClick={() => {
                  // X and WhatsApp links can only carry text, so save the picture to attach.
                  if (blob) download();
                  else count();
                }}
              >
                {platform === 'x' ? 'Post on X' : 'Send on WhatsApp'}
              </a>
            ) : canShareImage || (platform === 'share' && typeof navigator.share === 'function') ? (
              <Button disabled={!ready} onClick={() => void share()}>
                {canShareImage ? 'Share image' : 'Share caption'}
              </Button>
            ) : null}
            <Button variant="ghost" disabled={!blob} onClick={download}>
              Download image
            </Button>
            <Button variant="ghost" onClick={() => void copy()}>
              Copy caption
            </Button>
          </div>
          {failed ? (
            <Notice tone="warn" role="alert">
              The image could not be created in this browser. The text below works everywhere.
            </Notice>
          ) : null}
          <div className="field">
            <label className="field__label" htmlFor="share-text">
              Caption
            </label>
            <textarea id="share-text" className="field__input" rows={4} readOnly value={text} />
          </div>
          <div className="actions">
            <LinkButton
              to={matchId ? `/matches/${encodeURIComponent(matchId)}` : '/waiting'}
              variant="quiet"
            >
              {story ? 'Back to match' : 'Back to search'}
            </LinkButton>
            {story ? (
              <LinkButton to="/card" variant="quiet">
                Share my listener card
              </LinkButton>
            ) : null}
          </div>
          {note ? (
            <p className="cardpage__note" role="status">
              {note}
            </p>
          ) : null}
        </div>
        <figure className="cardpage__preview">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            role="img"
            data-testid={story ? 'match-story-preview' : 'listener-card-preview'}
            data-ready={ready && Boolean(blob)}
            aria-label={
              story
                ? `I found my music twin. ${story.score}% same soundtrack.${story.artists.length ? ` We both have ${story.artists.join(', ')} on repeat.` : ''} Find yours on samewave. ${PUBLIC_HOST}. #samewavematch`
                : artists.length
                  ? `I'm looking for my music twin. My top 3: ${artists.join(', ')}. Find yours at ${PUBLIC_HOST}. #samewavematch`
                  : `I'm looking for my music twin. Find yours at ${PUBLIC_HOST}. #samewavematch`
            }
          />
          <figcaption>1080 × 1920, sized for stories.</figcaption>
        </figure>
      </div>
    </Shell>
  );
}
