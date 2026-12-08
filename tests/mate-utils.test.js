const test = require('node:test');
const assert = require('node:assert/strict');
const { PUZZLE, squaresTopDown, isDarkSquare, describe, judgeMove } = require('../js/mate-utils.js');

test('mate: the board runs a8 to h1 and a1 is dark', () => {
  const squares = squaresTopDown();
  assert.equal(squares.length, 64);
  assert.equal(squares[0], 'a8');
  assert.equal(squares[63], 'h1');
  assert.equal(isDarkSquare('a1'), true);
  assert.equal(isDarkSquare('b1'), false);
  assert.equal(isDarkSquare('h8'), true);
});

test('mate: only the answer is mate; other moves are judged kindly', () => {
  assert.equal(judgeMove(PUZZLE, 'd1', 'd8'), 'mate');
  assert.equal(judgeMove(PUZZLE, 'd1', 'd7'), 'try');
  assert.equal(judgeMove(PUZZLE, 'f3', 'g5'), 'try');
  assert.equal(judgeMove(PUZZLE, 'g8', 'h8'), 'theirs');
  assert.equal(judgeMove(PUZZLE, 'e4', 'e5'), 'empty');
  assert.equal(judgeMove(PUZZLE, 'd1', 'd1'), 'stay');
  assert.equal(judgeMove(PUZZLE, 'd1', 'g1'), 'own');
});

test('mate: pieces are described for screen readers', () => {
  assert.equal(describe('R'), 'white rook');
  assert.equal(describe('k'), 'black king');
  assert.equal(describe(undefined), 'empty');
});
