const test = require('node:test');
const assert = require('node:assert/strict');

const R = require('../js/gallery-room-utils.js');
const ARTWORKS = require('../js/works-data.js');
const SERIES = require('../js/series-data.js');

const work = (overrides = {}) => ({ id: 'A1', category: 'painting', dimensions: '16x20 inches', w: 1600, h: 2000, ...overrides });

test('sizeInches puts the longer catalogue number on the picture\'s longer side', () => {
  // The catalogue writes portrait sizes both ways round.
  assert.deepEqual(R.sizeInches(work({ dimensions: '12x9 inches', w: 900, h: 1200 })), { w: 9, h: 12 });
  assert.deepEqual(R.sizeInches(work({ dimensions: '9x12 inches', w: 900, h: 1200 })), { w: 9, h: 12 });
  assert.deepEqual(R.sizeInches(work({ dimensions: '12x9 inches', w: 1200, h: 900 })), { w: 12, h: 9 });
});

test('sizeInches falls back to a 16 in long side when the size is unknown', () => {
  assert.deepEqual(R.sizeInches(work({ dimensions: null, w: 2000, h: 1000 })), { w: 16, h: 8 });
  assert.deepEqual(R.sizeInches(work({ dimensions: '1526x2048 px', w: 1000, h: 2000 })), { w: 8, h: 16 });
});

test('framedInches adds moulding and the float gap or mat on every side', () => {
  const painting = R.framedInches(work({ dimensions: '10x10 inches', w: 1000, h: 1000 }));
  const edge = 2 * (R.FRAMING.painting.moulding + R.FRAMING.painting.inner);
  assert.equal(painting.w, 10 + edge);
  const print = R.framedInches(work({ category: 'print', dimensions: '10x10 inches', w: 1000, h: 1000 }));
  assert.ok(print.w > painting.w, 'a print is framed with a wide mat');
});

test('wallSections hangs a hangTogether series on one stretch, in the series order', () => {
  const works = [work({ id: 'P1' }), work({ id: 'S2' }), work({ id: 'P2' }), work({ id: 'S1' })];
  const series = [{ id: 'set', title: 'Set', hangTogether: true, workIds: ['S1', 'S2'] }, { id: 'loose', workIds: ['P1', 'P2'] }];
  const sections = R.wallSections(works, series);
  assert.deepEqual(sections.map((section) => section.works.map((w) => w.id)), [['P1'], ['S1', 'S2'], ['P2']]);
  assert.equal(sections[1].series.id, 'set');
  assert.deepEqual(R.hangingOrder(sections).map((w) => w.id), ['P1', 'S1', 'S2', 'P2']);
  assert.equal(R.sectionIndexOf(sections, 'S2'), 1);
  assert.equal(R.sectionIndexOf(sections, 'nope'), -1);
});

test('the six Horizon monoprints hang together; the hidden cover does not', () => {
  const prints = ARTWORKS.filter((record) => record.category === 'print' && !record.hidden);
  const sections = R.wallSections(prints, SERIES);
  const horizon = sections.find((section) => section.series && section.series.id === 'horizon');
  assert.deepEqual(horizon.works.map((w) => w.id), ['A019', 'A020', 'A021', 'A022', 'A023', 'A024']);
  assert.equal(sections.filter((section) => section.series).length, 1);
  assert.deepEqual(R.groupGrid(horizon.works), { columns: 3, rows: 2 }, 'six same-size prints hang as a grid');
});

test('sectionScales shares one scale between single works and shrinks only a group that would not fit', () => {
  const small = { works: [work({ id: 'S', dimensions: '10x10 inches', w: 1000, h: 1000 })] };
  const large = { works: [work({ id: 'L', dimensions: '20x20 inches', w: 1000, h: 1000 })] };
  const group = { works: Array.from({ length: 6 }, (_, i) => work({ id: `G${i}`, category: 'print', dimensions: '12x10 inches', w: 1200, h: 1000 })) };
  const available = { w: 600, h: 400 };
  const [a, b, c] = R.sectionScales([small, large, group], available);
  assert.equal(a, b, 'single works hang at the same scale');
  const fits = (section, scale) => {
    const size = R.sectionInches(section);
    return size.w * scale <= available.w + 1e-9 && size.h * scale <= available.h + 1e-9;
  };
  assert.ok(fits(large, b) && fits(group, c));
  assert.ok(c <= a);
});

test('presenceBoost enlarges small works toward 20 in, and leaves works of 20 in or more alone', () => {
  assert.ok(Math.abs(R.presenceBoost(12) * 12 - 19.2) < 1e-9, '12 in shows as 19.2 in');
  assert.ok(R.presenceBoost(5) > R.presenceBoost(9), 'the smaller the work, the larger the boost');
  assert.equal(R.presenceBoost(20), 1);
  assert.equal(R.presenceBoost(48), 1);
});

test('displayInches enlarges a small work, frame and all, and leaves a large one as framed', () => {
  const small = work({ dimensions: '12x9 inches', w: 1200, h: 900 });
  const large = work({ dimensions: '24x24 inches', w: 1000, h: 1000 });
  const boost = R.presenceBoost(12);
  const shown = R.displayInches(small);
  const framed = R.framedInches(small);
  assert.ok(Math.abs(shown.w - framed.w * boost) < 1e-9 && Math.abs(shown.picture.h - framed.picture.h * boost) < 1e-9);
  assert.ok(Math.abs(shown.framing.moulding - framed.framing.moulding * boost) < 1e-9);
  assert.deepEqual(R.displayInches(large), R.framedInches(large));
});

test('paintings, drawings and prints are shown on the wall; other media are not', () => {
  ['painting', 'drawing', 'print'].forEach((category) => assert.ok(R.isWallCategory(category), category));
  ['digital', 'photography', 'ceramics', 'wall-magazine', 'all'].forEach((category) => assert.ok(!R.isWallCategory(category), category));
  assert.deepEqual(R.FRAMING.drawing, R.FRAMING.print, 'drawings are matted like prints');
});

test('a group of mixed sizes hangs in one row on the centre line, the largest work in the middle', () => {
  const sized = (id, inches) => work({ id, dimensions: `${inches}x${inches} inches`, w: 1000, h: 1000 });
  const works = [sized('a', 10), sized('b', 30), sized('c', 14), sized('d', 20)];
  const row = R.hangGroup(works);
  assert.deepEqual(row.map((w) => w.id), ['c', 'b', 'd', 'a'], 'anchor in the middle, next largest beside it');
  assert.deepEqual(R.groupGrid(row), { columns: 4, rows: 1 });
  const size = R.sectionInches({ works: row });
  const framed = row.map((w) => R.displayInches(w));
  assert.ok(Math.abs(size.w - (framed.reduce((s, f) => s + f.w, 0) + 3 * R.GROUP_SPACING_IN)) < 1e-9);
  assert.equal(size.h, Math.max(...framed.map((f) => f.h)));
  // Two works, or works of one size, keep the series' own order.
  assert.deepEqual(R.hangGroup([sized('x', 10), sized('y', 30)]).map((w) => w.id), ['x', 'y']);
});

test('sectionScales: without relative scale every single work fills its wall', () => {
  const small = { works: [{ id: 's', dimensions: '12x9 inches', category: 'painting', w: 900, h: 1200 }] };
  const large = { works: [{ id: 'l', dimensions: '36x24 inches', category: 'painting', w: 1200, h: 1800 }] };
  const available = { w: 300, h: 500 };
  const [shared] = R.sectionScales([small, large], available);
  const [alone] = R.sectionScales([small, large], available, { relative: false });
  assert.ok(alone > shared, 'the small work is drawn larger once it no longer shares the large one\'s scale');
  const fitted = R.sectionInches(small);
  assert.ok(Math.abs(Math.min(available.w / fitted.w, available.h / fitted.h) - alone) < 1e-9);
});

test('wallSections: apart (phones), a series hangs in its own order, one work to each stretch', () => {
  const works = [
    { id: 'a', category: 'painting', w: 900, h: 1200 },
    { id: 'c', category: 'painting', w: 900, h: 1200 },
    { id: 'b', category: 'painting', w: 900, h: 1200 },
    { id: 'z', category: 'painting', w: 900, h: 1200 },
  ];
  const series = [{ id: 's', title: 'S', hangTogether: true, workIds: ['a', 'b', 'c'] }];
  const sections = R.wallSections(works, series, { together: false });
  assert.deepEqual(sections.map((section) => section.works.map((w) => w.id)), [['a'], ['b'], ['c'], ['z']]);
  assert.deepEqual(sections.map((section) => section.part || null), [
    { number: 1, total: 3 },
    { number: 2, total: 3 },
    { number: 3, total: 3 },
    null,
  ]);
});

test('frameKind: works on paper are matted whatever their category; canvases and panels are not', () => {
  assert.equal(R.frameKind({ category: 'painting', medium: 'Poster color on paper' }), 'paper');
  assert.equal(R.frameKind({ category: 'painting', medium: 'Acrylic on Paper' }), 'paper');
  assert.equal(R.frameKind({ category: 'painting', medium: 'Oil on canvas panel' }), 'canvas');
  assert.equal(R.frameKind({ category: 'print', medium: 'Intaglio' }), 'paper');
  assert.equal(R.frameKind({ category: 'drawing', medium: 'Charcoal' }), 'paper');
});

test('titleWords splits a title into whole words', () => {
  assert.deepEqual(R.titleWords('Wordsworth\u2019s  Cottage'), ['Wordsworth\u2019s', 'Cottage']);
  assert.deepEqual(R.titleWords(''), []);
});

test('titleScale shrinks only a title whose widest word is too wide, and never below the floor', () => {
  assert.equal(R.titleScale(288, 250), 1);
  assert.equal(R.titleScale(288, 288), 1);
  assert.equal(R.titleScale(288, 360), 0.8);
  assert.equal(R.titleScale(100, 1000), 0.55);
  assert.equal(R.titleScale(0, 100), 1);
});
