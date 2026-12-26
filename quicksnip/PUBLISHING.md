# QuickSnip: how to publish and get paid

## What it is
A Chrome (MV3) text expander. Type `;shortcut` then Space in any text box and it becomes your saved text.
Free: 10 snippets. Pro: unlimited snippets plus import/export, one-time license key.
Everything is stored locally in `chrome.storage.local`. No backend, no analytics, no servers to run.

## Steps that need YOUR account or money (I will not do these without your go-ahead)
1. **Chrome Web Store developer account**: one-time US$5 registration fee, needs your Google account and identity verification.
2. **Gumroad account** (or Lemon Squeezy): create a product "QuickSnip Pro", price about $9, tick "Generate a unique license key per sale".
   Gumroad pays out to your bank or PayPal; check that payouts work for Pakistan before relying on it. Lemon Squeezy and Paddle are alternatives.
3. Put the product ID and product URL into `config.js` (`GUMROAD_PRODUCT_ID`, `BUY_URL`), rebuild the zip, then upload.

Note: the Chrome Web Store's own payments were shut down in 2020, so selling through an outside processor like this is the normal way.

## Test it locally before uploading
1. Open `chrome://extensions`, switch on Developer mode, click **Load unpacked**, choose this `quicksnip` folder.
2. Click the extension icon, add a snippet like `;hello`, then type `;hello ` in Gmail or any text box.
3. Licensing only works once `config.js` has a real Gumroad product ID.

## Free stores: Edge and Firefox (no fee)
Build all three packages with `cd tools && node build.mjs`. Output goes to `dist/`:
- `quicksnip-chrome.zip` for the Chrome Web Store ($5 one-time).
- `quicksnip-edge.zip` for Microsoft Edge Add-ons (free). Same code as Chrome.
  Register at https://partner.microsoft.com/dashboard/microsoftedge (free developer account), upload the zip, reuse the listing text and screenshots below.
- `quicksnip-firefox.zip` for Firefox Add-ons / AMO (free). Same code plus a Firefox manifest (add-on id `quicksnip@atronm.com`, name shortened to 45 characters).
  Register at https://addons.mozilla.org/developers/. Firefox asks the user to grant access to api.gumroad.com the first time they activate a key; that prompt is built in.

### Automated tests (run before every upload)
`cd tools && npm i` once, then:
- `node ../test/lib.test.js` unit tests for matching and variables.
- `node e2e.mjs chrome "<chrome.exe>" ../dist/chrome` and `node e2e.mjs edge "<msedge.exe>" ../dist/edge`: 31 checks in a real browser. They load the built extension, drive the popup, type with a real keyboard and cover limits, licensing (with a mocked Gumroad), import, persistence and downgrade.
- `npx web-ext lint --source-dir ../dist/firefox`: Mozilla's validator.
Tested so far: Chrome 158 and Edge, 31/31 each; Firefox lint clean. Firefox itself was not run (not installed on this machine), so open it once with `web-ext run` before submitting.

## Store listing (copy and paste)
**Name:** QuickSnip - Text Expander for Freelancers & Sales

**Short description (132 max):** Type ;proposal and a space to insert your saved reply, proposal or follow-up. Works in Gmail, LinkedIn, Upwork, Fiverr.

**Description:**
Stop retyping the same messages.

QuickSnip is a lightweight text expander. Save your common replies, proposals, follow-ups and signatures, then insert them anywhere by typing a short code and pressing Space.

How it works
- Save a snippet, for example `;proposal`
- Type `;proposal` and a space in Gmail, LinkedIn, Upwork, Fiverr, Slack on the web, or any text box
- Your full text appears

Features
- Works in normal text boxes and rich-text editors such as Gmail
- Multi-line snippets and dynamic variables: {date} {time} {day} {month} {year}
- Starter templates for freelancers and sales outreach
- Free plan: 10 snippets
- Pro (one-time purchase): unlimited snippets, import and export
- Private: your snippets stay in your browser. No account, no tracking, nothing is sent anywhere

**Single purpose (Web Store review field):** Expand user-defined text shortcuts into saved text while typing.

**Permission justifications (review fields):**
- `storage`: saves the user's snippets and license state on their device.
- Content script on all http/https pages: needed to detect a typed shortcut in whatever text box the user is using. Page content is never read or transmitted.
- `https://api.gumroad.com/*`: verifies a purchased license key.

## Privacy policy (host this text at any public URL, for example a page on your portfolio, and paste the link)
QuickSnip does not collect, transmit or sell personal data. Snippets and settings are stored locally in your browser through chrome.storage. The extension reads what you type only inside your browser to detect your own shortcuts, and never sends it anywhere. If you enter a license key, it is sent to Gumroad (api.gumroad.com) solely to check that it is valid. Contact: moizahmad6886@gmail.com

## Assets still needed for the listing
- Screenshots (1280x800): popup with snippets, a Gmail compose box before and after expansion.
- Small promo tile 440x280 (optional but helps ranking).
- Support email (use the one above or a dedicated one).

## Getting your first users and sales
- Post a short demo GIF in r/freelance, r/Upwork, r/Fiverr and r/gmail (read each subreddit's self-promotion rule first).
- Add a "Free Chrome tool for freelancers" section to your portfolio and your Fiverr/Upwork profile bios.
- Reviews drive store ranking, so ask early users for one.
- Honest expectation: text expanders are a crowded category (Text Blaze, Magical, TextExpander are free or established). Revenue depends on distribution. Treat this as a low-cost experiment, not a guaranteed income.

## Ideas for v1.1
- {clipboard} and {cursor} variables
- Cloud sync across devices for Pro (needs a backend)
- Snippet folders and a quick search popup
