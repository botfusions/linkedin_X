import test from 'node:test';
import assert from 'node:assert/strict';
import {postTimeMs, pickTargets, freshPosts, tierOf, updateTiers, originalFp} from './linkedin-rakip-takip.mjs';

const NOW = 1795704842516 + 4 * 3600e3;
const idAt = (hAgo) => String((BigInt(Math.round(NOW - hAgo * 3600e3)) << 22n));

test('post time comes from the id; junk gives null', () => {
  assert.equal(postTimeMs(idAt(1)), Math.round(NOW - 3600e3));
  assert.equal(postTimeMs('abc'), null);
});

test('targets: priority 1 always, the rest least recently read first, hard cap', () => {
  const t = [{key: 'a', priority: 1}, {key: 'b', priority: 2}, {key: 'c', priority: 2}, {key: 'd', priority: 2}];
  const got = pickTargets(t, {b: '2026-11-27T10:00:00Z', c: '2026-11-26T10:00:00Z'}, 3).map((x) => x.key);
  assert.deepEqual(got, ['a', 'd', 'c']); // d never read, then c (older) ; b dropped by the cap
});

test('fresh posts: age rule, seen, existing record, duplicates, errors, invitation first', async () => {
  const post = (h, text = 'metin') => ({id: idAt(h), urn: 'urn:li:activity:' + idAt(h), url: 'u', page_text: text});
  const old = post(13), fresh1 = post(2), ask = post(5, 'Siz ne eklerdiniz?'), seenP = post(1), rec = post(1.5);
  const reading = {pages: [
    {key: 'x', posts: [old, fresh1, ask, seenP, rec, {...fresh1}]},
    {key: 'y', error: 'login', posts: [post(1)]},
    {key: 'z', posts: [{...post(1), page_text: '  '}]},
  ]};
  const got = await freshPosts(reading, {seen: {[seenP.id]: 'x'}, now: NOW, hasRecord: async (id) => id === rec.id});
  assert.deepEqual(got.map((p) => p.id), [ask.id, fresh1.id]); // question first even though older; fresh1 once
  assert.equal(got[0].target, 'x');
});

test('tiers: frequency, dormant, and no wake-up on one stray post', () => {
  const ms = (dAgo) => NOW - dAgo * 24 * 3600e3;
  assert.equal(tierOf([ms(1), ms(3), ms(9)], NOW), 'sik');
  assert.equal(tierOf([ms(2), ms(12)], NOW), 'haftalik');
  assert.equal(tierOf([ms(9), ms(20)], NOW), 'seyrek');
  assert.equal(tierOf([ms(20), ms(40)], NOW), 'uykuda');
  assert.equal(tierOf([ms(3), ms(30)], NOW, 'uykuda'), 'uykuda'); // 1 post in 15 days: stays dormant
  assert.equal(tierOf([ms(3), ms(10)], NOW, 'uykuda'), 'haftalik'); // 2 posts in 15 days: back
  assert.equal(tierOf([], NOW), null);
});

test('targets: tier decides who is due; priority 1 and unknown tiers always', () => {
  const t = [{key: 'p', priority: 1}, {key: 'a', priority: 2}, {key: 'b', priority: 2}, {key: 'c', priority: 2}, {key: 'd', priority: 2}];
  const tiers = {p: {tier: 'uykuda'}, a: {tier: 'sik'}, b: {tier: 'haftalik'}, c: {tier: 'uykuda'}};
  const lastRead = {a: new Date(NOW - 3600e3).toISOString(), b: new Date(NOW - 3600e3).toISOString(), c: new Date(NOW - 10 * 24 * 3600e3).toISOString()};
  assert.deepEqual(pickTargets(t, lastRead, 25, tiers, NOW).map((x) => x.key), ['p', 'd', 'a']); // b read 1 h ago (daily), c not due (monthly)
});

test('updateTiers: reads id_list, skips errors, reports changes', () => {
  const id = (dAgo) => String(BigInt(Math.round(NOW - dAgo * 24 * 3600e3)) << 22n);
  const r = updateTiers({pages: [{key: 'x', id_list: [id(1), id(2)]}, {key: 'y', error: 'login', id_list: [id(1)]}, {key: 'z', id_list: []}]}, {x: {tier: 'seyrek'}}, NOW);
  assert.deepEqual(r.changes, [{key: 'x', from: 'seyrek', to: 'sik'}]);
  assert.equal(r.tiers.y, undefined);
});

test('reshares of one original: one request, also across runs', async () => {
  const body = 'Webtures IQ ile markalar için yeni bir çalışma mimarisi oluşturuyoruz. Dijital ikiz, AI görünürlük ve rekabet istihbaratı.';
  const mk = (id, who) => ({id, urn: 'u' + id, url: 'x', page_text: `Faaliyet akışı gönderisi\n\n${who} bunu yeniden paylaştı\n\nKaan\n\n${body}\n\n1 saat`});
  const a = mk(idAt(1), 'Atiye'), b = mk(idAt(1.1), 'Webtures');
  assert.equal(originalFp(a.page_text), originalFp(b.page_text));
  const got = await freshPosts({pages: [{key: 'k', posts: [a]}, {key: 'w', posts: [b]}]}, {now: NOW});
  assert.deepEqual(got.map((p) => p.id), [a.id]);
  const later = await freshPosts({pages: [{key: 'w', posts: [b]}]}, {now: NOW, origSeen: {[got[0].orig_fp]: {id: a.id, at: 'x'}}});
  assert.equal(later.length, 0); // second run, the first reshare already has its request
  const again = await freshPosts({pages: [{key: 'k', posts: [a]}]}, {now: NOW, origSeen: {[got[0].orig_fp]: {id: a.id, at: 'x'}}});
  assert.equal(again.length, 1); // the first one itself is retried
  assert.equal(originalFp('kısa'), null);
});
