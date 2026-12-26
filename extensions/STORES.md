# Atronm extensions: PageMD, TimeSlip, ZoneSnap

Build: `npm i` once, then `node build.mjs`. Zips land in `dist/` as `<name>-chrome.zip`, `-edge.zip`, `-firefox.zip`.
Test: `npm test` (unit tests + real-browser smoke tests), `node smoke.mjs edge`, `node pagemd/test/inject.mjs`.
Free stores: Microsoft Edge Add-ons and Firefox Add-ons cost nothing. Chrome Web Store is a one-time $5 fee.

Each extension has no backend, collects nothing and shows a small "Built by Atronm" link in its popup. They are free: the goal is distribution, reviews and leads for your custom extension and AI agent services, not direct sales.

Privacy policy (same text for all three; host it at one public URL):
> This extension does not collect, transmit or sell personal data. Everything it stores stays in your browser (chrome.storage). It makes no network requests. Contact: moizahmad6886@gmail.com

---
## PageMD - Copy Page as Markdown for AI
**Short description:** Copy any web page or selected text as clean Markdown, ready to paste into ChatGPT or Claude. Runs locally.
**Description:** Pasting a web page into an AI chat gives you menus, ads and clutter. PageMD converts the readable part of the page into clean Markdown: headings, links, lists, tables, code blocks. One click copies it, or saves a .md file. Shows an estimate of the token count. Works on the page you are on only when you click the button; nothing is uploaded.
**Single purpose:** Convert the current page or selection to Markdown.
**Permissions:** `activeTab` and `scripting`, to read the page the user is on, only after they click the toolbar button.

## TimeSlip - Simple Time Tracker for Freelancers
**Short description:** One-click project timer with hourly rates, weekly totals and CSV export for invoices. No account.
**Description:** Pick a project, press Start. TimeSlip keeps timing even when the popup is closed, remembers each project's hourly rate, shows today's and this week's totals and earnings, and exports a CSV you can drop into an invoice. Data stays in your browser.
**Single purpose:** Track time spent on projects.
**Permissions:** `storage`, to save entries on the device.

## ZoneSnap - Time Zone Converter for Remote Work
**Short description:** Type a meeting time once and see it in all your clients' time zones. Handles daylight saving and day changes.
**Description:** Working with clients in other countries? Enter a time and date, choose your zone, and ZoneSnap shows it in every zone you saved, flags "next day" or "previous day", and copies a ready-to-send summary. Daylight saving is handled automatically.
**Single purpose:** Convert a time between time zones.
**Permissions:** `storage`, to remember your chosen zones.

## Assets still needed
1280x800 screenshots of each popup (I can generate them the same way as QuickSnip's).

## Known notes
- Firefox's validator reports "unsafe innerHTML" warnings for TimeSlip and ZoneSnap. All inserted values are escaped or come from fixed lists, so they are warnings, not errors. A reviewer may ask; the answer is above.
- Firefox itself was not run here (not installed). Linted with Mozilla's `web-ext`; run `web-ext run` once before submitting.
- PageMD's real toolbar-click flow (activeTab) cannot be automated; its injection code is tested with a temporary host-permission copy.
