'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const PortfolioPdf = require('../js/portfolio-pdf.js');

const ROOT = path.join(__dirname, '..');
const desktop = { narrow: false, touchFirst: false, saveData: false };

test('computers get the full-quality portfolio', () => {
  assert.equal(PortfolioPdf.chooseFile(desktop), PortfolioPdf.FULL);
});

test('phones, touch screens and data savers get the lighter copy', () => {
  assert.equal(PortfolioPdf.chooseFile({ ...desktop, narrow: true }), PortfolioPdf.COMPACT);
  assert.equal(PortfolioPdf.chooseFile({ ...desktop, touchFirst: true }), PortfolioPdf.COMPACT);
  assert.equal(PortfolioPdf.chooseFile({ ...desktop, saveData: true }), PortfolioPdf.COMPACT);
});

test('both files exist, and the lighter one is the lighter', () => {
  const size = (file) => fs.statSync(path.join(ROOT, file)).size;
  assert.ok(size(PortfolioPdf.COMPACT) < size(PortfolioPdf.FULL));
});
