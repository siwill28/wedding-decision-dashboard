'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { validatePayload } = require('../web/payload.js');

const good = (rows) => ({ ok: true, updatedAt: '2026-01-01T00:00:00Z', rows });
const full = { id: 'T1', lane: 'L', task: 'Do it', owner: 'Sam', due: 'Jan 1', status: 'Done', note: '' };

test('the fake sample data passes the check', () => {
  const sample = JSON.parse(fs.readFileSync(path.join(__dirname, '../web/sample-data.json'), 'utf8'));
  const out = validatePayload(sample);
  assert.equal(out.ok, true);
  assert.ok(out.rows.length > 0);
});

test('anything that is not an ok object is rejected', () => {
  [null, undefined, 'x', 5, [], { ok: false }, { ok: 'true', rows: [] }, { ok: true }, { ok: true, rows: 'no' }].forEach((bad) => {
    assert.equal(validatePayload(bad).ok, false, JSON.stringify(bad));
  });
});

test('an error response from the script is reported as a server error', () => {
  assert.equal(validatePayload({ ok: false, error: 'MISSING_COLUMNS' }).error, 'SERVER_ERROR');
});

test('too many rows is rejected', () => {
  assert.equal(validatePayload(good(new Array(501).fill(full))).ok, false);
});

test('unknown fields are dropped and non-text values become text or empty', () => {
  const out = validatePayload(good([{ ...full, secret: 'leak', task: 42, owner: { a: 1 }, note: null }]));
  assert.deepEqual(Object.keys(out.rows[0]).sort(), ['due', 'id', 'lane', 'note', 'owner', 'status', 'task']);
  assert.equal(out.rows[0].task, '42');
  assert.equal(out.rows[0].owner, '');
  assert.equal(out.rows[0].note, '');
});

test('rows that are not objects or have no id are skipped', () => {
  const out = validatePayload(good([null, 'x', [], { ...full, id: '' }, full]));
  assert.equal(out.rows.length, 1);
});

test('an inherited property name in the data cannot add fields', () => {
  const evil = JSON.parse('{"__proto__": {"id": "X"}, "id": "T1"}');
  const out = validatePayload(good([evil]));
  assert.equal(out.rows[0].id, 'T1');
  assert.equal(({}).id, undefined);
});

test('the page code draws sheet text with textContent and never innerHTML', () => {
  const raw = fs.readFileSync(path.join(__dirname, '../web/app.js'), 'utf8');
  // Comments may mention these words; only real code counts.
  const code = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.equal(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(code), false);
});

test('the page sets a content security policy that blocks inline scripts', () => {
  const html = fs.readFileSync(path.join(__dirname, '../web/index.html'), 'utf8');
  assert.match(html, /Content-Security-Policy/);
  assert.match(html, /script-src 'self'/);
  assert.equal(/<script(?![^>]*\ssrc=)[^>]*>/.test(html), false, 'inline script found');
});
