'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { embedUrl } = require('../js/film-player.js');

const ROOT = path.join(__dirname, '..');

test('film player: YouTube plays from the no-cookie host, only for a real 11-character id', () => {
  assert.equal(embedUrl('youtube', 'dQw4w9WgXcQ'), 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0&playsinline=1');
  assert.equal(embedUrl('youtube', ''), null);
  assert.equal(embedUrl('youtube', 'short'), null);
  assert.equal(embedUrl('youtube', 'dQw4w9WgXcQ"><script>'), null);
});

test('film player: Vimeo needs a numeric id, and an unlisted film its private hash', () => {
  assert.equal(embedUrl('vimeo', '123456789'), 'https://player.vimeo.com/video/123456789?autoplay=1&dnt=1');
  assert.equal(embedUrl('vimeo', '123456789', 'a1b2c3d4e5'), 'https://player.vimeo.com/video/123456789?autoplay=1&dnt=1&h=a1b2c3d4e5');
  assert.equal(embedUrl('vimeo', 'abc'), null);
  assert.equal(embedUrl('vimeo', '123456789', 'not hex!'), null);
});

test('film player: an unknown host or a missing id gives no player', () => {
  assert.equal(embedUrl('example', '123'), null);
  assert.equal(embedUrl('youtube', undefined), null);
});

test('film page: every picture it shows exists, and each carries a description', () => {
  const page = fs.readFileSync(path.join(ROOT, 'film.html'), 'utf8');
  const html = page.slice(page.indexOf('<main'), page.indexOf('</main>')); // the menu's own thumbnails are decorative
  const sources = [...html.matchAll(/(?:src|srcset)="([^"]+)"/g)]
    .flatMap(([, value]) => value.split(',').map((part) => part.trim().split(/\s+/)[0]))
    .filter((file) => file.startsWith('images/'));
  assert.ok(sources.length >= 8, 'the poster and three stills, each in two sizes');
  sources.forEach((file) => assert.ok(fs.existsSync(path.join(ROOT, file)), `${file} is missing`));
  (html.match(/<img\b[^>]*>/g) || []).forEach((tag) => assert.match(tag, /\balt="[^"]{12,}"/, tag));
});

test('film page: the home page and the gallery lead to it, and its card picture exists', () => {
  const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(home, /<a class="film-feature__media" href="film"/);
  const nav = home.slice(home.indexOf('<nav'), home.indexOf('</nav>'));
  assert.doesNotMatch(nav, /href="film"/, 'one film does not earn a place in the menu');
  const work = require('../js/works-data.js').find((entry) => entry.id === 'film-around-here');
  assert.equal(work.category, 'film');
  assert.equal(work.link, 'film');
  assert.ok(fs.existsSync(path.join(ROOT, 'images', 'og', 'film.jpg')));
});

test('film page carries VideoObject structured data for its YouTube video', () => {
  const html = fs.readFileSync(path.join(ROOT, 'film.html'), 'utf8');
  const id = /data-provider="youtube"\s+data-id="([\w-]{11})"/.exec(html)?.[1];
  assert.ok(id, 'film player has a YouTube id');
  const block = /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(html)?.[1];
  const data = JSON.parse(block);
  assert.equal(data['@type'], 'VideoObject');
  assert.equal(data.embedUrl, `https://www.youtube.com/embed/${id}`);
  assert.equal(data.duration, 'PT4M52S');
});
