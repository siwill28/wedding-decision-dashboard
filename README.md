# Wedding decision dashboard

Version 0.1.0 · December 1, 2026, 1:54 PM PT · Status: first working slice

A small web page that shows the shared part of a private planning spreadsheet. The planner keeps working in the spreadsheet. The page updates from it. Everything private stays in the spreadsheet and never reaches the page.

This repository holds code and fake demo data only. It contains no real names, addresses, phone numbers, emails or links to real files. A scan enforces that before every commit.

## What it does today

- Reads the planner's private tracker through a small Google Apps Script.
- Sends the page only the rows marked "Yes" in a share column, and only these fields: ID, Lane, Task, Owner, Due, Status and a separate "Shared note".
- The private Notes column is never read by the script, so it cannot leak.
- The page loads the latest data when it opens, and again when you press Refresh.
- Works on a phone first, with large buttons, keyboard use, and clear messages for loading, nothing shared, error and offline.

Not built yet: the decision screens (pick this or that), saving picks, the compare view, a deploy workflow, and a license choice.

## How it fits together

```
Private Google Sheet  ->  Apps Script (reads, filters, returns JSON)  ->  Web page (draws it)
   planner edits here      only shared rows and allowed columns          text only, no HTML
```

| Part | Where | Job |
|---|---|---|
| `apps-script/shared-rows.js` | runs in Apps Script and in Node tests | Decides which rows and columns may leave the sheet |
| `apps-script/Code.js` | Apps Script | Reads the sheet, caches for 30 seconds, emails an alert if something breaks, runs a daily check |
| `web/` | any static host, such as GitHub Pages | The page |
| `scripts/scan-private.js` | your computer and CI | Blocks commits that contain private strings |
| `tests/` | Node | 32 automated checks |

### Why it is built this way

- **Allowlist, not blocklist.** The script copies named columns. A new private column added to the sheet later is never shared by accident.
- **Headers matched by name.** Reordering or adding columns is safe. Renaming a required header stops the script, and it emails an alert, instead of guessing.
- **The page never trusts the data.** It checks the shape of every response and draws text with `textContent`, so text typed into the sheet cannot run as code. A content security policy blocks inline scripts as a second layer.
- **Read only.** The script has no way to receive data, so there are no duplicate submissions to handle yet.

## Running the checks

You need Node 20 or newer. There is nothing to install.

```
npm test        # 32 unit checks
npm run scan    # private-string scan
git config core.hooksPath .githooks   # once, so the scan runs before every commit
```

To try the page with the fake data, serve the `web/` folder with any static server and open `index.html`. With no endpoint set, it runs in demo mode and says so at the top.

## Using it with a real sheet (summary)

1. Create an Apps Script project and paste in `apps-script/shared-rows.js` and `apps-script/Code.js`.
2. In Project Settings, add Script Properties: `SHEET_ID`, optionally `TAB_NAME`, `NOTIFY_EMAIL`, and `NOTIFY_ON_RUN`.
3. Deploy as a web app: Execute as **Me**, access **Anyone**. This is required so a page on another site can call it, which is why the script returns only allowlisted fields of shared rows.
4. Run `installDailyCheck` once to schedule the daily check.
5. Put the web app URL in the deployed copy of `web/config.js`, not in this repository.

The sheet needs these headers on the tab: ID, Lane, Task, Owner, Due, Status, `Share with Des and Taylor?`, and `Shared note (what Des and Taylor see)`. Other columns are ignored.

## Privacy and security notes

- Anyone who has the web app URL can read the shared rows. The page itself is public. Treat shared rows as information you would be fine with the link-holders seeing.
- Alerts and logs contain error codes only. No sheet content, names or addresses are written to logs or emails.
- Settings and the alert email address live in Apps Script's Script Properties and in repository secrets, never in files here.
- Your own private words (names, venues) go in `private-strings.local.txt`, which git ignores, or in a `PRIVATE_STRINGS` repository secret for CI.

## Known limits

- The 30 second cache means a sheet edit can take up to about 30 seconds to show.
- Apps Script has daily usage limits. Check the current numbers before relying on heavy traffic.
- Cross-site loading from a GitHub-hosted page to the deployed script has not been tested against a real deployment yet.
