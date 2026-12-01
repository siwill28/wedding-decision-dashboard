'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { scanText } = require('../scripts/scan-private.js');

// Test strings are assembled at run time so this file does not trip the scan itself.
const email = 'someone' + '@' + 'realmail' + '.net';
const phone = '(415) ' + '555' + '-' + '0100';
const street = '1250 ' + 'Harbor ' + 'Street';
const sheetLink = 'https://docs.google.com/spread' + 'sheets/d/' + 'A'.repeat(30) + '/edit';
const endpoint = 'https://script.google.com/macros/' + 's/' + 'B'.repeat(30) + '/exec';
const ghToken = 'ghp' + '_' + 'C'.repeat(36);

test('each built-in pattern is caught', () => {
  const kinds = {
    'email address': email,
    'phone number': phone,
    'street address': street,
    'private Google file link': sheetLink,
    'Apps Script endpoint': endpoint,
    'GitHub token': ghToken
  };
  Object.entries(kinds).forEach(([kind, sample]) => {
    const found = scanText('text ' + sample + ' more');
    assert.ok(found.some((f) => f.kind === kind), kind + ' not caught');
  });
});

test('example addresses are allowed', () => {
  assert.deepEqual(scanText('write to team' + '@' + 'example.com'), []);
});

test('clean text passes', () => {
  assert.deepEqual(scanText('Pick the lunch spot by Jan 7. Owner: Sam and Alex.'), []);
});

test('the private word list matches whole words, any case, and nothing inside other words', () => {
  const words = ['Zebulon'];
  assert.equal(scanText('met with zebulon today', words).length, 1);
  assert.equal(scanText('Zebulon.', words).length, 1);
  assert.equal(scanText('Zebulonia is a place', words).length, 0);
});

test('findings carry a line number and kind but never the matched text', () => {
  const found = scanText('ok\nline two ' + email + '\n', ['Zebulon']);
  assert.equal(found[0].line, 2);
  assert.deepEqual(Object.keys(found[0]).sort(), ['kind', 'line']);
  assert.equal(JSON.stringify(found).includes('realmail'), false);
});
