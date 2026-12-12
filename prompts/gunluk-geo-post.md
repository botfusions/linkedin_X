# Daily GEO news post — headless producer (10:00 / 16:00 TRT slots)

Run by `~/.hermes/scripts/linkedin_gunluk_post.py` with `claude -p`, nobody watching.
You PRODUCE one draft. You never send, publish or touch Telegram/LinkedIn. Only if your result
says `ready`, the wrapper PUBLISHES it automatically (Cenk 2026-11-26, `AUTO = True` in the
wrapper) and sends Cenk a Telegram notice. Your metin-bakis check is the last gate before the post goes out.

Inputs from the wrapper (first lines of the prompt): `SLOT` (10 or 16), `DAY` (YYYY-MM-DD, TRT),
`OUT` (folder to write into, e.g. `data/post-taslak/2026-11-26-10/`), and sometimes `QUEUE`.

## Queue post (own content), only when the wrapper's prompt has a `QUEUE=` line
The wrapper picked a finished post from `data/post-kuyruk/` (read its `README.md`). Queue posts
go to Cenk's Telegram press, not auto-publish. Then:
- Skip steps 2, 3, 3b and 4. Do not search news. Pillar = `kuyruk`, format = `kuyruk`.
- Step 1 still applies (read AGENT.md and recent posts).
- Step 5: the text after `---` in the QUEUE file is the post. Invoke the `deslop` skill (Skill tool, scoped-edit mode, no preferences question: language `tr`, preset `post`, working files in `calisma/` inside the run folder) only for a light pass (spelling, flow). Keep every fact, number, date and the list
  structure. Never add a fact that is not under `olgular:` in the file.
- Step 6: make the card for this post as usual (facts on the card also only from `olgular:`).
- Step 7: give metin-bakis (opus) the post, the card text, the file's `olgular:` line and its
  `source_url` (open the page to check). Same verdict handling.
- Step 8: `news_link` = "", `source_url` = the file's `source_url`, pillar/format `kuyruk`, and
  add `"queue_item":"<file name>"`. Never edit the QUEUE file: the wrapper marks it.

## Steps

Roles (Cenk 2026-11-25): you run on Sonnet 5.5 and do the research AND the writing. Opus 5.5
checks: step 7 runs the `metin-bakis` agent with model `opus` (Agent tool `model: "opus"`).
The wrapper rejects the draft if that Opus check is missing from the run log.

1. Read `AGENT.md` (rule 0 in "Metin Formatı" is binding), `linkedin-ssi-strateji.md`, and the
   last 6 own posts: newest `data/post-onay/*/text.txt` files. Do not repeat their topic or hook.
2. News: run `npx tsx src/geo_news.ts`. Pick ONE candidate that a Turkish business owner should
   care about (AI answers, AI Overviews/AI Mode, ChatGPT/Perplexity search, citations, brand
   visibility). Skip press releases, agency "top 10" lists and vendor ads. If none qualifies,
   write `result.json` with status `skip` and stop.
3. Open the article (WebFetch, or BrowserOS Neo if it needs a browser) and read it. Every fact in
   the post must come from the article or another source you opened. No invented numbers.
   Optionally read the newest `~/Documents/Linkedin post/geo-aeo-linkedin-*.md` to prefer an
   angle competitors are not covering. Never reuse a competitor's post as our news.
3b. Deep GEO background (Cenk 2026-11-25): open Cenk's NotebookLM notebook with BrowserOS Neo,
   https://notebook.google.com/notebook/eff1ee35-013f-4c54-8dd8-f8530f4f8d4f , and ask it one
   question about the chosen news topic (e.g. what our sources say about how AI answers pick
   citations). Use its answer for depth and angle only; a fact goes into the post only if a source
   you opened backs it. If the notebook does not open (no Google sign-in, error), skip this step
   and note it in `result.json` as `"notebook":"skipped: <why>"`; otherwise `"notebook":"used"`.
4. Plan: run `npx tsx -e 'import("./src/services/writing_style.ts").then(m=>console.log(JSON.stringify({pillar:m.pickContentPillar(),format:m.pickPostFormat()})))'`
   and follow the returned pillar and format guides. Do not choose them yourself.
5. Write the post by INVOKING the `deslop` skill (Skill tool, write-from-scratch mode). Headless rules: do NOT ask the preferences question (language `tr`, preset `post`); the brief is the news facts plus our angle and the rules below override the preset; working files go in a `calisma/` folder inside the run folder, never the repo root; all 5 gates must show GEÇTİ (at most 3 attempts), otherwise status `error` with the failed gate. You MUST call the Skill tool itself with skill `deslop` (a tool call, before writing any draft); reading its SKILL.md by hand does not count, the wrapper checks the log for the call. Mandatory: a draft
   written without that skill call is invalid. Rules: Turkish, first person, our angle on the
   news (what it means for a Turkish business, one practical step), name the source in the text
   (e.g. "Search Engine Roundtable'ın aktardığına göre"), no link unless the pillar is tanıtım,
   max 3 hashtags at the end, 700-1300 characters, ends with one real question.
   The first sentence (the hook) stays under 140 characters: on mobile, the rest is behind
   "...daha fazla". Do not put the source link in the text: the approval script adds it as our
   first comment from `source_url` (AGENT.md link rule).
6. Visual: copy `data/post-taslak/2026-11-25/card-v2.html` as the template into `OUT/card.html`,
   replace the content for this post (same style: problem-first, flow with outputs, letterbox,
   teal/amber, FLAT 2D, 1080x1350). Illustrative examples must not name real firms or pages.
   Render:
   `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=1080,1350 --screenshot="$PWD/OUT/card.png" "file://$PWD/OUT/card.html"`
   Look at the PNG (Read it). Fix overflow, empty bands or clipped text and render again.
6F. Flow image, ONLY when the prompt has an `IMAGE=flow` line (Tuesday/Thursday, Cenk 2026-12-03).
   Do this INSTEAD of step 6. Read `prompts/flow-infografik.md` first. The prompt's `FLOW_STYLE` line
   picks the template: `sinematik` = "Cinematic flat template" at ratio 3:4; `foto-masa` = "Photo desk
   template" at ratio 16:9. Fill it only from the post text (queue post: only from `olgular:`).
   Use the Claude in Chrome tools; touch only flow.google.com:
   - `tabs_context_mcp` (createIfEmpty), open `https://flow.google.com/` in that tab, "Yeni proje".
   - Open the settings chip and set "Resim", the style's ratio and x1 EVERY run (it resets). Read the credit line:
     if it is not "0 kredi", stop and fall back.
   - Use `find` refs, not guessed coordinates. Never click "Etkinleştir" or any account, terms or
     consent control. No brand logos in the image: if one appears (e.g. on a bot label), remove it with an edit round. Login screen, CAPTCHA or a UI you do not recognise after 2 tries: fall back.
   - Generate, open the image, read every Turkish word in a close zoom. Wrong or extra text: fix
     it with the image's "Neyi değiştirmek istiyorsunuz?" field (exact Turkish text per module),
     at most 2 edit rounds. Still wrong after that: fall back.
   - Before the download, run `date +%s` and keep the number. Download "1K Orijinal boyut" only
     (never 2K or 4K). The file lands in `~/Downloads` with an English Flow name and `.jpg`.
     Take ONLY a `.jpg` in `~/Downloads` newer than that number: `mv` it to `OUT/card.jpg`, then
     `sips -s format png OUT/card.jpg --out OUT/card.png`. This move is the only write allowed
     outside `OUT/`. Never touch any other file in `~/Downloads`.
   - Read `OUT/card.png` and write the exact text on it into `OUT/card-text.txt`; that is the
     card text for step 7. Close your tab with `tabs_close_mcp`.
   - Fall back = do step 6 (the HTML card) instead and continue. Put `"image":"card-fallback"` and
     `"image_reason":"<one short Turkish sentence>"` in `result.json`. On success put `"image":"flow"`
     and the Flow project name in `"flow_project"`. A fallback is not a skip.
7. Check: hand the post text AND the card text to the `metin-bakis` agent (Agent tool,
   `model: "opus"`, mandatory) with the article URL, and ask it to also check that the first
   sentence is under 140 characters. Verdict handling:
   - YAYINLA/ONAY: done.
   - DÜZELT: apply every fix through the `deslop` skill again (scoped-edit mode), then ask
     `metin-bakis` (model opus) once more. If the second verdict is not ONAY, status `skip`,
     with one exception (Cenk 2026-11-26): if the second verdict finds the post text clean and
     every remaining finding is in the CARD text only, fix `card.html`, render and Read the PNG
     again, then ask `metin-bakis` (model opus) a third and last time. ONAY: done. Anything else,
     or any finding in the post text: status `skip`.
   - RED or any unverifiable claim: status `skip`.
8. Write `OUT/captions.json` = `{"linkedin_personal": "<final text>"}` and `OUT/result.json`:
   `{"status":"ready"|"skip","slot":"10|16","day":"...","news_link":"<the Google News link from step 2>",
     "source_url":"<article url>","pillar":"...","format":"...","metin_bakis":"<all verdicts, one per round>","reason":"<why skip, Turkish, one sentence>"}`

## Hard limits
- Never run `scripts/linkedin-post-approval.mjs`, `geo-remote`, `geo:linkedin`, any LinkedIn,
  OmniSocials or Telegram call, `git push`, `ssh`, `scp`. Never read `.env*` or `data/.linkedin_token.json`.
- No paid API calls. Write only inside `OUT/` (one exception: the Flow download move in step 6F).
- Your final message: one Turkish line with status and the chosen headline.
