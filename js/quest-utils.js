/**
 * Pure geometry for the About page's level map (js/about.js): the track through the levels, and where the
 * player is on it. No DOM, so it can be unit tested; exposes window.QuestUtils.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.QuestUtils = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const round = (value) => Number(value.toFixed(1));

  /** An SVG path through the points, top to bottom; each leg is a soft S-curve, so the track never turns back up. */
  function trackPath(points) {
    if (points.length === 0) return '';
    const [first, ...rest] = points;
    let previous = first;
    let d = `M${round(first.x)} ${round(first.y)}`;
    rest.forEach((point) => {
      const bend = (point.y - previous.y) / 2;
      d += ` C${round(previous.x)} ${round(previous.y + bend)} ${round(point.x)} ${round(point.y - bend)} ${round(point.x)} ${round(point.y)}`;
      previous = point;
    });
    return d;
  }

  /**
   * The track's turning points: each stop's node, then straight down past its level (to `below`), so the track
   * runs beside a level's content and only crosses over in the gap before the next one.
   */
  function routeThrough(stops) {
    return stops.flatMap((stop, index) => {
      const isLast = index === stops.length - 1;
      return isLast || stop.below == null || stop.below <= stop.y ? [{ x: stop.x, y: stop.y }] : [{ x: stop.x, y: stop.y }, { x: stop.x, y: stop.below }];
    });
  }

  /** Distance along the track at height `y`, from samples [{ length, y }] in order down the track. */
  function lengthAtY(samples, y) {
    if (samples.length === 0) return 0;
    const first = samples[0];
    const last = samples[samples.length - 1];
    if (y <= first.y) return first.length;
    if (y >= last.y) return last.length;
    let low = 0;
    let high = samples.length - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (samples[middle].y < y) low = middle;
      else high = middle;
    }
    const a = samples[low];
    const b = samples[high];
    const t = b.y === a.y ? 0 : (y - a.y) / (b.y - a.y);
    return a.length + (b.length - a.length) * t;
  }

  /** How many levels the player has reached, given how far along the track each level's node sits. */
  function levelsReached(nodeLengths, travelled) {
    return nodeLengths.filter((length) => travelled >= length - 1).length;
  }

  return { trackPath, routeThrough, lengthAtY, levelsReached };
});
