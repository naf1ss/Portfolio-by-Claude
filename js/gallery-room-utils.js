/**
 * Pure helpers for the gallery room (gallery-room.js): real sizes in inches, how works are grouped into
 * stretches of wall, and the one scale that hangs them all. No DOM access, so it is unit tested under Node
 * and exposes window.GalleryRoomUtils in the browser.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GalleryRoomUtils = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Moulding, then the dark float gap around a canvas or the mat around a work on paper, in inches.
  // Each category listed here is shown on the wall.
  const FRAMING = Object.freeze({
    painting: Object.freeze({ moulding: 0.82, inner: 0.3 }),
    print: Object.freeze({ moulding: 0.6, inner: 2.8 }),
    drawing: Object.freeze({ moulding: 0.6, inner: 2.8 }),
  });
  // Phones: a narrow mat, so on a small screen the picture, not the mat, takes the room.
  const COMPACT_MAT_IN = 1.2;

  const FALLBACK_LONG_SIDE_IN = 16; // for works with no size in the catalogue
  // Hanging follows gallery practice: every work, and every group as a unit, is hung "on centre", its middle
  // on one eye-level line along the wall; frames in a group sit an even 4 in apart (galleries use 3 to 6 in).
  const GROUP_SPACING_IN = 4; // between frames hung together
  const SAME_SIZE_TOLERANCE_IN = 0.5;

  /** The categories that are shown on the wall. */
  const WALL_CATEGORIES = Object.freeze(Object.keys(FRAMING));

  const isWallCategory = (category) => WALL_CATEGORIES.includes(category);

  /**
   * Width and height in inches. The catalogue lists sizes in either order ("12x9" and "9x12" are both used for
   * portrait works), so the longer number goes with the photograph's longer side and the other side follows
   * the photograph's proportions.
   */
  function sizeInches(work) {
    const match = /([\d.]+)\s*x\s*([\d.]+)\s*(?:inches|inch|in)\b/i.exec(work.dimensions || '');
    const longSide = match ? Math.max(Number(match[1]), Number(match[2])) : FALLBACK_LONG_SIDE_IN;
    const ratio = work.w / work.h;
    return ratio >= 1 ? { w: longSide, h: longSide / ratio } : { w: longSide * ratio, h: longSide };
  }

  /**
   * How a work is framed: "paper" (a white mat inside a thin moulding) for anything on paper, whatever its
   * category, so a painting in poster colour or acrylic on paper is matted like a print; "canvas" (a dark float
   * frame) otherwise.
   */
  function frameKind(work) {
    if (work.category === 'print' || work.category === 'drawing') return 'paper';
    return /\bon\s+paper\b/i.test(work.medium || '') ? 'paper' : 'canvas';
  }

  /** Outer size in inches once framed; `compact` (phones) narrows the mat around a work on paper. */
  function framedInches(work, { compact = false } = {}) {
    const paper = frameKind(work) === 'paper';
    const base = paper ? FRAMING.print : FRAMING.painting;
    const framing = paper && compact ? { ...base, inner: COMPACT_MAT_IN } : base;
    const picture = sizeInches(work);
    const edge = 2 * (framing.moulding + framing.inner);
    return { w: picture.w + edge, h: picture.h + edge, picture, framing };
  }

  /**
   * Stretches of wall, in order: one work each, except series marked `hangTogether`, whose visible works share
   * one stretch at the place of the first of them. With `together: false` (phones, where a group on one narrow
   * wall leaves every work a thumbnail) a series still hangs in its own order at that place, but each work has
   * a stretch of its own, marked `part: { number, total }` so its label can say where it sits in the series.
   */
  function wallSections(works, seriesList = [], { together = true } = {}) {
    const groupOf = new Map();
    seriesList
      .filter((series) => series.hangTogether && Array.isArray(series.workIds))
      .forEach((series) => series.workIds.forEach((id) => groupOf.set(id, series)));

    const sections = [];
    const placed = new Map();
    works.forEach((work) => {
      const series = groupOf.get(work.id);
      if (!series) {
        sections.push({ id: work.id, works: [work], series: null });
        return;
      }
      if (placed.has(series.id)) {
        placed.get(series.id).works.push(work);
        return;
      }
      const section = { id: `series-${series.id}`, works: [work], series };
      placed.set(series.id, section);
      sections.push(section);
    });
    // A series keeps its own order, then is arranged the way a gallery hangs a group (see hangGroup).
    placed.forEach((section) => {
      const order = section.series.workIds;
      section.works.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
      section.works = hangGroup(section.works);
    });
    if (together) return sections;
    return sections.flatMap((section) => {
      if (!section.series) return [section];
      const order = section.series.workIds;
      const inOrder = section.works.slice().sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
      return inOrder.map((work, i) => ({
        id: work.id,
        works: [work],
        series: section.series,
        part: { number: i + 1, total: inOrder.length },
      }));
    });
  }

  /** Whether every work in a group has the same framed size (a set of prints, say). */
  function isUniform(works) {
    const sizes = works.map(framedInches);
    return sizes.every((size) => Math.abs(size.w - sizes[0].w) <= SAME_SIZE_TOLERANCE_IN && Math.abs(size.h - sizes[0].h) <= SAME_SIZE_TOLERANCE_IN);
  }

  /**
   * The order a group hangs in, left to right. Works of one size keep the series' order. A group of three or
   * more mixed sizes is arranged around an anchor: the largest work in the middle, the others placed outward
   * from it, alternately right and left, from larger to smaller, so the group's visual weight balances.
   */
  function hangGroup(works) {
    if (works.length < 3 || isUniform(works)) return works.slice();
    const area = (work) => {
      const size = framedInches(work);
      return size.w * size.h;
    };
    const bySize = works.slice().sort((a, b) => area(b) - area(a));
    const row = [bySize[0]];
    bySize.slice(1).forEach((work, i) => {
      if (i % 2 === 0) row.push(work);
      else row.unshift(work);
    });
    return row;
  }

  /**
   * Columns and rows for a group. A set of same-size works of more than three hangs as a tidy grid of two rows;
   * anything else hangs in one row along the centre line.
   */
  function groupGrid(works) {
    const count = works.length;
    const rows = count > 3 && isUniform(works) ? 2 : 1;
    return { columns: Math.ceil(count / rows), rows };
  }

  /** Outer size in inches of everything hung on one stretch of wall. */
  function sectionInches(section, options = {}) {
    const sizes = section.works.map((work) => displayInches(work, options));
    if (sizes.length === 1) return { w: sizes[0].w, h: sizes[0].h };
    const { columns, rows } = groupGrid(section.works);
    if (rows === 1) {
      return {
        w: sizes.reduce((sum, size) => sum + size.w, 0) + (sizes.length - 1) * GROUP_SPACING_IN,
        h: Math.max(...sizes.map((size) => size.h)),
      };
    }
    const cellW = Math.max(...sizes.map((size) => size.w));
    const cellH = Math.max(...sizes.map((size) => size.h));
    return {
      w: columns * cellW + (columns - 1) * GROUP_SPACING_IN,
      h: rows * cellH + (rows - 1) * GROUP_SPACING_IN,
    };
  }

  // Studies and small panels are shown larger than life so they stay readable on the wall: a work whose longest
  // side is under this many inches is enlarged, closing this share of the gap to it (12 in shows as 19.2 in,
  // 9 in as 18.9 in). The label still gives the real size.
  const SMALL_WORK_FLOOR_IN = 20;
  const SMALL_WORK_CLOSE_SHARE = 0.9;

  /** How much larger than life a work whose longest side is `longestIn` inches hangs: 1 from the floor up. */
  function presenceBoost(longestIn) {
    if (!(longestIn > 0) || longestIn >= SMALL_WORK_FLOOR_IN) return 1;
    return (longestIn + (SMALL_WORK_FLOOR_IN - longestIn) * SMALL_WORK_CLOSE_SHARE) / longestIn;
  }

  /** The size a work hangs at on the wall: its framed size, enlarged if it is small (frame and all). */
  function displayInches(work, options = {}) {
    const framed = framedInches(work, options);
    const boost = presenceBoost(Math.max(framed.picture.w, framed.picture.h));
    if (boost === 1) return framed;
    const { picture, framing } = framed;
    return {
      w: framed.w * boost,
      h: framed.h * boost,
      picture: { w: picture.w * boost, h: picture.h * boost },
      framing: { ...framing, moulding: framing.moulding * boost, inner: framing.inner * boost },
    };
  }

  /**
   * Pixels per inch for each section. Single works share one scale, so a 24 in panel hangs visibly larger
   * than a 12 in study (which is itself enlarged, see displayInches); a group may be scaled down
   * further so the whole group still fits its wall.
   * With `relative: false` (phones, where one shared scale leaves a 12 in canvas a thumbnail) every section
   * is simply as large as its wall allows; the label still gives the real size.
   */
  function sectionScales(sections, available, { relative = true, compact = false } = {}) {
    const inches = (section) => sectionInches(section, { compact });
    const fit = (size) => Math.min(available.w / size.w, available.h / size.h);
    const singles = sections.filter((section) => section.works.length === 1).map(inches);
    const shared = relative && singles.length ? Math.min(...singles.map(fit)) : Infinity;
    return sections.map((section) => {
      const scale = Math.min(shared, fit(inches(section)));
      return Number.isFinite(scale) ? scale : 1;
    });
  }

  /** Works in the order they hang, for stepping through them in the close-up. */
  function hangingOrder(sections) {
    return sections.flatMap((section) => section.works);
  }

  /** Index of the section holding a work, or -1. */
  function sectionIndexOf(sections, workId) {
    return sections.findIndex((section) => section.works.some((work) => work.id === workId));
  }

  /** The words of a title. Each is kept whole on its line (a browser may otherwise break "Wordsworth’s" at its apostrophe). */
  function titleWords(text) {
    return String(text).split(/\s+/).filter(Boolean);
  }

  /**
   * How much to shrink a title so its widest word fits the label: 1 when it already fits, never below `floor`
   * (so a very long word is shown smaller, not tiny).
   */
  function titleScale(available, widestWord, floor = 0.55) {
    if (!(widestWord > available) || !(available > 0)) return 1;
    return Math.max(floor, available / widestWord);
  }

  return {
    titleWords,
    titleScale,
    FRAMING,
    GROUP_SPACING_IN,
    WALL_CATEGORIES,
    isWallCategory,
    sizeInches,
    framedInches,
    frameKind,
    wallSections,
    groupGrid,
    isUniform,
    hangGroup,
    sectionInches,
    sectionScales,
    presenceBoost,
    displayInches,
    hangingOrder,
    sectionIndexOf,
  };
});
