'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSharedRows, HEADERS, MAX_FIELD_LENGTH, MAX_ROWS } = require('../apps-script/shared-rows.js');

const header = ['ID', 'Lane', 'Task', 'Owner', 'Due', 'Status', 'Priority', HEADERS.shareFlag, 'Notes', HEADERS.sharedNote];
const row = (over = {}) => {
  const base = { ID: 'T1', Lane: 'Ceremony', Task: 'Pick a spot', Owner: 'Sam', Due: 'Jan 4', Status: 'Not started', Priority: 'High', Share: 'Yes', Notes: 'PRIVATE-NOTE-TEXT', Shared: 'Safe note' };
  const r = Object.assign(base, over);
  return [r.ID, r.Lane, r.Task, r.Owner, r.Due, r.Status, r.Priority, r.Share, r.Notes, r.Shared];
};

test('only rows flagged Yes are returned', () => {
  const out = buildSharedRows([header, row({ ID: 'A', Share: 'Yes' }), row({ ID: 'B', Share: 'No' }), row({ ID: 'C', Share: '' })]);
  assert.equal(out.ok, true);
  assert.deepEqual(out.rows.map((r) => r.id), ['A']);
});

test('the flag ignores case and spaces but nothing looser', () => {
  const out = buildSharedRows([header, row({ ID: 'A', Share: ' yes ' }), row({ ID: 'B', Share: 'YES' }), row({ ID: 'C', Share: 'yes please' }), row({ ID: 'D', Share: 'Y' })]);
  assert.deepEqual(out.rows.map((r) => r.id), ['A', 'B']);
});

test('the private Notes column never appears in the output', () => {
  const out = buildSharedRows([header, row()]);
  assert.equal(JSON.stringify(out).includes('PRIVATE-NOTE-TEXT'), false);
  assert.equal(out.rows[0].note, 'Safe note');
});

test('priority and other unlisted columns are not copied', () => {
  const out = buildSharedRows([header, row()]);
  assert.deepEqual(Object.keys(out.rows[0]).sort(), ['due', 'id', 'lane', 'note', 'owner', 'status', 'task']);
});

test('reordered and extra columns still work because headers are matched by name', () => {
  const shuffled = ['Extra', ...header].reverse();
  const r = row();
  const line = ['x', ...r].reverse();
  const out = buildSharedRows([shuffled, line]);
  assert.equal(out.ok, true);
  assert.equal(out.rows[0].task, 'Pick a spot');
  assert.equal(out.rows[0].note, 'Safe note');
});

test('a renamed required header stops everything and names what is missing', () => {
  const broken = header.map((h) => (h === 'Status' ? 'State' : h));
  const out = buildSharedRows([broken, row()]);
  assert.equal(out.ok, false);
  assert.equal(out.error, 'MISSING_COLUMNS');
  assert.deepEqual(out.missing, ['Status']);
  assert.deepEqual(out.rows, []);
});

test('the shared note column is required, so it cannot silently fall back to Notes', () => {
  const noShared = header.filter((h) => h !== HEADERS.sharedNote);
  const out = buildSharedRows([noShared, row().slice(0, 9)]);
  assert.equal(out.ok, false);
  assert.deepEqual(out.missing, [HEADERS.sharedNote]);
});

test('empty or malformed input fails cleanly', () => {
  [[], null, undefined, 'text', [[]], [null]].forEach((bad) => {
    const out = buildSharedRows(bad);
    assert.equal(out.ok, false, JSON.stringify(bad));
  });
});

test('rows without an ID are skipped', () => {
  const out = buildSharedRows([header, row({ ID: '' }), row({ ID: 'Z' })]);
  assert.deepEqual(out.rows.map((r) => r.id), ['Z']);
});

test('long text is cut and control characters become spaces', () => {
  const out = buildSharedRows([header, row({ Task: 'a'.repeat(MAX_FIELD_LENGTH + 50), Shared: 'line1\nline2\u0000end' })]);
  assert.equal(out.rows[0].task.length, MAX_FIELD_LENGTH);
  assert.equal(out.rows[0].note, 'line1 line2 end');
});

test('markup in the sheet is passed through as plain text, not altered or executed', () => {
  const script = '<img src=x onerror=alert(1)>';
  const out = buildSharedRows([header, row({ Task: script })]);
  assert.equal(out.rows[0].task, script);
});

test('short rows with missing cells give empty strings, not errors', () => {
  const out = buildSharedRows([header, ['T9', 'Lane', 'Task', 'Owner', 'Due', 'Status', 'High', 'Yes']]);
  assert.equal(out.ok, true);
  assert.equal(out.rows[0].note, '');
});

test('the number of rows is capped', () => {
  const many = [header];
  for (let i = 0; i < MAX_ROWS + 20; i++) { many.push(row({ ID: 'T' + i })); }
  assert.equal(buildSharedRows(many).rows.length, MAX_ROWS);
});
