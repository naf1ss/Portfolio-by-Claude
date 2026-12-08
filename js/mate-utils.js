/**
 * Pure rules for the About page's mate-in-one puzzle (js/mate-puzzle.js). It is not a chess engine: the
 * puzzle has one answer, so a move is judged only against it. No DOM, so it can be unit tested; exposes
 * window.MateUtils.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MateUtils = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FILES = 'abcdefgh';

  /** White to move: back-rank mate with Rd8#. Upper case is white, lower case black (FEN letters). */
  const PUZZLE = {
    pieces: {
      g1: 'K', d1: 'R', f3: 'N', a2: 'P', b2: 'P', f2: 'P', g2: 'P', h2: 'P',
      g8: 'k', h3: 'q', b7: 'b', a7: 'p', f7: 'p', g7: 'p', h7: 'p',
    },
    solution: { from: 'd1', to: 'd8' },
    matedKing: 'g8',
  };

  const NAMES = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };

  const isWhite = (piece) => piece === piece.toUpperCase();

  /** Squares from a8 (top left, as white sees the board) to h1. */
  function squaresTopDown() {
    const squares = [];
    for (let rank = 8; rank >= 1; rank -= 1) for (const file of FILES) squares.push(`${file}${rank}`);
    return squares;
  }

  function isDarkSquare(square) {
    return (FILES.indexOf(square[0]) + Number(square[1])) % 2 === 1; // a1 = 0 + 1: odd, dark
  }

  /** "white rook", for a square's accessible name. */
  function describe(piece) {
    return piece ? `${isWhite(piece) ? 'white' : 'black'} ${NAMES[piece.toLowerCase()]}` : 'empty';
  }

  /**
   * What a move means for the puzzle:
   * 'mate' (the answer), 'try' (a white move that is not it), 'theirs' (a black piece), 'empty' (no piece),
   * 'stay' (dropped where it started) or 'own' (onto another white piece).
   */
  function judgeMove(puzzle, from, to) {
    const piece = puzzle.pieces[from];
    if (!piece) return 'empty';
    if (!isWhite(piece)) return 'theirs';
    if (from === to) return 'stay';
    const target = puzzle.pieces[to];
    if (target && isWhite(target)) return 'own';
    return from === puzzle.solution.from && to === puzzle.solution.to ? 'mate' : 'try';
  }

  return { PUZZLE, squaresTopDown, isDarkSquare, describe, judgeMove, isWhite };
});
