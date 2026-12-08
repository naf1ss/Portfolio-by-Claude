const test = require('node:test');
const assert = require('node:assert/strict');
const { trackPath, routeThrough, lengthAtY, levelsReached } = require('../js/quest-utils.js');

test('quest: the track is an S-curve from point to point', () => {
  assert.equal(trackPath([]), '');
  assert.equal(trackPath([{ x: 10, y: 0 }, { x: 90, y: 100 }]), 'M10 0 C10 50 90 50 90 100');
});

test('quest: length at a height interpolates between samples and clamps at the ends', () => {
  const samples = [{ length: 0, y: 0 }, { length: 50, y: 40 }, { length: 100, y: 100 }];
  assert.equal(lengthAtY(samples, -20), 0);
  assert.equal(lengthAtY(samples, 20), 25);
  assert.equal(lengthAtY(samples, 70), 75);
  assert.equal(lengthAtY(samples, 500), 100);
  assert.equal(lengthAtY([], 10), 0);
});

test('quest: a level counts as reached once the player gets to its node', () => {
  assert.equal(levelsReached([100, 200, 300], 50), 0);
  assert.equal(levelsReached([100, 200, 300], 99.5), 1);
  assert.equal(levelsReached([100, 200, 300], 1000), 3);
});

test('quest: the route runs down beside each level before crossing to the next', () => {
  const route = routeThrough([{ x: 0, y: 0, below: 50 }, { x: 80, y: 100, below: 180 }, { x: 0, y: 240, below: 300 }]);
  assert.deepEqual(route, [{ x: 0, y: 0 }, { x: 0, y: 50 }, { x: 80, y: 100 }, { x: 80, y: 180 }, { x: 0, y: 240 }]);
});
