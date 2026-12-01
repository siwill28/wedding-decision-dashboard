/**
 * Code.js: the Google Apps Script web app.
 *
 * It reads the private tracker and returns shared rows as JSON. It only ever
 * reads. There is no doPost, so there is nothing to submit twice.
 *
 * Settings live in Script Properties (Project Settings in the Apps Script
 * editor), never in this file:
 *   SHEET_ID         id of the private tracker spreadsheet            (required)
 *   TAB_NAME         tab to read, default "Master Tracker"
 *   NOTIFY_EMAIL     where problem alerts go                           (required for alerts)
 *   NOTIFY_ON_RUN    "yes" to also get a short note after each daily check
 *
 * Deploy settings (Deploy > New deployment > Web app):
 *   Execute as: Me.  Who has access: Anyone.
 * "Anyone" is needed so a page on GitHub can call it. Because of that, the
 * response contains only the allowlisted fields of rows marked Yes (see
 * shared-rows.js), and the tracker itself is never exposed.
 */

var CACHE_KEY = 'shared-rows-v1';
var CACHE_SECONDS = 30;
var ALERT_THROTTLE_MS = 20 * 60 * 60 * 1000;

function getSettings_() {
  var p = PropertiesService.getScriptProperties();
  return {
    sheetId: p.getProperty('SHEET_ID'),
    tab: p.getProperty('TAB_NAME') || 'Master Tracker',
    notifyEmail: p.getProperty('NOTIFY_EMAIL'),
    notifyOnRun: p.getProperty('NOTIFY_ON_RUN') === 'yes'
  };
}

function readShared_() {
  var s = getSettings_();
  if (!s.sheetId) { return { ok: false, rows: [], error: 'NOT_CONFIGURED', missing: [] }; }
  var sheet = SpreadsheetApp.openById(s.sheetId).getSheetByName(s.tab);
  if (!sheet) { return { ok: false, rows: [], error: 'TAB_NOT_FOUND', missing: [] }; }
  return buildSharedRows(sheet.getDataRange().getDisplayValues());
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get(CACHE_KEY);
  if (hit) { return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON); }

  var result;
  try {
    result = readShared_();
  } catch (err) {
    result = { ok: false, rows: [], error: 'READ_FAILED', missing: [] };
  }

  if (!result.ok) {
    // Log the error code only. No sheet content, names or addresses in logs.
    console.error('read failed: ' + result.error);
    alert_(result.error, result.missing);
    return json_({ ok: false, error: result.error });
  }

  var body = JSON.stringify({ ok: true, updatedAt: new Date().toISOString(), rows: result.rows });
  cache.put(CACHE_KEY, body, CACHE_SECONDS);
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}

/** Email an alert, at most once per ALERT_THROTTLE_MS. Subject and body hold codes only. */
function alert_(code, missing) {
  var s = getSettings_();
  if (!s.notifyEmail) { return; }
  var props = PropertiesService.getScriptProperties();
  var last = Number(props.getProperty('LAST_ALERT_AT') || 0);
  if (Date.now() - last < ALERT_THROTTLE_MS) { return; }
  props.setProperty('LAST_ALERT_AT', String(Date.now()));
  var detail = missing && missing.length ? '\nMissing headers: ' + missing.join(', ') : '';
  MailApp.sendEmail(s.notifyEmail, 'Wedding dashboard problem: ' + code,
    'The dashboard script could not read the tracker.\nCode: ' + code + detail +
    '\nTime: ' + new Date().toISOString() +
    '\nCheck that the tab and column headers were not renamed.');
}

/** Run daily by a trigger. Checks the tracker still matches what the script expects. */
function healthCheck() {
  var result;
  try {
    result = readShared_();
  } catch (err) {
    result = { ok: false, rows: [], error: 'READ_FAILED', missing: [] };
  }
  if (result.ok) {
    console.log('health check ok, shared rows: ' + result.rows.length);
    var s = getSettings_();
    if (s.notifyOnRun && s.notifyEmail) {
      MailApp.sendEmail(s.notifyEmail, 'Wedding dashboard check ran: OK',
        'Daily check passed at ' + new Date().toISOString() + '. Shared rows: ' + result.rows.length + '.');
    }
  } else {
    console.error('health check failed: ' + result.error);
    alert_(result.error, result.missing);
  }
}

/** Run once by hand to schedule the daily check (about 7 AM in the script's time zone). */
function installDailyCheck() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'healthCheck') { ScriptApp.deleteTrigger(t); }
  });
  ScriptApp.newTrigger('healthCheck').timeBased().everyDays(1).atHour(7).create();
}
