/**
 * The accent dot in the header (css/styles.css, "The header dot"), on wide screens.
 *
 * The accent dot under the current page hops over to whichever page name you point at, and the names lean
 * toward the pointer. The dot itself ignores the pointer, so it never gets in the way of a click.
 */
(function () {
  'use strict';

  const header = document.querySelector('.site-header');
  const list = header && header.querySelector('.site-nav > ul');
  if (!list) return;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const wide = window.matchMedia('(min-width: 40.0625rem)');
  const active = () => wide.matches;
  const topLinks = (scope) => Array.from(scope.querySelectorAll('.site-nav > ul > li > a'));

  function bouncingDot() {
    const RADIUS = 4;
    const ball = document.createElement('span');
    ball.className = 'nav-ball';
    ball.setAttribute('aria-hidden', 'true');
    header.append(ball);

    const links = topLinks(header);
    const current = links.find((link) => link.getAttribute('aria-current') === 'page') || null;
    let pos = null; // { x, y } centre, in the header's own pixels
    let mode = 'rest'; // rest | hop
    let hops = []; // queued arcs: { from, to, height, duration, start }
    let frame = 0;

    const headerBox = () => header.getBoundingClientRect();

    /** Where the dot sits under a page name. */
    function spotUnder(link) {
      const area = headerBox();
      const box = link.getBoundingClientRect();
      return { x: box.left + box.width / 2 - area.left, y: box.bottom - area.top - 4 - RADIUS };
    }

    function draw(squash = 1) {
      if (!pos) return;
      ball.style.translate = `${(pos.x - RADIUS).toFixed(1)}px ${(pos.y - RADIUS).toFixed(1)}px`;
      ball.style.scale = squash === 1 ? '' : `${(1 / squash).toFixed(2)} ${squash.toFixed(2)}`;
    }

    function loop(now) {
      if (mode === 'hop') stepHop(now);
      frame = mode === 'hop' ? requestAnimationFrame(loop) : 0;
    }

    function run() {
      if (!frame) frame = requestAnimationFrame(loop);
    }

    /** An arc to `to`, then two small settling bounces. */
    function hopTo(to) {
      if (!to) return;
      if (!pos || reduceMotion.matches) {
        pos = { ...to };
        mode = 'rest';
        draw();
        return;
      }
      const distance = Math.hypot(to.x - pos.x, to.y - pos.y);
      hops = [
        { from: { ...pos }, to, height: Math.min(34, 12 + distance * 0.06), duration: 380 + Math.min(220, distance * 0.4) },
        { from: to, to, height: 6, duration: 170 },
        { from: to, to, height: 2, duration: 110 },
      ];
      hops[0].start = performance.now();
      mode = 'hop';
      run();
    }

    function stepHop(now) {
      const hop = hops[0];
      const t = Math.min(1, (now - hop.start) / hop.duration);
      pos = {
        x: hop.from.x + (hop.to.x - hop.from.x) * t,
        y: hop.from.y + (hop.to.y - hop.from.y) * t - 4 * hop.height * t * (1 - t),
      };
      draw(t > 0.92 ? 0.75 : t < 0.08 ? 0.85 : 1.08);
      if (t < 1) return;
      hops.shift();
      if (hops.length) hops[0].start = now;
      else {
        mode = 'rest';
        draw();
      }
    }

    function goHome() {
      ball.classList.toggle('is-away', !current);
      hopTo(current ? spotUnder(current) : pos);
    }

    // Pointing at names
    let leaveTimer = 0;
    list.addEventListener('pointerover', (event) => {
      if (!active()) return;
      const link = event.target.closest('.site-nav > ul > li > a');
      if (!link) return;
      clearTimeout(leaveTimer);
      ball.classList.remove('is-away');
      hopTo(spotUnder(link));
    });
    list.addEventListener('pointerleave', () => {
      links.forEach((link) => link.style.removeProperty('--lean'));
      if (!active()) return;
      leaveTimer = setTimeout(goHome, 150);
    });

    // The names lean toward the pointer, the nearest most.
    list.addEventListener('pointermove', (event) => {
      if (!active() || reduceMotion.matches) return;
      links.forEach((link) => {
        const box = link.getBoundingClientRect();
        const offset = event.clientX - (box.left + box.width / 2);
        const pull = Math.exp(-Math.abs(offset) / 140);
        link.style.setProperty('--lean', (Math.max(-1, Math.min(1, offset / 60)) * pull).toFixed(3));
      });
    });

    function settle() {
      ball.classList.toggle('is-away', !current);
      if (current) {
        pos = spotUnder(current);
        mode = 'rest';
        draw();
      }
    }
    if ('ResizeObserver' in window) new ResizeObserver(settle).observe(header);
    if (document.fonts) document.fonts.ready.then(settle);
    settle();
  }

  bouncingDot();
})();
