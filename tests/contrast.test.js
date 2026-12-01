'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const css = fs.readFileSync(path.join(__dirname, '../web/style.css'), 'utf8');
const color = (name) => css.match(new RegExp('--' + name + ':\\s*(#[0-9A-Fa-f]{6})'))[1];

// WCAG AA for normal text is 4.5 to 1.
const pairs = [
  ['white text on the green button', color('accent-text'), color('accent')],
  ['body text on the cream background', color('text'), color('bg')],
  ['body text on white cards', color('text'), color('card')],
  ['text on the status pill background', color('text'), color('tag')]
];

pairs.forEach(([label, fg, bg]) => {
  test('contrast: ' + label, () => {
    const r = ratio(fg, bg);
    assert.ok(r >= 4.5, label + ' is ' + r.toFixed(2) + ' to 1, needs 4.5');
  });
});

test('contrast: dark text on the brass accent (measured, not assumed)', () => {
  const r = ratio(color('text'), color('brass'));
  console.log('  dark text on brass: ' + r.toFixed(2) + ' to 1');
  assert.ok(r >= 4.5, 'dark text on brass is ' + r.toFixed(2) + ' to 1, needs 4.5');
});
