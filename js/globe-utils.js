/**
 * Pure maths for the About page's globe (js/globe.js): turning a place on the Earth into a point on a turning
 * sphere. No DOM, so it can be unit tested; exposes window.GlobeUtils.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GlobeUtils = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const RAD = Math.PI / 180;

  /**
   * Where a latitude and longitude land on a unit sphere turned by `spin` (degrees about the poles; the
   * longitude facing the viewer) and tipped by `tilt` (degrees, positive brings the north pole toward the
   * viewer). x runs right, y down the screen, z toward the viewer: z > 0 is the visible half.
   */
  function project(lat, lon, spin, tilt) {
    const phi = lat * RAD;
    const lambda = (lon - spin) * RAD;
    const x = Math.cos(phi) * Math.sin(lambda);
    const y0 = Math.sin(phi);
    const z0 = Math.cos(phi) * Math.cos(lambda);
    const t = tilt * RAD;
    const y = y0 * Math.cos(t) - z0 * Math.sin(t);
    const z = y0 * Math.sin(t) + z0 * Math.cos(t);
    return { x, y: -y, z };
  }

  /** The spin that brings `lon` to face the viewer, taking the shorter way round from `current`. */
  function spinToward(current, lon) {
    const delta = ((((lon - current) % 360) + 540) % 360) - 180;
    return current + delta;
  }

  /** Unpacks the generated dots (flat [lat x10, lon x10, code index] triples) into objects. */
  function unpackDots({ codes, dots }) {
    const out = [];
    for (let i = 0; i < dots.length; i += 3) out.push({ lat: dots[i] / 10, lon: dots[i + 1] / 10, id: codes[dots[i + 2]] });
    return out;
  }

  return { project, spinToward, unpackDots };
});
