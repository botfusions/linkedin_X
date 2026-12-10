// Competitor tracking (lane 2), step 1-2: which pages to read, which fresh posts need a draft.
// Pure + file helpers only. Reading pages (Neo) and drafting happen elsewhere.
//   node scripts/linkedin-rakip-takip.mjs --watch                 # targets for this run, JSON
//   node scripts/linkedin-rakip-takip.mjs --new <okuma.json>      # fresh unseen posts, JSON
//   node scripts/linkedin-rakip-takip.mjs --mark-read <key,key>   # remember which pages were read
//   node scripts/linkedin-rakip-takip.mjs --activity <okuma.json> # update posting-frequency tiers
//   node scripts/linkedin-rakip-takip.mjs --mark <id,id>          # remember posts (sent or skipped)
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const H = 3600e3;
export const MAX_AGE_H = Number(process.env.RAKIP_MAX_SAAT || 12); // Cenk 2026-11-30: no comments on posts older than 12 h (was 6 h)
export const MAX_PAGES = 25; // all live targets every round (Cenk 2026-11-30: check everyone each round); a 12-page read took 2.5-3.7 min
export const TARGETS = 'data/rakip-takip/hedefler.json';
export const SEEN = 'data/rakip-takip/durum/gorulen.json';
export const READ = 'data/rakip-takip/durum/okunan.json';
export const TIERS = 'data/rakip-takip/durum/siklik.json';
export const ORIG = 'data/rakip-takip/durum/orijinal.json'; // original-post fingerprint -> first reshare id (2026-12-10)
// Scan frequency tiers (Cenk 2026-12-09): the less a target posts, the less often we read it.
// sik: 2+ posts in 7 days, every run. haftalik: 1 post in 7 days, daily. seyrek: newest post 7-15 days old, every 3 days.
// uykuda: no post for 15+ days, monthly; it comes back only when 2+ posts fall in the last 15 days.
export const INTERVAL_H = {sik: 0, haftalik: 24, seyrek: 72, uykuda: 720};

// LinkedIn ids are snowflakes: the top bits are the creation time in ms.
export const postTimeMs = (id) => (/^\d{10,25}$/.test(id || '') ? Number(BigInt(id) >> 22n) : null);

const loadJson = async (f, d) => { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch { return d; } };
async function saveJson(f, o) {
  await fs.mkdir(path.dirname(f), {recursive: true});
  await fs.writeFile(`${f}.tmp`, JSON.stringify(o, null, 2));
  await fs.rename(`${f}.tmp`, f);
}

// Tier from the newest post times (ms). Null = no usable data, so the caller keeps the old tier.
export function tierOf(postsMs, now = Date.now(), prev = null) {
  const ts = (postsMs || []).filter((x) => Number.isFinite(x));
  if (!ts.length) return null;
  const d = (now - Math.max(...ts)) / (24 * H);
  const n7 = ts.filter((x) => (now - x) / (24 * H) <= 7).length;
  const n15 = ts.filter((x) => (now - x) / (24 * H) <= 15).length;
  if (n7 >= 2) return 'sik';
  if (prev === 'uykuda' && n15 < 2) return 'uykuda'; // one stray post is not an acceleration
  if (n7 === 1) return 'haftalik';
  return d <= 15 ? 'seyrek' : 'uykuda';
}

// Priority 1 targets every run. The rest are read only when due for their tier (unknown tier = due),
// least recently read first, hard page cap.
export function pickTargets(targets, lastRead, max = MAX_PAGES, tiers = {}, now = Date.now()) {
  const due = (t) => {
    const tier = tiers[t.key]?.tier;
    if (!tier) return true;
    return now - Date.parse(lastRead[t.key] || 0) >= INTERVAL_H[tier] * H;
  };
  const p1 = targets.filter((t) => t.priority === 1);
  const rest = targets.filter((t) => t.priority !== 1 && due(t))
    .sort((a, b) => Date.parse(lastRead[a.key] || 0) - Date.parse(lastRead[b.key] || 0));
  return [...p1, ...rest].slice(0, max);
}

// Reader output pages carry id_list (newest activity ids). Returns the new state and the tier changes.
export function updateTiers(reading, tiers = {}, now = Date.now()) {
  const next = {...tiers}, changes = [];
  for (const page of reading.pages || []) {
    if (page.error || !Array.isArray(page.id_list)) continue;
    const times = page.id_list.map(postTimeMs).filter((x) => x !== null);
    const tier = tierOf(times, now, tiers[page.key]?.tier);
    if (!tier) continue;
    next[page.key] = {tier, newest: new Date(Math.max(...times)).toISOString(), updated: new Date(now).toISOString()};
    if (tiers[page.key]?.tier !== tier) changes.push({key: page.key, from: tiers[page.key]?.tier || null, to: tier});
  }
  return {tiers: next, changes};
}

// Several accounts can reshare one original post; a comment lands on the original thread either way
// (LinkedIn 400: "actual threadUrn"), so one request is enough. Fingerprint = the longest paragraph of the
// first 3000 chars, letters and digits only (a reshare header differs, the original text does not).
export function originalFp(text) {
  const para = (text || '').slice(0, 3000).split(/\n+/).map((x) => x.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase()).sort((a, b) => b.length - a.length)[0] || '';
  return para.length >= 80 ? para.slice(0, 120) : null;
}

// Reader output: {pages:[{key, error, posts:[{id, urn, url, author, page_text}]}]}.
// Fresh = <= MAX_AGE_H by the id's own timestamp; unseen; no approval record yet (this also
// de-duplicates against the older Cowork bridge, which writes data/yorum-onay/<id>.json).
export async function freshPosts(reading, {seen = {}, now = Date.now(), maxAgeH = MAX_AGE_H, hasRecord = async () => false, origSeen = {}} = {}) {
  const out = [], dup = new Set(), fps = new Map();
  for (const page of reading.pages || []) {
    if (page.error) continue;
    for (const p of page.posts || []) {
      const t = postTimeMs(p.id);
      if (t === null || dup.has(p.id) || p.id in seen) continue;
      const ageH = (now - t) / H;
      if (ageH < 0 || ageH > maxAgeH || !(p.page_text || '').trim()) continue;
      if (await hasRecord(p.id)) continue;
      const fp = originalFp(p.page_text);
      const first = fp && (origSeen[fp]?.id ?? fps.get(fp));
      if (first && first !== p.id) continue; // another reshare of the same original already has (or had) its request
      dup.add(p.id);
      if (fp) fps.set(fp, p.id);
      out.push({...p, target: page.key, age_h: Math.round(ageH * 10) / 10, orig_fp: fp});
    }
  }
  // Posts that invite an answer first (agent.md rule 8), then the youngest.
  const asks = (p) => /\?\s*$/m.test(p.page_text.slice(0, 3000)) ? 1 : 0;
  return out.sort((a, b) => asks(b) - asks(a) || a.age_h - b.age_h);
}

export async function markSeen(ids, seen, file = SEEN, now = Date.now()) {
  const next = {...seen};
  for (const id of ids) next[id] ??= new Date(now).toISOString();
  await saveJson(file, next);
  return next;
}

export async function markRead(keys, file = READ, now = Date.now()) {
  const next = await loadJson(file, {});
  for (const k of keys) next[k] = new Date(now).toISOString();
  await saveJson(file, next);
}

export const recordExists = (id) => fs.stat(path.join('data/yorum-onay', `${id}.json`)).then(() => true, () => false);

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (f) => { const i = process.argv.indexOf(f); return i < 0 ? null : process.argv[i + 1]; };
  if (process.argv.includes('--watch')) {
    console.log(JSON.stringify(pickTargets(await loadJson(TARGETS, []), await loadJson(READ, {}), MAX_PAGES, await loadJson(TIERS, {})), null, 2));
  } else if (arg('--activity')) {
    const r = updateTiers(JSON.parse(await fs.readFile(arg('--activity'), 'utf8')), await loadJson(TIERS, {}));
    await saveJson(TIERS, r.tiers);
    console.log(JSON.stringify(r.changes));
  } else if (arg('--new')) {
    const reading = JSON.parse(await fs.readFile(arg('--new'), 'utf8'));
    const origSeen = await loadJson(ORIG, {}), week = Date.now() - 7 * 24 * H;
    const fresh = await freshPosts(reading, {seen: await loadJson(SEEN, {}), hasRecord: recordExists, origSeen});
    const next = Object.fromEntries(Object.entries(origSeen).filter(([, v]) => Date.parse(v.at) > week));
    for (const p of fresh) if (p.orig_fp) next[p.orig_fp] ??= {id: p.id, at: new Date().toISOString()};
    if (!process.argv.includes('--dry')) await saveJson(ORIG, next);
    console.log(JSON.stringify(fresh, null, 2));
  } else if (arg('--mark-read')) {
    await markRead(arg('--mark-read').split(',').filter(Boolean));
  } else if (arg('--mark')) {
    await markSeen(arg('--mark').split(',').filter(Boolean), await loadJson(SEEN, {}));
  } else { console.error('usage: --watch | --new <okuma.json> | --mark-read <key,key> | --mark <id,id>'); process.exit(2); }
}
