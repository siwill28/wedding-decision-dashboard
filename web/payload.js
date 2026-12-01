/**
 * payload.js: checks what the page receives before it draws anything.
 * The page never trusts the response shape. Anything unexpected is rejected
 * or reduced to plain strings. Drawing is done with textContent in app.js, so
 * text from the sheet is never treated as HTML.
 */
(function (root) {
  'use strict';

  var FIELDS = ['id', 'lane', 'task', 'owner', 'due', 'status', 'note'];
  var MAX_ROWS = 500;
  var MAX_LEN = 300;

  function clean(v) {
    var s = typeof v === 'string' ? v : (typeof v === 'number' ? String(v) : '');
    return s.length > MAX_LEN ? s.slice(0, MAX_LEN) : s;
  }

  function validatePayload(payload) {
    if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
      return { ok: false, error: 'BAD_RESPONSE', rows: [] };
    }
    if (payload.ok !== true) {
      return { ok: false, error: 'SERVER_ERROR', rows: [] };
    }
    if (!Array.isArray(payload.rows) || payload.rows.length > MAX_ROWS) {
      return { ok: false, error: 'BAD_RESPONSE', rows: [] };
    }
    var rows = [];
    payload.rows.forEach(function (row) {
      if (row === null || typeof row !== 'object' || Array.isArray(row)) { return; }
      var out = {};
      FIELDS.forEach(function (f) { out[f] = clean(Object.prototype.hasOwnProperty.call(row, f) ? row[f] : ''); });
      if (out.id !== '') { rows.push(out); }
    });
    return { ok: true, error: null, rows: rows, updatedAt: clean(payload.updatedAt) };
  }

  var api = { validatePayload: validatePayload };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  else { root.Payload = api; }
})(typeof window !== 'undefined' ? window : this);
