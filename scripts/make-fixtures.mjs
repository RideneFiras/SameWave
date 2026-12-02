// Renders synthetic year-in-review cards for import tests.
// These are original layouts with invented artists. They keep only the generic
// structure a reader depends on (a heading and a ranked list) and do not copy
// any real product's artwork, colours, fonts or logo.
// Usage: node scripts/make-fixtures.mjs [outDir]
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const out = process.argv[2] ?? 'tests/fixtures/cards';

export const DATA = {
  artists: ['Marlow Vane', 'The Quiet Arcade', 'Sable Orchard', 'Neon Heron', 'Petra Corvin'],
  songs: [
    ['Paper Lanterns', 'Marlow Vane'],
    ['Glasshouse', 'The Quiet Arcade'],
    ['Northbound', 'Sable Orchard'],
    ['Static Bloom', 'Neon Heron'],
    ['Slow Tide', 'Petra Corvin'],
  ],
  genres: ['Dream Pop', 'Indie Folk', 'Ambient', 'Shoegaze', 'Chamber Pop'],
  minutes: 41250,
};

const BASE = `
  * { box-sizing: border-box; margin: 0; }
  body { width: 900px; height: 1600px; font-family: Arial, Helvetica, sans-serif; color: #f4efe2; background: #2a1f3d; }
  .card { position: relative; width: 900px; height: 1600px; padding: 120px 80px; overflow: hidden;
    background: linear-gradient(160deg, #2a1f3d 0%, #3b2a57 60%, #1f3a4a 100%); }
  /* Decoration sits clear of the text, as artwork does on real cards. */
  .card::before { content: ''; position: absolute; right: -200px; bottom: -220px; width: 460px; height: 460px;
    border: 46px solid #d98b2b; transform: rotate(18deg); opacity: .55; }
  h1 { position: relative; font-size: 76px; font-weight: 800; letter-spacing: -1px; margin-bottom: 90px; }
  .row { position: relative; display: flex; align-items: center; gap: 36px; margin-bottom: 54px; }
  .n { width: 56px; font-size: 54px; font-weight: 800; }
  .t { font-size: 54px; font-weight: 700; }
  .s { font-size: 34px; font-weight: 400; margin-top: 8px; color: #d9d2c0; }
  .art { width: 150px; height: 150px; flex: none; }
  .cols { position: relative; display: flex; gap: 50px; }
  .cols > div { flex: 1; }
  h2 { font-size: 36px; font-weight: 400; margin-bottom: 24px; color: #d9d2c0; }
  .cols .row { gap: 16px; margin-bottom: 18px; }
  .cols .n { width: 34px; font-size: 34px; }
  .cols .t { font-size: 34px; }
  .big { position: relative; font-size: 150px; font-weight: 800; }
  .stat { position: relative; margin-top: 70px; }
  .stat .t { font-size: 60px; }
  .foot { position: absolute; left: 80px; bottom: 70px; font-size: 26px; color: #d9d2c0; }
`;

const page = (body, css = '') =>
  `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}${css}</style></head><body>${body}</body></html>`;
const rows = (items) =>
  items.map((t, i) => `<div class="row"><span class="n">${i + 1}</span><span class="t">${t}</span></div>`).join('');
const COLOURS = ['#d98b2b', '#4f9d8f', '#c75b7a', '#6f7fd1', '#b7a23a'];

const songs = `<div class="card"><h1>My Top Songs</h1>${DATA.songs
  .map(
    ([title, artist], i) =>
      `<div class="row"><span class="n">${i + 1}</span><span class="art" style="background:${COLOURS[i]}"></span><div><div class="t">${title}</div><div class="s">${artist}</div></div></div>`,
  )
  .join('')}<p class="foot">SYNTHETIC TEST CARD</p></div>`;
const artists = `<div class="card"><h1>My Top Artists</h1>${rows(DATA.artists)}<p class="foot">SYNTHETIC TEST CARD</p></div>`;
const genres = `<div class="card"><h1>My Top Genres</h1>${rows(DATA.genres)}<p class="foot">SYNTHETIC TEST CARD</p></div>`;
const summary = `<div class="card"><h1>My Year</h1><div class="cols">
  <div><h2>Top Artists</h2>${rows(DATA.artists)}</div>
  <div><h2>Top Songs</h2>${rows(DATA.songs.map(([t]) => t))}</div></div>
  <div class="cols stat"><div><h2>Minutes Listened</h2><div class="t">41,250</div></div>
  <div><h2>Top Genre</h2><div class="t">${DATA.genres[0]}</div></div></div>
  <p class="foot">SYNTHETIC TEST CARD</p></div>`;
const minutes = (value) =>
  `<div class="card"><h1>My Minutes Listened</h1><div class="big">${value}</div><p class="foot">SYNTHETIC TEST CARD</p></div>`;
// A card about another person. The reader must refuse it and keep nothing from it.
const twin = `<div class="card"><h1>My Audio Twin</h1><div class="row"><span class="t">Someone Private</span></div>
  <div class="row"><span class="s">Located close to Example City</span></div>${rows(['Hidden Artist One', 'Hidden Artist Two', 'Hidden Artist Three'])}</div>`;
const blank = `<div class="card"></div>`;

await mkdir(out, { recursive: true });
const browser = await chromium.launch();

async function render(name, html, opts = {}) {
  const { viewport = { width: 900, height: 1600 }, scale = 1, clip, type = 'png' } = opts;
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale });
  const p = await context.newPage();
  await p.setContent(html);
  await p.screenshot({ path: `${out}/${name}`, clip, type, quality: type === 'jpeg' ? 72 : undefined });
  await context.close();
}

await render('summary.png', page(summary));
await render('top-songs.png', page(songs));
await render('top-artists.png', page(artists));
await render('top-genres.png', page(genres));
await render('minutes-comma.png', page(minutes('41,250')));
await render('minutes-dot.png', page(minutes('41.250')));
await render('minutes-space.png', page(minutes('41 250')));
// The same songs card again, recompressed: a duplicate upload.
await render('top-songs-duplicate.jpg', page(songs), { type: 'jpeg' });
// Tight crop: the margins and footer are gone.
await render('top-artists-cropped.png', page(artists), { clip: { x: 50, y: 90, width: 760, height: 880 } });
// Half resolution.
await render('top-artists-lowres.png', page(artists), { scale: 0.5 });
// Sideways.
await render(
  'top-songs-rotated.png',
  page(songs, `body{width:1600px;height:900px} .card{transform-origin:top left;transform:rotate(90deg) translateY(-1600px)}`),
  { viewport: { width: 1600, height: 900 } },
);
await render('third-party.png', page(twin));
await render('no-text.png', page(blank));
await writeFile(`${out}/unsupported.gif`, Buffer.from('R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==', 'base64'));

await browser.close();
console.log(`Synthetic cards written to ${out}`);
