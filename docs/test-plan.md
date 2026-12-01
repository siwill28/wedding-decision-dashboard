# Test plan

Version 0.1.0 · December 1, 2026, 1:56 PM PT

This lists every check for the dashboard and how it is run. Someone new to the project can follow it.

## Automated (run with `npm test` and `npm run scan`)

| What | File |
|---|---|
| Only Yes rows, only allowed columns, Notes never included | tests/shared-rows.test.js |
| Renamed or missing headers fail loudly, reordered columns still work | tests/shared-rows.test.js |
| Long text cut, control characters removed, row cap | tests/shared-rows.test.js |
| Response shape checks, unknown fields dropped, no innerHTML, CSP present | tests/payload.test.js |
| Private strings (emails, phones, addresses, file links, keys, private words) caught, matches never printed | tests/scan.test.js |
| Palette contrast meets 4.5 to 1 | tests/contrast.test.js |

## Manual flows (before sharing anything, on a phone and on a laptop)

1. Open the page. The list appears and the status says "Updated".
2. Change a task's status in the sheet. Press Refresh. The change appears within about 30 seconds.
3. Set a row's share flag to No. Refresh. The row disappears.
4. Type `<b>test</b>` into a shared note. Refresh. The page shows the tags as plain text.
5. Turn on airplane mode and press Refresh. The page says it is offline and keeps the last list.
6. Rename a required header in the sheet. Wait for the next check or open the script URL. An alert email arrives with a code and no sheet content. Rename it back.
7. Press Tab once. Focus lands on Refresh. Press Enter. It refreshes.
8. Zoom the page to 200 percent. Nothing is cut off or overlapping.
9. Open the page source and the script's response. Confirm nothing private appears: no Notes text, no costs, no phone numbers or email addresses.

## Done when

All automated checks pass, every manual flow above passes on a phone and a laptop, and the private-string scan is clean.
