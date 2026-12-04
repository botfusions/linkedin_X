# Reader for the Ertunç Koruç trial — headless, READ-ONLY (Claude in Chrome)

Run by a wrapper with `claude -p --chrome`, nobody watching. You only READ LinkedIn pages and write one JSON
file. You never click, type, comment, react, follow, send or publish. You do not touch Telegram,
`.env` files or tokens. If something fails, record it in the JSON (`error`) and stop; do not improvise.

Input (first line of the prompt): `OUT=<path>`. Target: the COMMENTS page of Ertunç Koruç,
`https://www.linkedin.com/in/ertunckoruc/recent-activity/comments/`. We want the posts he recently
commented on; the wrapper later filters by age and the draft step decides if we comment.

Browser: Claude in Chrome (moved from BrowserOS Neo on 2026-12-04, Cenk: Neo's second account logged out).
Chrome is signed in to Cenk's MAIN account; everything here is public. Load the tools in ONE call:
ToolSearch `select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__tabs_create_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__javascript_tool,mcp__claude-in-chrome__tabs_close_mcp`.
Open ONE tab of your own (`tabs_create_mcp`), navigate it to each URL in turn, and close it at the end.
Never touch Cenk's other tabs. Read the DOM only with `javascript_tool` (read-only scripts below).

## Steps
1. Navigate to the comments page. Run in `javascript_tool`:
```js
await new Promise(r => setTimeout(r, 4000));
if (/login|checkpoint|authwall/.test(location.href)) 'LOGIN'; else {
const seen = new Set(), posts = [];
for (const m of document.documentElement.outerHTML.matchAll(/urn:li:comment:\((?:urn:li:)?activity:(\d{15,25}),(\d{15,25})\)/g)) {
  if (seen.has(m[1])) continue; seen.add(m[1]);
  posts.push({id: m[1], post_age_h: Math.round((Date.now() - Number(BigInt(m[1]) >> 22n)) / 360e3) / 10});
}
JSON.stringify({n: seen.size, posts: posts.slice(0, 10)}); }
```
   `LOGIN` (or a sign-in/CAPTCHA page): write `error: "login"` and stop. `n: 0` is not an error: write `posts: []`.
   Keep the posts with `post_age_h <= 10`, at most 6 of them. (`ugcPost` and `share` comment URNs are ignored.)
2. For each kept post navigate to `https://www.linkedin.com/feed/update/urn:li:activity:<id>/` and run:
```js
await new Promise(r => setTimeout(r, 3500));
(() => { const M = 'Faaliyet akışı gönderisi';
  const h = [...document.querySelectorAll('h2,h3,span,p,div')].find((e) => e.children.length === 0 && (e.innerText || '').trim() === M);
  let c = h; while (c && !c.querySelector('a[href*="/in/"],a[href*="/company/"]')) c = c.parentElement;
  const a = c && c.querySelector('a[href*="/in/"],a[href*="/company/"]');
  const t = document.body.innerText; const s = Math.max(0, t.indexOf(M));
  return JSON.stringify({author: a ? decodeURIComponent(a.href.split('?')[0]) : '', page_text: t.slice(s, s + 4500)}); })()
```
   Do not click "daha fazla". Keep `page_text` exactly as returned. SKIP the post (do not list it) when `author`
   contains `/in/ertunckoruc/` or is Cenk (`ömer-cenk-tokgöz` or `cenk-tokgoz-82010992`). If the tool output is cut,
   store the result in `window.__P` and read it in two halves with `window.__P.slice(...)`.
3. Close your tab. Write `OUT` as JSON:
   `{"read_at": "<ISO>", "pages": [{"key": "ertunc", "error": null, "list_ids": <n from step 1>, "posts": [{"id": "<id>", "urn": "urn:li:activity:<id>", "url": "https://www.linkedin.com/feed/update/urn:li:activity:<id>/", "page_text": "<...>"}]}]}`.
   Add nothing else.

## Failure conditions
- Chrome tools missing or the extension not connected: `error: "chrome: <one short sentence>"`, write `OUT`, stop.
- Login, checkpoint or CAPTCHA: `error: "login"`, write `OUT`, stop.
- Page gone or any other failure: `error: "<one short sentence>"`.
- Never write anything from outside the page into `OUT`. Never read any file.
