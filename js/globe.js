/**
 * The About page's globe: the land as a dot screen on a slowly turning sphere, with the countries in
 * SITE_CONFIG.placesVisited lit in the accent colour and marked with a pulsing pin. Drag to turn it (it keeps
 * a little momentum, then settles back into its slow turn); the list of places beside it turns it to each one.
 * Drawn on a canvas, only while on screen.
 */
(function () {
  'use strict';

  const AUTO_SPIN = 6; // degrees per second
  const MAX_TILT = 50;
  const DEFAULT_TILT = 18; // the northern hemisphere, where most land is, faces the viewer a little
  const DRAG_SPEED = 0.35; // degrees per pixel
  const FRICTION = 0.92; // momentum kept per frame after a drag

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-globe]').forEach(createGlobe);
  });

  function createGlobe(host) {
    const canvas = host.querySelector('canvas');
    const list = host.querySelector('[data-globe-places]');
    if (!canvas || !window.GLOBE_DATA || !window.GlobeUtils) return;
    const { project, spinToward, unpackDots } = window.GlobeUtils;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const places = (window.SITE_CONFIG && window.SITE_CONFIG.placesVisited) || [];
    const visited = new Set(places.map((place) => place.id));
    const dots = unpackDots(window.GLOBE_DATA);
    const context = canvas.getContext('2d');

    let spin = places.length ? places[0].lon - 40 : 0;
    let tilt = DEFAULT_TILT;
    let velocity = { spin: 0, tilt: 0 };
    let target = null; // a spin to turn to, from the list
    let drag = null;
    let visible = false;
    let frame = 0;
    let last = 0;
    let colours = {};
    let size = 0;

    // --accent is a light-dark() value, which canvas cannot read; a probe's computed colour resolves it.
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;color:var(--accent)';
    probe.setAttribute('aria-hidden', 'true');
    host.append(probe);

    function readColours() {
      colours = { ink: getComputedStyle(host).color, accent: getComputedStyle(probe).color };
    }

    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      size = canvas.clientWidth;
      canvas.width = Math.round(size * ratio);
      canvas.height = Math.round(size * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw(performance.now());
    }

    function draw(now) {
      const radius = size / 2 - 6;
      const centre = size / 2;
      context.clearRect(0, 0, size, size);

      // The sphere: a faint disc with a rim, lit from the upper left.
      const shade = context.createRadialGradient(centre - radius * 0.4, centre - radius * 0.45, radius * 0.1, centre, centre, radius);
      shade.addColorStop(0, withAlpha(colours.ink, 0.07));
      shade.addColorStop(1, withAlpha(colours.ink, 0.015));
      context.fillStyle = shade;
      context.beginPath();
      context.arc(centre, centre, radius, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = withAlpha(colours.ink, 0.18);
      context.lineWidth = 1;
      context.stroke();

      const dotSize = Math.max(1.1, radius / 130);
      for (const dot of dots) {
        const p = project(dot.lat, dot.lon, spin, tilt);
        if (p.z <= 0) continue;
        const lit = visited.has(dot.id);
        // Dots fade toward the edge of the disc, which is what makes the flat drawing read as a sphere.
        context.globalAlpha = lit ? 0.35 + 0.65 * p.z : 0.12 + 0.5 * p.z;
        context.fillStyle = lit ? colours.accent : colours.ink;
        const r = lit ? dotSize * 1.35 : dotSize;
        context.fillRect(centre + p.x * radius - r / 2, centre + p.y * radius - r / 2, r, r);
      }
      context.globalAlpha = 1;

      // Pins on the places, each with a ring that pulses outward.
      const pulse = reduceMotion ? 0.5 : (now / 1600) % 1;
      places.forEach((place) => {
        const p = project(place.lat, place.lon, spin, tilt);
        if (p.z <= 0.05) return;
        const x = centre + p.x * radius;
        const y = centre + p.y * radius;
        context.globalAlpha = Math.min(1, p.z * 1.5);
        context.fillStyle = colours.accent;
        context.beginPath();
        context.arc(x, y, 4.5, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = colours.accent;
        context.globalAlpha = Math.min(1, p.z * 1.5) * (1 - pulse);
        context.lineWidth = 2;
        context.beginPath();
        context.arc(x, y, 4.5 + pulse * 16, 0, Math.PI * 2);
        context.stroke();
      });
      context.globalAlpha = 1;
    }

    function step(now) {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      if (!drag) {
        if (target !== null) {
          const gap = target - spin;
          spin += gap * Math.min(1, dt * 4);
          tilt += (DEFAULT_TILT - tilt) * Math.min(1, dt * 4);
          if (Math.abs(gap) < 0.2) target = null;
        } else if (Math.abs(velocity.spin) > 0.01 || Math.abs(velocity.tilt) > 0.01) {
          spin += velocity.spin;
          tilt = clampTilt(tilt + velocity.tilt);
          velocity.spin *= FRICTION;
          velocity.tilt *= FRICTION;
        } else if (!reduceMotion) {
          spin -= AUTO_SPIN * dt; // west to east, as the Earth turns
        }
      }
      draw(now);
      frame = visible ? requestAnimationFrame(step) : 0;
      if (!frame) last = 0;
    }

    function run() {
      if (!frame && visible) frame = requestAnimationFrame(step);
    }

    const clampTilt = (value) => Math.max(-MAX_TILT, Math.min(MAX_TILT, value));

    canvas.addEventListener('pointerdown', (event) => {
      canvas.setPointerCapture(event.pointerId);
      drag = { x: event.clientX, y: event.clientY };
      target = null;
      velocity = { spin: 0, tilt: 0 };
      host.classList.add('is-dragging');
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!drag) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      drag = { x: event.clientX, y: event.clientY };
      velocity = { spin: -dx * DRAG_SPEED, tilt: dy * DRAG_SPEED };
      spin += velocity.spin;
      tilt = clampTilt(tilt + velocity.tilt);
      if (!frame) draw(performance.now());
    });
    const endDrag = () => {
      drag = null;
      host.classList.remove('is-dragging');
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    // Arrow keys turn it too, for anyone not using a pointer.
    canvas.addEventListener('keydown', (event) => {
      const turns = { ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] };
      const turn = turns[event.key];
      if (!turn) return;
      event.preventDefault();
      target = null;
      spin += turn[0];
      tilt = clampTilt(tilt + turn[1]);
      draw(performance.now());
    });

    if (list) {
      list.innerHTML = '';
      places.forEach((place) => {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'globe__place';
        button.innerHTML = '<span class="globe__pin" aria-hidden="true"></span><span class="globe__name"></span><span class="globe__note"></span>';
        button.querySelector('.globe__name').textContent = place.name;
        button.querySelector('.globe__note').textContent = place.note || '';
        button.addEventListener('click', () => {
          target = spinToward(spin, place.lon);
          velocity = { spin: 0, tilt: 0 };
          run();
        });
        item.append(button);
        list.append(item);
      });
    }

    readColours();
    new MutationObserver(() => {
      readColours();
      draw(performance.now());
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      run();
    }).observe(canvas);
    resize();
  }

  /** A CSS colour (rgb() as getComputedStyle gives it) at a given opacity. */
  function withAlpha(colour, alpha) {
    const match = /rgba?\(([^)]+)\)/.exec(colour || '');
    if (!match) return `rgba(128, 128, 128, ${alpha})`;
    const [r, g, b] = match[1].split(/[ ,/]+/).filter(Boolean);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
})();
