/**
 * app.js: loads the shared list when the page opens and again when the
 * Refresh button is pressed. Everything from the sheet is drawn with
 * textContent, never innerHTML, so sheet text cannot run as code.
 */
(function () {
  'use strict';

  var cfg = window.APP_CONFIG || {};
  var demo = !cfg.endpointUrl;
  var url = demo ? cfg.demoDataUrl : cfg.endpointUrl;
  var timeoutMs = cfg.timeoutMs || 10000;

  var listEl = document.getElementById('list');
  var statusEl = document.getElementById('status');
  var emptyEl = document.getElementById('empty');
  var buttonEl = document.getElementById('refresh');
  var bannerEl = document.getElementById('demo-banner');

  // Fixed lookup: the CSS class comes from this table, never from sheet text.
  var STATUS_CLASS = {
    'not started': 'st-open',
    'in progress': 'st-progress',
    'waiting on someone': 'st-wait',
    'done': 'st-done'
  };

  var lastRows = null;
  var loading = false;

  function setStatus(text) { statusEl.textContent = text; }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) { node.className = className; }
    if (text) { node.textContent = text; }
    return node;
  }

  function render(rows) {
    listEl.replaceChildren();
    emptyEl.hidden = rows.length !== 0;
    rows.forEach(function (row) {
      var li = el('li', 'card');
      var top = el('div', 'card-top');
      top.appendChild(el('h2', 'task', row.task));
      var cls = STATUS_CLASS[row.status.toLowerCase()] || 'st-other';
      top.appendChild(el('span', 'pill ' + cls, row.status || 'No status'));
      li.appendChild(top);

      var meta = [row.lane, row.owner, row.due ? 'Due ' + row.due : ''].filter(Boolean).join(' · ');
      if (meta) { li.appendChild(el('p', 'meta', meta)); }
      if (row.note) { li.appendChild(el('p', 'note', row.note)); }
      listEl.appendChild(li);
    });
  }

  function load() {
    if (loading) { return; } // one request at a time, so a double tap does nothing
    loading = true;
    buttonEl.disabled = true;
    setStatus('Loading…');

    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, timeoutMs);

    fetch(url, { cache: 'no-store', signal: controller.signal })
      .then(function (res) {
        if (!res.ok) { throw new Error('http'); }
        return res.json();
      })
      .then(function (data) {
        var checked = window.Payload.validatePayload(data);
        if (!checked.ok) { throw new Error(checked.error); }
        lastRows = checked.rows;
        render(lastRows);
        setStatus('Updated ' + new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
      })
      .catch(function () {
        var keep = lastRows ? ' Showing the last version you saw.' : '';
        setStatus((navigator.onLine ? 'Could not load the latest.' : 'You are offline.') + keep + (lastRows ? '' : ' Try Refresh.'));
      })
      .then(function () {
        clearTimeout(timer);
        loading = false;
        buttonEl.disabled = false;
      });
  }

  bannerEl.hidden = !demo;
  buttonEl.addEventListener('click', load);
  window.addEventListener('online', load);
  window.addEventListener('offline', function () {
    setStatus('You are offline.' + (lastRows ? ' Showing the last version you saw.' : ''));
  });
  load();
})();
