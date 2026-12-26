# Atronm extensions: PageMD, TimeSlip, ZoneSnap, PickColor, TabStash, FocusGuard

Build: `npm i` once, then `node build.mjs`. Zips land in `dist/` as `<name>-chrome.zip`, `-edge.zip`, `-firefox.zip`.
Test: `npm test` (unit tests + real-browser smoke tests), `node smoke.mjs edge`, `node pagemd/test/inject.mjs`.
Free stores: Microsoft Edge Add-ons and Firefox Add-ons cost nothing. Chrome Web Store is a one-time $5 fee.

Each extension has no backend, collects nothing and shows a small "Built by Atronm" link in its popup. They are free: the goal is distribution, reviews and leads for your custom extension and AI agent services, not direct sales.

Privacy policy (same text for all six; host it at one public URL):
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

## PickColor - Eyedropper, Palette and Contrast Checker
**Short description:** Pick any color from your screen, copy HEX, RGB or HSL in one click, generate shades and check WCAG contrast.
**Description:** PickColor is a fast color picker for designers, developers and anyone who needs an exact color. Click "Pick color from screen" and click anywhere on your screen: images, videos, other apps. You get HEX, RGB and HSL ready to copy with one click. It also generates 9 shades of the color, checks WCAG AA/AAA contrast against any background, remembers your last 24 colors, and understands pasted colors like #1a73e8, rgb(26,115,232) or hsl(214,82%,51%). No tracking, no account, no network requests.
**Single purpose:** Pick, convert and check colors.
**Permissions:** `storage`, to remember your recent colors on this device. (The eyedropper uses the browser's built-in EyeDropper API and needs no permission. Not available in Firefox: the popup says so and the color box and paste field still work.)

## TabStash - Save Tabs, Close Duplicates, Free Memory
**Short description:** Save all open tabs in one click, restore them later and close duplicate tabs. Nothing lost, no account.
**Description:** Too many tabs? TabStash saves every tab in the current window as one list and closes them, which frees memory and clears your head. Restore the whole list in a new window, open a single saved page, search across everything you stashed, or copy it all as Markdown. "Close duplicates" removes repeated tabs (it ignores #fragments and tracking parameters like utm_source, keeps the one you are viewing, and never closes pinned tabs). Everything stays in your browser.
**Single purpose:** Save and restore groups of tabs, and close duplicate tabs.
**Permissions:** `tabs`, to read the title and address of your open tabs so they can be saved and de-duplicated, and to close/open tabs when you click a button. `storage`, to keep your saved tabs on this device.

## FocusGuard - Website Blocker and Pomodoro Timer
**Short description:** Block distracting websites while you work. Pomodoro focus sessions, daily stats and a calm block page.
**Description:** Add the sites that waste your time (one click adds the usual suspects), then start a focus session. For 25 minutes (you choose) those sites are blocked and replaced by a calm page that shows how long is left. When the session ends, blocking pauses for a short break and the next session can begin. Choose to block only during focus sessions, always, or pause blocking. See today's sessions, focus minutes and blocked visits. The badge shows minutes left. Subdomains are blocked too. No account, no tracking, nothing leaves your browser.
**Single purpose:** Block user-chosen websites during focus sessions.
**Permissions:** `declarativeNetRequest` plus site access (`<all_urls>`): the browser only lets an extension redirect a site to its block page if it has access to that site, and the user can choose any site to block. FocusGuard never reads page content. `storage` keeps your list and stats on this device; `alarms` ends the focus/break timer when the popup is closed.

## Assets
1280x800 screenshots for all six are in `store/` (`node store/shots.mjs` for the first three, `node store/shots2.mjs` for PickColor, TabStash, FocusGuard). Icons: `node tools/icons.mjs`.

## Known notes
- Firefox's validator reports "unsafe innerHTML" warnings for TimeSlip and ZoneSnap. All inserted values are escaped or come from fixed lists, so they are warnings, not errors. A reviewer may ask; the answer is above.
- Firefox itself was not run here (not installed). Linted with Mozilla's `web-ext`; run `web-ext run` once before submitting.
- FocusGuard's broad site access (`<all_urls>`) will trigger an "in-depth review" on the Chrome Web Store (a few days longer). The justification above is the one to paste into the permissions form.
- The EyeDropper itself (PickColor) cannot run headless; everything around it is tested. Click it once by hand before submitting.
- PageMD's real toolbar-click flow (activeTab) cannot be automated; its injection code is tested with a temporary host-permission copy.
