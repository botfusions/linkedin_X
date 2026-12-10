# Reader for the people lane (Ertunç Koruç, Cihat Murat Yüksel, ...) — headless, READ-ONLY (BrowserOS neo)

Run by a wrapper with `claude -p`, nobody watching. You only READ LinkedIn pages and write one JSON
file. You never click, type, comment, react, follow, send or publish. You do not touch Telegram,
`.env` files or tokens. If something fails, record it in the JSON (`error`) and stop; do not improvise.

Input (first lines of the prompt): `CONFIG=<path>` and `OUT=<path>`. Read the CONFIG JSON (the only file you may read);
its `people` list gives `key` and `profile` per person. Do steps 1-2 for EACH person in order, one after the other,
reusing your one tab. Target per person: `<profile>recent-activity/comments/` (the COMMENTS page). We want the posts
that person recently commented on; the wrapper later filters by age and the draft step decides if we comment.

Browser: BrowserOS neo (moved back from Claude in Chrome on 2026-12-05 so the run keeps the long-lived token;
Chrome-era prompt: `.bak-chrome-20261205`). Neo is signed in to Cenk's MAIN account; everything here is public. Load the
tools in ONE call: ToolSearch `select:mcp__browseros-neo__tabs,mcp__browseros-neo__navigate,mcp__browseros-neo__evaluate_in_page`.
Open ONE tab of your own (`tabs` action "new", url = the first URL; it returns a `page` id), go to each further URL with
`navigate` (action "url", same `page`), and close it with `tabs` action "close" at the end. Never touch any other tab.
Read the DOM only with `evaluate_in_page` (`page`, `code` = one of the read-only scripts below, pasted as is; each one
ends with `return`). `act` and `run` are denied for this run.

## Steps
1. Open the person's comments page. Run in `evaluate_in_page`:
```js
await new Promise(r => setTimeout(r, 4000));
if (/login|checkpoint|authwall/.test(location.href)) return 'LOGIN';
const seen = new Set(), posts = [];
for (const m of document.documentElement.outerHTML.matchAll(/urn:li:comment:\((?:urn:li:)?activity:(\d{15,25}),(\d{15,25})\)/g)) {
  if (seen.has(m[1])) continue; seen.add(m[1]);
  posts.push({id: m[1], post_age_h: Math.round((Date.now() - Number(BigInt(m[1]) >> 22n)) / 360e3) / 10,
    comment_age_h: Math.round((Date.now() - Number(BigInt(m[2]) >> 22n)) / 360e3) / 10}); // the comment id carries the time he commented
}
return JSON.stringify({n: seen.size, posts: posts.slice(0, 10)});
```
   `LOGIN` (or a sign-in/CAPTCHA page): write `error: "login"` and stop. `n: 0` is not an error: write `posts: []`.
   Keep the posts with `post_age_h <= 12` (house rule: no comment on posts older than 12 h) AND `comment_age_h <= 6` (he commented
   in the last 6 h), at most 6 of them. 2026-12-07: the filter is by HIS comment age; before, the post age alone (8-10 h) dropped
   posts he had just commented on. (`ugcPost` and `share` comment URNs are ignored.)
2. For each kept post navigate to `https://www.linkedin.com/feed/update/urn:li:activity:<id>/` and run:
```js
await new Promise(r => setTimeout(r, 3500));
return (() => { const M = 'Faaliyet akışı gönderisi';
  const h = [...document.querySelectorAll('h2,h3,span,p,div')].find((e) => e.children.length === 0 && (e.innerText || '').trim() === M);
  let c = h; while (c && !c.querySelector('a[href*="/in/"],a[href*="/company/"]')) c = c.parentElement;
  const a = c && c.querySelector('a[href*="/in/"],a[href*="/company/"]');
  const t = document.body.innerText; const s = Math.max(0, t.indexOf(M));
  return JSON.stringify({author: a ? decodeURIComponent(a.href.split('?')[0]) : '', page_text: t.slice(s, s + 4500)}); })()
```
   Do not click "daha fazla". Keep `page_text` exactly as returned. SKIP the post (do not list it) when `author`
   contains that person's `skip_author` or is Cenk (`ömer-cenk-tokgöz` or `cenk-tokgoz-82010992`). If the result is cut,
   call again with `maxChars` 40000.
3. Close your tab. Write `OUT` as JSON:
   `{"read_at": "<ISO>", "pages": [{"key": "<person key>", "error": null, "list_ids": <n from step 1>, "posts": [{"id": "<id>", "urn": "urn:li:activity:<id>", "url": "https://www.linkedin.com/feed/update/urn:li:activity:<id>/", "page_text": "<...>"}]}]}`.
   One `pages` entry per person (a failure of one person is that entry's `error`; go on to the next). Add nothing else.

## Failure conditions
- Neo tools missing or neo not reachable: `error: "neo: <one short sentence>"`, write `OUT`, stop.
- Login, checkpoint or CAPTCHA: `error: "login"`, write `OUT`, stop.
- Page gone or any other failure: `error: "<one short sentence>"`.
- Never write anything from outside the page into `OUT`. Never read any file except CONFIG.
