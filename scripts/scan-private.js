#!/usr/bin/env node
/**
 * scan-private.js: looks for things that must never be committed.
 *
 * Built-in patterns: email addresses, phone numbers, street addresses, links to
 * private Google files and script endpoints, and common key formats.
 * Your own list: words and phrases that are private to you (names, venues) go in
 * private-strings.local.txt (ignored by git, one per line) or in the
 * PRIVATE_STRINGS environment variable (newline separated), which is how CI gets them.
 *
 * Output names the file, line and kind of match only. It never prints the text
 * it matched, so the scan's own log holds no private data.
 *
 * Usage:
 *   node scripts/scan-private.js            scan every file git tracks or could track
 *   node scripts/scan-private.js --staged   scan only what is staged (pre-commit)
 * Exit code 1 if anything is found.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SKIP_DIRS = new Set(['.git', 'node_modules']);
const TEXT_EXT = /\.(js|json|md|html|css|txt|yml|yaml|gs|sh)$|^\.[a-z]+$|^pre-commit$/i;
const ALLOWED_EMAIL_DOMAINS = /@(example\.(com|org|net)|users\.noreply\.github\.com)$/i;

const PATTERNS = [
  { name: 'email address', regex: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g, allow: (m) => ALLOWED_EMAIL_DOMAINS.test(m) },
  { name: 'phone number', regex: /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/g },
  { name: 'street address', regex: /\b\d{1,5}\s+(?:[A-Z][a-z]+\s+){1,3}(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Way|Court|Ct)\b/g },
  { name: 'private Google file link', regex: /docs\.google\.com\/(?:spreadsheets|document|presentation)\/d\/[A-Za-z0-9_-]{20,}/g },
  { name: 'Apps Script endpoint', regex: /script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}/g },
  { name: 'AWS key', regex: /AKIA[0-9A-Z]{16}/g },
  { name: 'GitHub token', regex: /gh[pousr]_[A-Za-z0-9]{30,}/g },
  { name: 'private key block', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { name: 'hardcoded secret', regex: /(?:api[_-]?key|secret|token|password)\s*[:=]\s*['"][^'"\s]{12,}['"]/gi }
];

function loadPrivateWords(env, localFile) {
  const lines = [];
  if (env && env.trim()) { lines.push(...env.split('\n')); }
  try { lines.push(...fs.readFileSync(localFile, 'utf8').split('\n')); } catch (e) { /* no local file is fine */ }
  return lines.map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
}

function escapeRegex(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

/** Returns [{line, kind}] for one file's text. Never returns the matched text. */
function scanText(text, privateWords = []) {
  const findings = [];
  const wordRegexes = privateWords.map((w) => ({ w, re: new RegExp('(?<![A-Za-z0-9])' + escapeRegex(w) + '(?![A-Za-z0-9])', 'i') }));
  text.split('\n').forEach((lineText, i) => {
    PATTERNS.forEach((p) => {
      p.regex.lastIndex = 0;
      let m;
      while ((m = p.regex.exec(lineText)) !== null) {
        if (!(p.allow && p.allow(m[0]))) { findings.push({ line: i + 1, kind: p.name }); break; }
      }
    });
    wordRegexes.forEach(({ re }) => { if (re.test(lineText)) { findings.push({ line: i + 1, kind: 'private word list' }); } });
  });
  return findings;
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) { continue; }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { walk(full, out); }
    else if (TEXT_EXT.test(entry.name)) { out.push(full); }
  }
  return out;
}

function stagedFiles() {
  const names = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACM'], { cwd: ROOT, encoding: 'utf8' })
    .split('\n').filter(Boolean);
  return names.map((name) => ({
    name,
    text: execFileSync('git', ['show', ':' + name], { cwd: ROOT, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 })
  }));
}

function main() {
  const staged = process.argv.includes('--staged');
  const words = loadPrivateWords(process.env.PRIVATE_STRINGS, path.join(ROOT, 'private-strings.local.txt'));
  const files = staged
    ? stagedFiles()
    : walk(ROOT).filter((f) => path.basename(f) !== 'private-strings.local.txt')
        .map((f) => ({ name: path.relative(ROOT, f), text: fs.readFileSync(f, 'utf8') }));

  let total = 0;
  files.forEach(({ name, text }) => {
    scanText(text, words).forEach((f) => { total += 1; console.error(`${name}:${f.line}  ${f.kind}`); });
  });

  const mode = staged ? 'staged files' : 'all files';
  if (total > 0) {
    console.error(`\nPrivate-string scan FAILED: ${total} finding(s) in ${mode}. Nothing was printed from the matches.`);
    process.exit(1);
  }
  console.log(`Private-string scan passed: ${files.length} ${mode} checked, ${words.length} private word(s) in the list.`);
}

if (require.main === module) { main(); }
module.exports = { scanText, loadPrivateWords };
