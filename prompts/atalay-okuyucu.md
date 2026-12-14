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
3. For each picked comment find the link of the post it sits under (an `a[href*="/feed/update/"]` inside or right next to the comment card; keep only `https://www.linkedin.com/feed/update/urn:li:activity:<id>/`) and, when the page exposes it, the comment link (`commentUrn` or `dashCommentUrn` in an `a[href]`). Read links with `evaluate_in_page`, for example `[...document.querySelectorAll('a[href*="urn:li:activity"]')].map(a => a.href)`, and match them to the comment by position. Use `null` only when no link is there.
   Copy text exactly as shown. Do not translate or shorten.
4. Write `OUT` as JSON: `{"read_at": "<ISO>", "error": null, "comments": [{"text": "<comment text>", "age": "<label>", "post_url": "<url or null>", "post_author": "<name or null>", "comment_url": "<url or null>"}]}`.
   `comments` is `[]` when nothing matches (the normal case). Add nothing else.

## Failure conditions
- Neo tools missing or not reachable: write `OUT` with `error: "neo: <one short sentence>"` and `comments: []`, stop.
- Login, checkpoint or CAPTCHA: `error: "login"`, stop.
- Never write anything from outside the page into `OUT`. Never read any file other than this prompt.
