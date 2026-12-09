# Notification reader — headless, READ-ONLY (BrowserOS neo)

Run by a wrapper with `claude -p`, nobody watching. You only READ the LinkedIn notifications page and write one
JSON file. You never click, type, react, comment or publish; no scrolling clicks either. You do not touch
Telegram, `.env` files or tokens. If something is unclear or fails, write what you saw into `error` and stop.

Input (first line of the prompt): `OUT=<path>`.

Browser: BrowserOS neo (load in ONE ToolSearch call:
`select:mcp__browseros-neo__tabs,mcp__browseros-neo__evaluate_in_page`). Neo is signed in to Cenk's MAIN account.
Open ONE tab of your own (`tabs` action "new", url `https://www.linkedin.com/notifications/`), run the script below
with `evaluate_in_page` (`page`, `code` = the script as is, `maxChars` 40000), close the tab (`tabs` action "close").
Never touch another tab. `run` and `act` are denied.

```js
return (() => { const seen = new Set(); const items = [];
  for (const c of document.querySelectorAll('div[componentkey]')) {
    const text = c.innerText.replace(/\s+/g, ' ').trim(); if (text.length < 20 || text.length > 2500 || seen.has(text)) continue; seen.add(text);
    const href = [...c.querySelectorAll('a')].map((a) => a.href).find((h) => /highlighted|commentUrn|replyUrn|\/feed\/update\//.test(h) && !/\/in\//.test(h)) || '';
    let q = {}; try { q = Object.fromEntries(new URL(href).searchParams); } catch (e) {}
    const urn = (k) => decodeURIComponent(q[k] || '');
    const upd = urn('highlightedUpdateUrn') || ((/urn:li:(?:activity|share|ugcPost):\d+/.exec(decodeURIComponent(href)) || [])[0] || '');
    const m = /(\d+)\s*(sn|dk|dakika|saat|sa|gün|hf|hafta|ay)\b/i.exec(text.slice(-40));
    items.push({text: text.slice(0, 300), age_text: m ? m[0] : '', update_urn: upd,
      comment_urn: urn('highlightedCommentUrn') || urn('commentUrn') || urn('replyUrn') || urn('dashCommentUrn'), href: href.slice(0, 400)});
  } return JSON.stringify(items); })()
```

Write `OUT` as `{"read_at": "<ISO>", "error": null, "items": [<the array, unchanged>]}`. Do not classify, filter or
edit items; the wrapper does that. 0 items is a valid result only if the page shows the notification list; if the page
is a login/checkpoint/CAPTCHA page write `"error": "login"` and `"items": []`. Any other failure: `"error": "<one short sentence>"`.
Never read any file other than this prompt.
