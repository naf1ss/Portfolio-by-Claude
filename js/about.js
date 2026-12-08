/**
 * The About page as a level map. The accent dot is the player: it rides a track down through the levels as the
 * page scrolls, and each level it reaches is cleared and plays its own entrance (dishes collected, a ball rolled
 * in, a chessboard turned over, pins dropped). Levels stay cleared when scrolling back up.
 * Without JavaScript, or with reduced motion, every level is simply shown.
 */
(function () {
  'use strict';

  const COUNT_MS = 1100;
  const PLAYER_LINE = 0.72; // the player rides this far down the screen

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.addEventListener('DOMContentLoaded', () => {
    fillStreak();
    buildBoards();
    startQuest();
  });

  /** The chess streak, counted from the day set in site-config.js; the row stays hidden if it cannot be. */
  function fillStreak() {
    const row = document.querySelector('[data-chess-streak]');
    if (!row || !window.ContactUtils || !window.SITE_CONFIG) return;
    const days = window.ContactUtils.streakDays(window.SITE_CONFIG.chessStreakSince);
    if (!days) return;
    const number = row.querySelector('[data-count-to]');
    number.dataset.countTo = String(days);
    number.textContent = days.toLocaleString('en-US');
    row.hidden = false;
  }

  /** An 8 x 8 board; each square's --i sets when it turns over, so the board flips in a diagonal wave. */
  function buildBoards() {
    document.querySelectorAll('[data-board]').forEach((board) => {
      const squares = Array.from({ length: 64 }, (_, index) => {
        const row = Math.floor(index / 8);
        const column = index % 8;
        const square = document.createElement('span');
        square.className = `board__square${(row + column) % 2 ? ' is-dark' : ''}`;
        square.style.setProperty('--i', String(row + column));
        return square;
      });
      squares[2 * 8 + 5].classList.add('has-knight'); // a knight on f6
      board.append(...squares);
    });
  }

  function countUp(element) {
    const target = Number(element.dataset.countTo);
    if (!Number.isFinite(target)) return;
    if (reduceMotion) {
      element.textContent = target.toLocaleString('en-US');
      return;
    }
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / COUNT_MS);
      const eased = 1 - (1 - t) ** 3;
      element.textContent = Math.round(target * eased).toLocaleString('en-US');
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /** Restarts a CSS animation by taking its class off, forcing a reflow and putting it back. */
  function replay(element, className) {
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
  }

  function startQuest() {
    const quest = document.querySelector('[data-quest]');
    if (!quest || !window.QuestUtils) return;
    const { trackPath, routeThrough, lengthAtY, levelsReached } = window.QuestUtils;

    const svg = quest.querySelector('.quest__track');
    const road = svg.querySelector('.quest__road');
    const trail = svg.querySelector('.quest__trail');
    const player = quest.querySelector('.quest__player');
    const levels = Array.from(quest.querySelectorAll('[data-level]'));
    const nodes = [quest.querySelector('[data-start-node]'), ...levels.map((level) => level.querySelector('[data-node]'))];
    const blocks = [quest.querySelector('.quest__start'), ...levels];
    const CROSSING_ROOM = 40; // px below a level's content before the track turns toward the next
    const hudLabel = quest.querySelector('[data-hud-label]');
    const pips = Array.from(quest.querySelectorAll('.quest__pip'));
    const playable = levels.filter((level) => !level.hasAttribute('data-final')).length;

    let samples = [];
    let nodeLengths = [];
    let total = 0;
    let reached = 0;
    let frame = 0;

    quest.classList.add('is-quest-ready');

    function centreOf(element) {
      const area = quest.getBoundingClientRect();
      const box = element.getBoundingClientRect();
      return { x: box.left + box.width / 2 - area.left, y: box.top + box.height / 2 - area.top };
    }

    function layout() {
      const width = quest.offsetWidth;
      const height = quest.offsetHeight;
      svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
      svg.setAttribute('width', String(width));
      svg.setAttribute('height', String(height));

      const area = quest.getBoundingClientRect();
      const points = nodes.map(centreOf);
      const stops = points.map((point, index) => ({ ...point, below: blocks[index].getBoundingClientRect().bottom - area.top + CROSSING_ROOM }));
      const d = trackPath(routeThrough(stops));
      road.setAttribute('d', d);
      trail.setAttribute('d', d);
      total = road.getTotalLength();

      // A lookup from height to distance along the track, so the scroll position can place the player.
      const steps = Math.max(80, Math.round(total / 6));
      samples = Array.from({ length: steps + 1 }, (_, i) => {
        const length = (total * i) / steps;
        return { length, y: road.getPointAtLength(length).y };
      });
      for (let i = 1; i < samples.length; i += 1) samples[i].y = Math.max(samples[i].y, samples[i - 1].y);
      nodeLengths = points.slice(1).map((point) => lengthAtY(samples, point.y));
      trail.style.strokeDasharray = `${total} ${total}`;
      update();
    }

    function clear(level) {
      level.classList.add('is-cleared');
      const status = level.querySelector('[data-status]');
      if (status) status.textContent = 'Cleared';
      level.querySelectorAll('[data-count-to]').forEach(countUp);
      if (!reduceMotion) replay(player, 'is-scoring');
    }

    function showProgress() {
      pips.forEach((pip, index) => pip.classList.toggle('is-on', index < reached));
      hudLabel.textContent = reached > playable ? 'Complete' : `Level ${Math.max(1, Math.min(reached, playable))} / ${playable}`;
    }

    function update() {
      frame = 0;
      const line = window.innerHeight * PLAYER_LINE - quest.getBoundingClientRect().top;
      const travelled = reduceMotion ? total : lengthAtY(samples, line);
      const point = road.getPointAtLength(travelled);
      player.style.translate = `${point.x.toFixed(1)}px ${point.y.toFixed(1)}px`;
      trail.style.strokeDashoffset = String(total - travelled);

      const now = levelsReached(nodeLengths, travelled);
      if (now > reached) {
        levels.slice(reached, now).forEach(clear);
        reached = now;
        showProgress();
      }
      quest.classList.toggle('is-playing', travelled > 0 && reached <= playable);
    }

    window.addEventListener('scroll', () => {
      if (!frame) frame = requestAnimationFrame(update);
    }, { passive: true });
    window.addEventListener('resize', layout);
    if ('ResizeObserver' in window) new ResizeObserver(layout).observe(quest);
    if (document.fonts) document.fonts.ready.then(layout);
    showProgress();
    layout();
  }
})();
