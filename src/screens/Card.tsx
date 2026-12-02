import { useEffect, useMemo, useRef, useState } from 'react';
import { Shell } from '../components/Shell';
import { Button, LinkButton, Notice, PageHead, Toggle } from '../components/ui';
import { useApp } from '../state/AppContext';

const W = 1080;
const H = 1920;
const PAPER = '#f3efe5';
const INK = '#181a17';
const SIGNAL = '#e84c25';
const MUTE = '#5b5f55';
const DISPLAY = "'Big Shoulders Display Variable', 'Arial Narrow', Impact, sans-serif";
const MONO = "'DM Mono', ui-monospace, Consolas, monospace";
const TEXT = "'Instrument Sans Variable', Helvetica, Arial, sans-serif";

function wave(ctx: CanvasRenderingContext2D, y: number, cycles: number, phase: number, colour: string) {
  const left = 90;
  const width = W - 180;
  ctx.beginPath();
  for (let i = 0; i <= 160; i += 1) {
    const t = i / 160;
    const env = Math.sin(Math.PI * t) ** 0.8;
    const py = y + Math.sin(t * cycles * Math.PI * 2 + phase) * 78 * env;
    if (i === 0) ctx.moveTo(left, py);
    else ctx.lineTo(left + t * width, py);
  }
  ctx.strokeStyle = colour;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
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
  while (ctx.measureText(shown).width > maxWidth && shown.length > 4) shown = `${shown.slice(0, -2).trimEnd()}…`;
  ctx.fillText(shown, x, y);
}

function draw(canvas: HTMLCanvasElement, artists: string[], host: string) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';

  // Masthead
  ctx.fillStyle = INK;
  ctx.font = `800 54px ${DISPLAY}`;
  ctx.fillText('SAMEWAVE', 90, 150);
  ctx.font = `400 28px ${MONO}`;
  ctx.fillStyle = MUTE;
  ctx.textAlign = 'right';
  ctx.fillText('LISTENER CARD', W - 90, 148);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.fillRect(90, 184, W - 180, 4);

  // Headline
  const head = artists.length
    ? ['WHO ELSE', 'HAD THIS', 'YEAR?']
    : ['SOMEONE', 'SHARES MY', 'SOUNDTRACK.'];
  ctx.font = `900 196px ${DISPLAY}`;
  head.forEach((line, i) => {
    ctx.fillStyle = i === head.length - 1 ? SIGNAL : INK;
    fitText(ctx, line, 84, 400 + i * 172, W - 170, 196, (px) => `900 ${px}px ${DISPLAY}`);
  });

  if (artists.length) {
    ctx.fillStyle = MUTE;
    ctx.font = `400 30px ${MONO}`;
    ctx.fillText('MY TOP ARTISTS', 90, 900);
    ctx.fillStyle = INK;
    ctx.fillRect(90, 924, W - 180, 2);
    artists.slice(0, 5).forEach((name, i) => {
      const y = 1010 + i * 96;
      ctx.fillStyle = SIGNAL;
      ctx.font = `500 34px ${MONO}`;
      ctx.fillText(`0${i + 1}`, 90, y);
      ctx.fillStyle = INK;
      fitText(ctx, name.toUpperCase(), 190, y + 4, W - 280, 72, (px) => `800 ${px}px ${DISPLAY}`);
      ctx.fillStyle = '#cfc8b6';
      ctx.fillRect(90, y + 28, W - 180, 2);
    });
  } else {
    ctx.fillStyle = INK;
    ctx.font = `500 46px ${TEXT}`;
    ['I added my year in music.', 'Now waiting for the listener', 'who had the same one.'].forEach((line, i) =>
      ctx.fillText(line, 90, 960 + i * 66),
    );
  }

  // Two signals, nearly in phase
  wave(ctx, 1590, 4.4, 0.5, SIGNAL);
  wave(ctx, 1566, 4, 0, INK);

  // Footer
  ctx.fillStyle = INK;
  ctx.fillRect(90, 1728, W - 180, 4);
  ctx.font = `600 40px ${TEXT}`;
  ctx.fillText('Add yours. See who matches.', 90, 1798);
  ctx.font = `400 30px ${MONO}`;
  ctx.fillStyle = MUTE;
  ctx.fillText(host, 90, 1848);
  ctx.textAlign = 'right';
  ctx.font = `400 22px ${MONO}`;
  ctx.fillText('Independent. Not affiliated with Spotify.', W - 90, 1848);
  ctx.textAlign = 'left';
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
    const fonts = [`900 100px ${DISPLAY}`, `800 100px ${DISPLAY}`, `400 30px ${MONO}`, `500 30px ${MONO}`, `600 40px ${TEXT}`];
    Promise.all(fonts.map((f) => document.fonts.load(f)))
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

  function toBlob(): Promise<Blob | null> {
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
                ? `Share card. Who else had this year? My top artists: ${artists.join(', ')}.`
                : 'Share card. Someone shares my soundtrack.'
            }
          />
          <figcaption>1080 × 1920, sized for stories.</figcaption>
        </figure>
      </div>
    </Shell>
  );
}
