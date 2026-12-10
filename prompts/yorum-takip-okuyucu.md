# Comment reader — headless, READ-ONLY (BrowserOS neo)

Run by a wrapper with `claude -p`, nobody watching. You only READ LinkedIn pages and write one JSON
file. You never type, comment, react, send or publish. The ONLY clicks you may make are the comment sort
switch ("En ilgili" -> "En yeni", step 2) and the reply expander ("Expand replies"); both only change what
the page shows. You do not touch Telegram, `.env` files or tokens. If something is unclear or a step
fails, write what you saw into the JSON (`error`) and stop; do not improvise.

Inputs (first lines of the prompt): `WATCH=<path>` (JSON array from `node scripts/linkedin-yorum-takip.mjs --watch ...`) and `OUT=<path>` (where to write the result).

Browser: BrowserOS neo (tools `mcp__browseros-neo__*`; load them in ONE ToolSearch call:
`select:mcp__browseros-neo__tabs,mcp__browseros-neo__navigate,mcp__browseros-neo__evaluate_in_page,mcp__browseros-neo__act`).
Neo is signed in to Cenk's MAIN LinkedIn account (since 2026-12-05; Chrome-era prompt: `.bak-chrome-20261205`,
older neo prompt for the second account: `.bak-neo-20261203`). Open ONE tab of your own (`tabs` action "new",
url = the first URL; it returns a `page` id), go to each further URL with `navigate` (action "url", same `page`),
and close it with `tabs` action "close" at the end. Never touch any other tab. Memory rule (2026-12-10, neo grew to 15 GB): after every 5 pages/items, close your tab with `tabs` action "close" and open a fresh one with `tabs` action "new" before the next URL. Run every script below with
`evaluate_in_page` (`page`, `code` = the script pasted as is; each one ends with `return`). The only clicks are
`act` with kind "click_at", `x`/`y` = the CSS px a script returned, `diff` "summary". `run` is denied.

## Steps
1. Read `WATCH`. Take at most 10 items (the list is already newest first).
2. For each item: open the url (first item: `tabs` new; later ones: `navigate`). If the page shows a login or checkpoint page, see Failure conditions.
   MANDATORY, every page: switch the comment order to newest. LinkedIn's default "En ilgili" view HIDES
   comments (2026-12-03 it hid a comment on our own post; a run that skipped this step missed it). Only
   trusted mouse clicks work (JS `.click()` does not apply the sort), so click by coordinate with `act` click_at
   (native input; tested on neo 2026-12-05):
   a. `evaluate_in_page` with SORT_LOCATE (below, label "En ilgili"). `null` = no sort control (0-1 comments):
      skip to the extraction. Otherwise it scrolled the control into view and returned `{x, y, vw}` in CSS px.
   b. `act` kind "click_at" at `round(x)`, `round(y)` (opens the menu).
   c. `evaluate_in_page` with SORT_LOCATE for label "En yeni" (it picks the menu item inside the viewport),
      `act` click_at it the same way.
   d. Check with `evaluate_in_page` (body text always contains a hidden "En yeni", so check the control itself):
      `await new Promise(r => setTimeout(r, 2000)); return [...document.querySelectorAll('p')].some(p => p.offsetParent && p.innerText.trim() === 'En yeni' && p.getBoundingClientRect().width < 100)`.
      If false after one retry of
      a-c, still extract (keep `error` null, an error makes the wrapper skip the page) and add
      `"sort_failed": true` to that page.
   SORT_LOCATE (replace LABEL):
   ```js
   return (() => { const L = 'LABEL'; const els = [...document.querySelectorAll('p,div')].filter((e) => e.offsetParent &&
     (e.innerText || '').trim().startsWith(L) && e.children.length < 3 && e.getBoundingClientRect().width < 300);
     const e = els.find((x) => { const r = x.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }) || els[0];
     if (!e) return null; if (L === 'En ilgili') e.scrollIntoView({block: 'center'});
     const r = e.getBoundingClientRect(); return JSON.stringify({x: r.x + r.width / 2, y: r.y + r.height / 2, vw: innerWidth}); })()
   ```
   Then, ONLY for items whose `kind` is `our_comment`, expand hidden replies (below), then run the
   extraction below with `evaluate_in_page`.
3. Write `OUT` as JSON: `{"read_at": "<ISO>", "pages": [{"url", "kind", "our_comment_urn", "error", "has_more", "comments": [...]}]}`.
   Copy `kind` and `our_comment_urn` from the watch item. Do not add anything else (except `sort_failed`, step 2d).

## Expand replies (only `kind: our_comment`)
LinkedIn shows just the newest reply of a thread; older ones sit behind "Önceki yanıtları göster". Locate them
with `evaluate_in_page`:
`return JSON.stringify([...document.querySelectorAll('button')].filter((b) => b.offsetParent && /yanıt(lar)?ı?\s*(göster|gör)/i.test(b.innerText) && !/Yanıtla/.test(b.innerText)).slice(0, 1).map((b) => { b.scrollIntoView({block: 'center'}); const r = b.getBoundingClientRect(); return {x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2)}; }))`
It returns at most one button. `act` click_at it, locate again, repeat: at most 3 clicks in all, then wait 1.5 s
(`await new Promise(r => setTimeout(r, 1500)); return 1`). Click nothing else, ever (no "Yanıtla", "Beğen", "Takip Et", "Daha fazla").

## Extraction (paste into `evaluate_in_page`)
The block stores the result in `window.__C` and returns the count. Then read it in slices with
`return JSON.stringify(window.__C.slice(k, k + 5))` for k = 0, 5, 10, ... until `[]` (pass `maxChars` 40000).
```js
window.__C = [...document.querySelectorAll('[componentkey^="replaceableComment_urn:li:comment"]')].map((n, i) => {
  const m = /\((?:urn:li:)?(activity|share|ugcPost):(\d+),(\d+)\)/.exec(n.getAttribute('componentkey'));
  if (!m) return null;
  const profiles = [];   // unique /in/ slugs in page order: [0] = author, [1] = who a reply is addressed to
  for (const a of n.querySelectorAll('a[href*="linkedin.com/in/"]')) { const mm = /\/in\/([^"?\/]+)/.exec(a.href); if (mm) { const sl = decodeURIComponent(mm[1]); if (!profiles.includes(sl)) profiles.push(sl); } }
  const lines = n.innerText.split('\n').map((s) => s.trim()).filter(Boolean);
  return {
    position: i,
    urn: `urn:li:comment:(urn:li:${m[1]}:${m[2]},${m[3]})`,   // API form, ready for parent_comment
    profile: profiles[0] || '', profiles,
    author: lines.includes('Yazar') ? lines[0] : (lines[1] || lines[0] || ''),  // others start with "<name>, Doğrulandı Profili"
    author_badge: lines.includes('Yazar') ? 'Yazar' : '',
    age_text: lines.find((s) => /^\d+\s*(dk|sa|saat|gün|hf|hafta|ay|yıl|sn|dakika)\b/i.test(s)) || '',
    text_lines: lines,                             // raw lines; the clean-up below turns them into the fields
  };
}).filter(Boolean);
return window.__C.length;
```
`headline` is the line right before `age_text`. `has_more`: true if `document.body.innerText` matches
`/daha fazla yorum|yanıtları? gör/i` after you finished (check it with `evaluate_in_page`).

## Clean-up before writing (do this in your own head, no tool needed)
- `text`: the comment body only. Drop the header lines (author, badge, headline, age), and the trailing
  UI lines ("Çeviriyi göster", "Beğen", "Yanıtla", bare numbers). Keep the body lines joined with a space.
  Never drop part of a real sentence. Do not translate, shorten or fix the text.
- `by_us`: true when `profile` is `ömer-cenk-tokgöz-0918ab373` (the main account), else false.
  Comments by the second account (`cenk-tokgoz-82010992`) are also ours: by_us true.
- `reply_count`: if the last lines of the node are two numbers, they are likes then replies; otherwise null.
  If you are not sure, null. Never guess.
- Text lines are also the trailing UI lines like "Doğrulandı Profili", "• 1.", "Takip Et", "N tepki", "N gösterim": drop them from `text`.
- Drop `text_lines`. Keep: `position`, `urn`, `profile`, `profiles`, `author`, `author_badge`, `headline`, `age_text`, `text`, `by_us`, `reply_count`.
- `has_more`: true if the page text contains "daha fazla yorum" or "yanıtı gör" / "yanıtları gör" (check with `evaluate_in_page`) after you finished. Do not click anything beyond the expander rule.

## Known limit (do not try to solve it)
A reply sits at the same DOM level as its parent comment: nesting is not visible. Do not write a
`parent` field. Order (`position`) and `profiles` are all you give (the wrapper works out who replied to whom).

## Failure conditions
- A page redirects to a login or checkpoint page, or shows a CAPTCHA: write `"error": "login"` for it and read no further pages. Do not try to sign in.
- A page is gone ("bu sayfa yok" or similar): `"error": "gone"`, continue with the next one.
- Any other failure: `"error": "<one short sentence>"`, continue.
- Never write personal data from outside the page into `OUT`. Never read any file other than `WATCH`.
