/**
 * The About page's mate-in-one puzzle. Drag a white piece (or tap it, then tap a square). The answer
 * checkmates and opens the next level; any other white move slides back with a kind word, and after two
 * tries a hint appears. A skip button opens the next level too, for anyone who would rather not play.
 * Opening it dispatches 'quest:unlock' on the puzzle's level (js/about.js listens).
 */
(function () {
  'use strict';

  const TEXT_PRESENTATION = '︎'; // keeps iOS from drawing the pawn as an emoji
  const GLYPHS = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  const TRIES = [
    'Nice idea. Not mate, though.',
    'Close. The king still has a way out.',
    'Good try. The king is still breathing.',
  ];

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-mate]').forEach(createPuzzle);
  });

  function createPuzzle(host) {
    if (!window.MateUtils) return;
    const { PUZZLE, squaresTopDown, isDarkSquare, describe, judgeMove, isWhite } = window.MateUtils;
    const board = host.querySelector('[data-mate-board]');
    const message = host.querySelector('[data-mate-message]');
    const skip = host.querySelector('[data-mate-skip]');
    const level = host.closest('[data-level]');
    const pieces = { ...PUZZLE.pieces };
    const buttons = new Map();
    let selected = null;
    let tries = 0;
    let solved = false;

    function pieceElement(piece) {
      const span = document.createElement('span');
      span.className = `mate__piece ${isWhite(piece) ? 'is-white' : 'is-black'}`;
      span.textContent = GLYPHS[piece.toLowerCase()] + TEXT_PRESENTATION;
      span.setAttribute('aria-hidden', 'true');
      return span;
    }

    function render() {
      board.textContent = '';
      squaresTopDown().forEach((square) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `mate__square${isDarkSquare(square) ? ' is-dark' : ''}`;
        button.dataset.square = square;
        button.setAttribute('aria-label', `${square}, ${describe(pieces[square])}`);
        if (square[1] === '1') button.dataset.file = square[0];
        if (square[0] === 'a') button.dataset.rank = square[1];
        if (pieces[square]) button.append(pieceElement(pieces[square]));
        buttons.set(square, button);
        board.append(button);
      });
    }

    function say(text, tone = '') {
      message.textContent = text;
      message.dataset.tone = tone;
    }

    function select(square) {
      if (selected) buttons.get(selected).classList.remove('is-selected');
      selected = square;
      if (square) buttons.get(square).classList.add('is-selected');
    }

    /** Slides a piece from one square to another; `back` returns it afterwards. */
    function slide(from, to, { back = false } = {}) {
      const piece = buttons.get(from).querySelector('.mate__piece');
      const a = buttons.get(from).getBoundingClientRect();
      const b = buttons.get(to).getBoundingClientRect();
      const offset = `${b.left - a.left}px ${b.top - a.top}px`;
      if (!back) {
        piece.style.translate = offset;
        return new Promise((resolve) => setTimeout(resolve, 280));
      }
      piece.animate([{ translate: '0 0' }, { translate: offset, offset: 0.45 }, { translate: offset, offset: 0.6 }, { translate: '0 0' }], {
        duration: 900,
        easing: 'cubic-bezier(0.2, 0.6, 0.2, 1)',
      });
      return Promise.resolve();
    }

    async function attempt(from, to) {
      if (solved) return;
      const verdict = judgeMove({ ...PUZZLE, pieces }, from, to);
      select(null);
      if (verdict === 'stay' || verdict === 'empty') return;
      if (verdict === 'theirs') {
        shake(from);
        say('Those are mine. You’re playing white.');
        return;
      }
      if (verdict === 'own') {
        shake(from);
        say('That square’s taken by your own piece.');
        return;
      }
      if (verdict === 'try') {
        slide(from, to, { back: true });
        say(TRIES[tries % TRIES.length]);
        tries += 1;
        if (tries >= 2) host.querySelector('[data-mate-hint]').hidden = false;
        return;
      }
      await slide(from, to);
      solved = true;
      pieces[to] = pieces[from];
      delete pieces[from];
      buttons.get(to).append(buttons.get(from).querySelector('.mate__piece'));
      buttons.get(to).querySelector('.mate__piece').style.translate = '';
      buttons.get(PUZZLE.matedKing).classList.add('is-mated');
      host.classList.add('is-solved');
      say('Checkmate. Next level unlocked.', 'win');
      unlock();
    }

    function shake(square) {
      buttons.get(square).animate(
        [{ translate: '0 0' }, { translate: '-4px 0' }, { translate: '4px 0' }, { translate: '-2px 0' }, { translate: '0 0' }],
        { duration: 300 }
      );
    }

    function unlock() {
      skip.hidden = true;
      if (level) level.dispatchEvent(new CustomEvent('quest:unlock', { bubbles: true }));
    }

    // Tap a piece, then a square.
    board.addEventListener('click', (event) => {
      if (dragged) {
        dragged = false;
        return;
      }
      const square = event.target.closest('[data-square]');
      if (!square || solved) return;
      const name = square.dataset.square;
      if (selected) attempt(selected, name);
      else if (pieces[name] && isWhite(pieces[name])) select(name);
      else if (pieces[name]) attempt(name, name); // a black piece: judged 'theirs'
    });

    // Or drag it: a copy of the piece follows the pointer and is dropped on the square beneath.
    let drag = null;
    let dragged = false;
    board.addEventListener('pointerdown', (event) => {
      dragged = false;
      const square = event.target.closest('[data-square]');
      if (!square || solved || event.button !== 0) return;
      const piece = pieces[square.dataset.square];
      if (!piece || !isWhite(piece)) return;
      drag = { from: square.dataset.square, x: event.clientX, y: event.clientY, ghost: null };
      board.setPointerCapture(event.pointerId);
    });
    board.addEventListener('pointermove', (event) => {
      if (!drag) return;
      if (!drag.ghost) {
        if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
        const original = buttons.get(drag.from).querySelector('.mate__piece');
        drag.ghost = original.cloneNode(true);
        drag.ghost.classList.add('is-ghost');
        drag.ghost.style.fontSize = getComputedStyle(original).fontSize;
        document.body.append(drag.ghost);
        original.classList.add('is-lifted');
        select(null);
      }
      drag.ghost.style.left = `${event.clientX}px`;
      drag.ghost.style.top = `${event.clientY}px`;
      const over = document.elementsFromPoint(event.clientX, event.clientY).find((el) => el.dataset && el.dataset.square);
      buttons.forEach((button) => button.classList.toggle('is-target', button === over));
    });
    const drop = (event) => {
      if (!drag) return;
      const { from, ghost } = drag;
      drag = null;
      buttons.forEach((button) => button.classList.remove('is-target'));
      if (!ghost) return;
      dragged = true;
      ghost.remove();
      buttons.get(from).querySelector('.mate__piece').classList.remove('is-lifted');
      const over = document.elementsFromPoint(event.clientX, event.clientY).find((el) => el.dataset && el.dataset.square);
      if (over) attempt(from, over.dataset.square);
    };
    board.addEventListener('pointerup', drop);
    board.addEventListener('pointercancel', drop);

    skip.addEventListener('click', () => {
      if (solved) return;
      solved = true;
      host.classList.add('is-skipped');
      say('Fair. Saving it for a real opponent. Next level unlocked.', 'win');
      unlock();
    });

    render();
    host.classList.add('is-ready');
  }
})();
