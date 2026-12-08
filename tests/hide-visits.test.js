'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const HideVisits = require('../js/hide-visits.js');

const ROOT = path.join(__dirname, '..');

/** A stand-in for window.localStorage. */
function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

const blockedStorage = {
  getItem() { throw new Error('blocked'); },
  setItem() { throw new Error('blocked'); },
  removeItem() { throw new Error('blocked'); },
};

test('toggle sets and clears the flag Umami reads', () => {
  const storage = memoryStorage();
  assert.equal(HideVisits.isHidden(storage), false);
  assert.equal(HideVisits.toggle(storage), true);
  assert.equal(storage.getItem('umami.disabled'), '1');
  assert.equal(HideVisits.isHidden(storage), true);
  assert.equal(HideVisits.toggle(storage), false);
  assert.equal(storage.getItem('umami.disabled'), null);
});

test('a browser that refuses storage reports null instead of throwing', () => {
  assert.equal(HideVisits.isHidden(blockedStorage), null);
  assert.equal(HideVisits.toggle(blockedStorage), null);
});

test('the page is private: noindex, no sitemap entry, not in the menu or the footer', () => {
  const page = fs.readFileSync(path.join(ROOT, 'hide-my-visits.html'), 'utf8');
  assert.match(page, /<meta name="robots" content="noindex">/);
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8'), /hide-my-visits/);
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'llms.txt'), 'utf8'), /hide-my-visits/);
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), /hide-my-visits/);
});
