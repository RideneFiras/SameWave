import { useEffect, useMemo, useRef, useState } from 'react';
import { Shell } from '../components/Shell';
import { Button, LinkButton, Notice, PageHead, Toggle } from '../components/ui';
import { useApp } from '../state/AppContext';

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

function draw(canvas: HTMLCanvasElement, artists: string[], host: string) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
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
  ['Different lives.', 'Same soundtrack.'].forEach((line, i) =>
    fitText(ctx, line, 72, 344 + i * 130, W - 144, 122, (px) => `900 ${px}px ${DISPLAY}`),
  );

  record(ctx, 320, 770, LIME);
  record(ctx, 754, 732, LAVENDER, true);
  ctx.save();
  ctx.translate(548, 754);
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

  if (artists.length) {
    ctx.fillStyle = MUTE;
    ctx.font = `500 28px ${TEXT}`;
    ctx.fillText('MY TOP ARTISTS', 80, 1080);
    artists.slice(0, 5).forEach((name, i) => {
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
  ctx.fillStyle = ORANGE;
  ctx.fillRect(0, 1712, W, H - 1712);
  ctx.fillStyle = INK;
  ctx.font = `800 50px ${DISPLAY}`;
  ctx.fillText('Add yours. See who matches.', 80, 1792);
  fitText(ctx, host, 80, 1848, W - 160, 30, (px) => `600 ${px}px ${TEXT}`);
  ctx.font = `400 24px ${TEXT}`;
  ctx.fillText('Independent. Not affiliated with Spotify.', 80, 1896);
}

export default function Card() {
  const { backend, me } = useApp();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [showArtists, setShowArtists] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const artists = useMemo(
    () => (showArtists ? (me?.music.artists ?? []).slice(0, 5).map((a) => a.name) : []),
    [me, showArtists],
  );
  const link = `${window.location.origin}/?utm_source=share&utm_medium=card&utm_campaign=listener_card`;
  const text = artists.length
    ? `My year: ${artists.join(', ')}. I am looking for the listener who had the same one. Add yours on Samewave: ${link}`
    : `I added my year in music to Samewave and I am waiting for the listener who had the same one. Add yours: ${link}`;

  useEffect(() => {
    let active = true;
    const canvas = canvasRef.current;
    if (!canvas) return;
    loadCardFonts()
      .catch(() => undefined)
      .then(() => {
        if (active) draw(canvas, artists, window.location.host);
      });
    return () => {
      active = false;
    };
  }, [artists]);

  const counted = useRef(false);
  function count() {
    if (counted.current) return;
    counted.current = true;
    void backend.trackEvent('share').catch(() => undefined);
  }

  async function toBlob(): Promise<Blob | null> {
    await loadCardFonts().catch(() => undefined);
    if (canvasRef.current) draw(canvasRef.current, artists, window.location.host);
    return new Promise((resolve) => {
      const canvas = canvasRef.current;
      if (!canvas) return resolve(null);
      canvas.toBlob(resolve, 'image/png');
    });
  }

  async function download() {
    const blob = await toBlob();
    if (!blob) {
      setFailed(true);
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'samewave-card.png';
    a.click();
    URL.revokeObjectURL(url);
    setNote('Image saved. Post it to your story and add the link.');
    count();
  }

  async function share() {
    const blob = await toBlob();
    const file = blob ? new File([blob], 'samewave-card.png', { type: 'image/png' }) : null;
    try {
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text });
      } else {
        await navigator.share({ text });
      }
      count();
    } catch {
      // Closing the share sheet is not an error.
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setNote('Text and link copied.');
      count();
    } catch {
      setNote('Copy did not work here. Select the text and copy it by hand.');
    }
  }

  return (
    <Shell>
      <div className="cardpage">
        <div className="cardpage__copy">
          <PageHead
            kicker="Share"
            title="Bring your listener here."
            lede="A match can only happen if the right person joins. This card shows your own taste and nothing about anyone else."
          />
          <Toggle
            label="Show my top five artists"
            description="Off gives a card with no music details."
            checked={showArtists}
            onChange={setShowArtists}
          />
          <div className="actions">
            <Button onClick={() => void download()}>Download image</Button>
            {typeof navigator.share === 'function' ? (
              <Button variant="ghost" onClick={() => void share()}>
                Share…
              </Button>
            ) : null}
          </div>
          {failed ? (
            <Notice tone="warn" role="alert">
              The image could not be created in this browser. The text below works everywhere.
            </Notice>
          ) : null}
          <div className="field">
            <label className="field__label" htmlFor="share-text">
              Or post this text
            </label>
            <textarea id="share-text" className="field__input" rows={4} readOnly value={text} />
          </div>
          <div className="actions">
            <Button variant="ghost" onClick={() => void copy()}>
              Copy text and link
            </Button>
            <LinkButton to="/waiting" variant="quiet">
              Back to search
            </LinkButton>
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
            aria-label={
              artists.length
                ? `Share card. Different lives. Same soundtrack. My top artists: ${artists.join(', ')}.`
                : 'Share card. Different lives. Same soundtrack.'
            }
          />
          <figcaption>1080 × 1920, sized for stories.</figcaption>
        </figure>
      </div>
    </Shell>
  );
}
