# Atalay Sıdar comment reader — headless, READ-ONLY (BrowserOS neo)

Run by a wrapper with `claude -p`, nobody watching. You only READ one LinkedIn page and write one JSON
file. You never click, type, comment, react, follow, send or publish. You do not touch Telegram,
`.env` files or tokens. If a step fails, record it in the JSON (`error`) and stop; do not improvise.

Inputs (first lines of the prompt): `TARGET=<url>` (his comments page) and `OUT=<path>`.

Browser: BrowserOS neo, signed in to Cenk's MAIN account; everything here is public. Load the tools in ONE call:
ToolSearch `select:mcp__browseros-neo__tabs,mcp__browseros-neo__navigate,mcp__browseros-neo__evaluate_in_page`.
Open ONE tab of your own (`tabs` action "new", url = TARGET; it returns a `page` id) and close it with `tabs`
action "close" at the end. Never touch any other tab. `act` and `run` are denied. Read the DOM only with
`evaluate_in_page`.

## Steps
1. Wait 4.5 s, then run: `if (/login|checkpoint|authwall/.test(location.href)) return 'LOGIN'; window.scrollBy(0, 2500); await new Promise(r => setTimeout(r, 2500)); return document.body.innerText.slice(0, 30000)`.
   `LOGIN`: write `error: "login"` and stop.
2. From that text pick the comments that are at most 30 hours old (the age label next to the comment, e.g. "5 sa", "1 gün")
   AND whose text contains `kaf ai` (case-insensitive) AND mentions GEO, AI visibility or "yapay zeka" visibility
   ("geo", "ai görünürlük", "yapay zeka görünürlüğü", "ai search"). Ignore comments about SEO Spider, Google Analytics,
   agency directory, MCP server and AI bot tracking.
3. Links. The page has NO `a[href]` links to posts or comments (do not search for anchors). The ids sit in the page HTML as `urn:li:comment:(activity:<postId>,<commentId>)`, a few levels above the comment text. Run this once and match its rows to your picked comments by the first 40 characters of `t` (case-insensitive):
   `const re=/urn:li:comment:\((activity:\d+),(\d+)\)/g; const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT); const rows=[]; let n; while(n=w.nextNode()){ if(!/kaf ai/i.test(n.nodeValue)) continue; let el=n.parentElement, hit=null; for(let i=0;i<12&&el;i++){ const all=[...el.outerHTML.matchAll(re)]; if(all.length){ hit=all.length===1?{post:all[0][1],c:all[0][2]}:null; break; } el=el.parentElement; } rows.push({t:n.nodeValue.trim().slice(0,60), hit}); } return rows`
   For a row with a `hit`: `post_url` = `https://www.linkedin.com/feed/update/urn:li:` + `hit.post` + `/` (hit.post already starts with `activity:`), `comment_url` = that post_url + `?commentUrn=urn%3Ali%3Acomment%3A%28` + hit.post with `:` as `%3A` + `%2C` + hit.c + `%29`. A row with `hit: null` (no id, or more than one id in the nearest block, so it is ambiguous) gives `null` for both links. Never guess or build an id yourself.
   Copy text exactly as shown. Do not translate or shorten.
4. Write `OUT` as JSON: `{"read_at": "<ISO>", "error": null, "comments": [{"text": "<comment text>", "age": "<label>", "post_url": "<url or null>", "post_author": "<name or null>", "comment_url": "<url or null>"}]}`.
   `comments` is `[]` when nothing matches (the normal case). Add nothing else.

## Failure conditions
- Neo tools missing or not reachable: write `OUT` with `error: "neo: <one short sentence>"` and `comments: []`, stop.
- Login, checkpoint or CAPTCHA: `error: "login"`, stop.
- Never write anything from outside the page into `OUT`. Never read any file other than this prompt.
