# Changelog

All notable changes to this project. Dates are Pacific time.

## 0.1.0 · December 1, 2026

First working slice.

- Apps Script reader that returns only rows flagged Yes and only allowlisted columns, matched by header name.
- Header check that stops and emails an alert if a required column is renamed or removed.
- Daily health check with optional "it ran" email.
- Phone-first page with load, Refresh, empty, error and offline states, and a demo mode with fake data.
- Response validation, text-only rendering and a content security policy.
- Private-string scan with a pre-commit hook and a GitHub Actions workflow.
- 32 automated tests, including contrast measurements for the palette.
