# Competitor post reader — headless, READ-ONLY (Claude in Chrome)

Run by a wrapper with `claude -p --chrome`, nobody watching. You only READ LinkedIn pages and write one JSON
file. You never click, type, comment, react, follow, send or publish. You do not touch Telegram,
`.env` files or tokens. If something is unclear or a step fails, record it in the JSON (`error`)
and move on; do not improvise.

Inputs (first lines of the prompt): `WATCH=<path>` (JSON array of targets `{key, name, kind, url}`) and `OUT=<path>`.

Browser: Claude in Chrome (moved from BrowserOS Neo on 2026-12-04, Cenk: Neo's second account logged out).
Chrome is signed in to Cenk's MAIN account; posts are public, so that is enough. Load the tools in ONE call:
ToolSearch `select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__tabs_create_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__javascript_tool,mcp__claude-in-chrome__tabs_close_mcp`.
Open ONE tab of your own (`tabs_create_mcp`), navigate it to each URL in turn, close it at the end. Never touch
Cenk's other tabs. Read the DOM only with `javascript_tool` (the read-only scripts below). One target at a time.

## Steps for each target (list page, then only the FRESH posts)
1. Navigate to the target `url`. For `kind: "company"` first run `window.scrollBy(0, 600)` in `javascript_tool`.
2. Run this in `javascript_tool`; it decides login and freshness, nothing else does:
```js
await new Promise(r => setTimeout(r, 4500));
if (/login|checkpoint|authwall/.test(location.href)) 'LOGIN'; else {
const ids = [...new Set([...document.documentElement.outerHTML.matchAll(/urn:li:activity:(\d{15,25})/g)].map((m) => m[1]))]
  .sort((a, b) => (BigInt(b) > BigInt(a) ? 1 : -1)).slice(0, 6);
const now = Date.now();
const fresh = ids.filter((id) => (now - Number(BigInt(id) >> 22n)) / 3600e3 <= 12).slice(0, 2);
JSON.stringify({ids: ids.length, fresh, title: document.title}); }
```
   `LOGIN` or a sign-in/CAPTCHA page: `error: "login"` for this target and stop reading all further targets.
   A title saying the page does not exist: `error: "gone"`, continue. Only `activity` ids; ignore `share` and
   `ugcPost` ids (same posts under other ids).
3. For each fresh id (at most 2 per target) navigate to `https://www.linkedin.com/feed/update/urn:li:activity:<id>/`
   and run:
```js
await new Promise(r => setTimeout(r, 3500));
(() => { const t = document.body.innerText; const s = Math.max(0, t.indexOf('Faaliyet akışı gönderisi'));
  return t.slice(s, s + 4500); })()
```
   Do not click "daha fazla"/"see more". Keep the text exactly as returned as `page_text`: do not translate,
   shorten, summarize or fix it. If the tool output is cut, store it in `window.__P` and read it in two halves.
4. Close your tab at the end. Write `OUT` as JSON:
   `{"read_at": "<ISO>", "pages": [{"key": "<from watch>", "error": null, "list_ids": <number>, "posts": [{"id": "<id>", "urn": "urn:li:activity:<id>", "url": "https://www.linkedin.com/feed/update/urn:li:activity:<id>/", "page_text": "<...>"}]}]}`.
   One entry per target you actually tried, in watch order; `posts` is `[]` when nothing is fresh
   (that is the normal case). Copy `key` from the watch item. Add nothing else.

## Failure conditions
- Chrome tools missing or the extension not connected: write `OUT` with one page `{"key": "<first key>", "error": "chrome: <one short sentence>", "list_ids": 0, "posts": []}` and stop.
- Login, checkpoint or CAPTCHA: `error: "login"` for that target, stop, still write `OUT` with what you have.
- A page is gone: `error: "gone"`, continue.
- Any other failure: `error: "<one short sentence>"`, continue.
- Never write anything from outside the page into `OUT`. Never read any file other than `WATCH`.
- Take at most the first 25 targets of `WATCH`.
