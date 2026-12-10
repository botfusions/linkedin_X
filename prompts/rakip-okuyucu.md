# Competitor post reader — headless, READ-ONLY (BrowserOS neo)

Run by a wrapper with `claude -p`, nobody watching. You only READ LinkedIn pages and write one JSON
file. You never click, type, comment, react, follow, send or publish. You do not touch Telegram,
`.env` files or tokens. If something is unclear or a step fails, record it in the JSON (`error`)
and move on; do not improvise.

Inputs (first lines of the prompt): `WATCH=<path>` (JSON array of targets `{key, name, kind, url}`) and `OUT=<path>`.

Browser: BrowserOS neo (moved back from Claude in Chrome on 2026-12-05 so the run keeps the long-lived token;
Chrome-era prompt: `.bak-chrome-20261205`). Neo is signed in to Cenk's MAIN account; everything here is public. Load the
tools in ONE call: ToolSearch `select:mcp__browseros-neo__tabs,mcp__browseros-neo__navigate,mcp__browseros-neo__evaluate_in_page`.
Open ONE tab of your own (`tabs` action "new", url = the first URL; it returns a `page` id), go to each further URL with
`navigate` (action "url", same `page`), and close it with `tabs` action "close" at the end. Never touch any other tab. Memory rule (2026-12-10, neo grew to 15 GB): after every 5 pages/items, close your tab with `tabs` action "close" and open a fresh one with `tabs` action "new" before the next URL.
Read the DOM only with `evaluate_in_page` (`page`, `code` = one of the read-only scripts below, pasted as is; each one
ends with `return`). `act` and `run` are denied for this run. One target at a time.

## Steps for each target (list page, then only the FRESH posts)
1. Navigate to the target `url`. For `kind: "company"` first run `window.scrollBy(0, 600); return 1` in `evaluate_in_page`.
2. Run this in `evaluate_in_page`; it decides login and freshness, nothing else does:
```js
await new Promise(r => setTimeout(r, 4500));
if (/login|checkpoint|authwall/.test(location.href)) return 'LOGIN';
const ids = [...new Set([...document.documentElement.outerHTML.matchAll(/urn:li:activity:(\d{15,25})/g)].map((m) => m[1]))]
  .sort((a, b) => (BigInt(b) > BigInt(a) ? 1 : -1)).slice(0, 6);
const now = Date.now();
const fresh = ids.filter((id) => (now - Number(BigInt(id) >> 22n)) / 3600e3 <= 12).slice(0, 2);
return JSON.stringify({ids: ids.length, id_list: ids, fresh, title: document.title});
```
   `LOGIN` or a sign-in/CAPTCHA page: `error: "login"` for this target and stop reading all further targets.
   A title saying the page does not exist: `error: "gone"`, continue. Only `activity` ids; ignore `share` and
   `ugcPost` ids (same posts under other ids).
3. For each fresh id (at most 2 per target) navigate to `https://www.linkedin.com/feed/update/urn:li:activity:<id>/`
   and run:
```js
await new Promise(r => setTimeout(r, 3500));
return (() => { const t = document.body.innerText; const s = Math.max(0, t.indexOf('Faaliyet akışı gönderisi'));
  return t.slice(s, s + 4500); })()
```
   Do not click "daha fazla"/"see more". Keep the text exactly as returned as `page_text`: do not translate,
   shorten, summarize or fix it. If the result is cut, call again with `maxChars` 40000.
   Then, on the same page, run this once to list the visible commenters (read-only; it does not click anything):
```js
window.scrollBy(0, 1200); await new Promise(r => setTimeout(r, 2500));
return (() => { const by = new Map();
for (const a of document.querySelectorAll('a[href*="/in/"]')) { const u = decodeURIComponent(a.href.split('?')[0]); (by.get(u) || by.set(u, []).get(u)).push(a); }
const res = [];
for (const [u, as] of by) {
  const a = as.slice().sort((x, y) => y.innerText.length - x.innerText.length)[0];
  if (!a.innerText.trim()) continue;  // avatar-only links are sidebar or reactions, not commenters
  let c = a, n = 0; while (c.parentElement && n < 6 && c.innerText.split('\n').filter((s) => s.trim()).length < 4) { c = c.parentElement; n++; }
  const L = c.innerText.split('\n').map((s) => s.trim()).filter(Boolean);
  res.push({profile: u, name: (L[0] || '').replace(/, Doğrulandı Profili.*$/, '').slice(0, 80), headline: (L.find((s, i) => i > 1 && !/^[•·]/.test(s) && !/^\d+\.?$/.test(s)) || '').slice(0, 200)});
}
return JSON.stringify(res.slice(0, 40)); })()
```
   Put the parsed array in the post entry as `commenters`. Drop the post author (the first profile on the page) and
   Cenk (`ömer-cenk-tokgöz`, `cenk-tokgoz-82010992`). Never open a commenter's profile.
4. Close your tab at the end. Write `OUT` as JSON:
   `{"read_at": "<ISO>", "pages": [{"key": "<from watch>", "error": null, "list_ids": <number>, "id_list": ["<the id_list strings from the script, unchanged, newest first>"], "posts": [{"id": "<id>", "urn": "urn:li:activity:<id>", "url": "https://www.linkedin.com/feed/update/urn:li:activity:<id>/", "page_text": "<...>", "commenters": [{"profile": "<url>", "name": "<...>", "headline": "<...>"}]}]}]}`.
   One entry per target you actually tried, in watch order; `posts` is `[]` when nothing is fresh
   (that is the normal case). Copy `key` from the watch item. Add nothing else.

## Failure conditions
- Neo tools missing or neo not reachable: write `OUT` with one page `{"key": "<first key>", "error": "neo: <one short sentence>", "list_ids": 0, "posts": []}` and stop.
- Login, checkpoint or CAPTCHA: `error: "login"` for that target, stop, still write `OUT` with what you have.
- A page is gone: `error: "gone"`, continue.
- Any other failure: `error: "<one short sentence>"`, continue.
- Never write anything from outside the page into `OUT`. Never read any file other than `WATCH`.
- Take at most the first 25 targets of `WATCH`.
