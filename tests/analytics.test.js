'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const pages = fs.readdirSync(ROOT).filter((file) => file.endsWith('.html'));

test('every page loads the Umami counter, limited to the live domain', () => {
  assert.ok(pages.length > 0);
  for (const page of pages) {
    const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
    assert.match(html, /<script defer src="https:\/\/cloud\.umami\.is\/script\.js" data-website-id="[0-9a-f-]{36}" data-domains="nuancesbynafis\.com"><\/script>/, page);
  }
});
