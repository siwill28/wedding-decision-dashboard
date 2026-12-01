/**
 * shared-rows.js
 *
 * Pure logic with no Google services in it, so it can be unit tested in Node
 * and pasted into Apps Script unchanged.
 *
 * It turns the raw values of the private tracker tab into the only rows and
 * columns the shared page may ever receive. Two rules do the work:
 *   1. A row is included only if its share flag says Yes.
 *   2. Only the columns listed in OUTPUT_FIELDS are copied. The private Notes
 *      column is never read, so it cannot leak by mistake.
 *
 * Columns are found by header name, not position, so adding or reordering
 * columns in the sheet does not break anything. Renaming a required header does,
 * on purpose: the script stops and reports it instead of guessing.
 */

var HEADERS = {
  id: 'ID',
  lane: 'Lane',
  task: 'Task',
  owner: 'Owner',
  due: 'Due',
  status: 'Status',
  shareFlag: 'Share with Des and Taylor?',
  sharedNote: 'Shared note (what Des and Taylor see)'
};

// Output field name -> header it is read from. Notes is deliberately absent.
var OUTPUT_FIELDS = {
  id: 'id',
  lane: 'lane',
  task: 'task',
  owner: 'owner',
  due: 'due',
  status: 'status',
  note: 'sharedNote'
};

var MAX_FIELD_LENGTH = 300;
var MAX_ROWS = 500;

function toText_(value) {
  var s = value === null || value === undefined ? '' : String(value);
  // Control characters become spaces; the page also uses textContent, so this
  // is a second layer, not the only one.
  s = s.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return s.length > MAX_FIELD_LENGTH ? s.slice(0, MAX_FIELD_LENGTH) : s;
}

/**
 * @param {Array<Array<*>>} values  Display values of the tab, header row first.
 * @return {{ok: boolean, rows: Array<Object>, error: (string|null), missing: Array<string>}}
 */
function buildSharedRows(values) {
  if (!Array.isArray(values) || values.length === 0 || !Array.isArray(values[0])) {
    return { ok: false, rows: [], error: 'EMPTY_SHEET', missing: [] };
  }

  var headerRow = values[0].map(function (h) { return toText_(h); });
  var index = {};
  var missing = [];
  Object.keys(HEADERS).forEach(function (key) {
    var at = headerRow.indexOf(HEADERS[key]);
    if (at === -1) {
      missing.push(HEADERS[key]);
    } else {
      index[key] = at;
    }
  });
  if (missing.length > 0) {
    return { ok: false, rows: [], error: 'MISSING_COLUMNS', missing: missing };
  }

  var rows = [];
  for (var r = 1; r < values.length && rows.length < MAX_ROWS; r++) {
    var line = values[r];
    if (!Array.isArray(line)) { continue; }
    var flag = toText_(line[index.shareFlag]).toLowerCase();
    if (flag !== 'yes') { continue; }
    var id = toText_(line[index.id]);
    if (id === '') { continue; }

    var out = {};
    Object.keys(OUTPUT_FIELDS).forEach(function (field) {
      out[field] = toText_(line[index[OUTPUT_FIELDS[field]]]);
    });
    rows.push(out);
  }
  return { ok: true, rows: rows, error: null, missing: [] };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { buildSharedRows: buildSharedRows, HEADERS: HEADERS, OUTPUT_FIELDS: OUTPUT_FIELDS, MAX_FIELD_LENGTH: MAX_FIELD_LENGTH, MAX_ROWS: MAX_ROWS };
}
