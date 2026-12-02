import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePostCallback, checkPost, hashOf, handlePostCallback, receiptKey, firstComment, autoPress} from './linkedin-post-approval.mjs';

const OWNER = 6030287709;
const PNG = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(16)]);
const TEXT = 'Bu bir deneme postudur, yeterince uzun.';
const NOW = Date.parse('2026-11-25T09:00:00Z');
const ID = '1764061200000';

function setup({rec = {}, snapText = TEXT, seen = false, dayFree = true, publishImpl} = {}) {
  const writes = [], days = [], keys = [];
  let published = 0;
  const record = {status:'pending', nonce:'abcd1234', created_at:new Date(NOW - 3600e3).toISOString(), hash:hashOf(TEXT, PNG), image_file:'image.png', ...rec};
  const store = {
    read: async (id) => (id === ID ? record : null),
    write: async (id, r) => writes.push(r.status),
    snapshot: async () => ({text:snapText, image:PNG, imagePath:'/x/image.png'}),
    hashSeen: async () => seen,
    claimDay: async (day, r) => { days.push(['claim', r.status]); keys.push(day); return dayFree; },
    writeDay: async (day, r) => { days.push(['write', r.status]); keys.push(day); },
  };
  const publish = publishImpl || (async () => { published++; return {status:'api_accepted', urn:'urn:li:share:1', url:'https://www.linkedin.com/feed/update/urn:li:share:1/'}; });
  return {store, publish, writes, days, keys, get published() { return published; }};
}
const press = (data, from = OWNER, chat = OWNER) => ({data, from:{id:from}, message:{message_id:1, chat:{id:chat}}});
const run = (s, data, cb = press(data), comment) => handlePostCallback({cb, approverId:OWNER, chatId:String(OWNER), store:s.store, publish:s.publish, comment, now:NOW});

test('parsePostCallback accepts only py/pr with 13-digit id and 8-hex nonce', () => {
  assert.deepEqual(parsePostCallback(`py:${ID}:abcd1234`), {action:'publish', id:ID, nonce:'abcd1234'});
  assert.equal(parsePostCallback(`pr:${ID}:abcd1234`).action, 'reject');
  for (const bad of [`y:${ID}:1:abcd1234`, `py:123:abcd1234`, `py:${ID}:ABCD1234`, '', null]) assert.equal(parsePostCallback(bad), null);
});

test('checkPost enforces length, hashtags and image type', () => {
  assert.equal(checkPost(TEXT, PNG), 'png');
  assert.equal(checkPost(TEXT, Buffer.from([255, 216, 255, 0])), 'jpg');
  assert.throws(() => checkPost('kısa', PNG));
  assert.throws(() => checkPost(`${TEXT} #a #b #c #d`, PNG));
  assert.throws(() => checkPost(TEXT, Buffer.from('GIF89a')));
});

test('checkPost accepts mp4 up to the 45 MB Telegram limit', () => {
  const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 32]), Buffer.from('ftypisom')]);
  assert.equal(checkPost(TEXT, mp4), 'mp4');
  assert.throws(() => checkPost(TEXT, Buffer.concat([mp4, Buffer.alloc(45 * 1024 * 1024)])), /45 MB/);
});

test('video receipt key does not collide with the daily slots', () => {
  assert.equal(receiptKey('2026-12-02', 'video'), '2026-12-02-video');
});

test('stranger press is ignored and nothing runs', async () => {
  const s = setup();
  const out = await run(s, `py:${ID}:abcd1234`, press(`py:${ID}:abcd1234`, 1));
  assert.equal(out.ignored, true);
  assert.equal(s.published, 0);
});

test('reject marks rejected, never publishes', async () => {
  const s = setup();
  const out = await run(s, `pr:${ID}:abcd1234`);
  assert.equal(out.done, true);
  assert.deepEqual(s.writes, ['rejected']);
  assert.equal(s.published, 0);
});

test('wrong nonce, processed record and old draft are refused', async () => {
  assert.match((await run(setup(), `py:${ID}:00000000`)).reply, /eski bir mesaj/);
  assert.match((await run(setup({rec:{status:'published'}}), `py:${ID}:abcd1234`)).reply, /Zaten işlendi/);
  const old = setup({rec:{created_at:new Date(NOW - 49 * 3600e3).toISOString()}});
  assert.match((await run(old, `py:${ID}:abcd1234`)).reply, /48 saat/);
  assert.equal(old.published, 0);
});

test('changed snapshot, seen hash and taken day block publishing', async () => {
  for (const s of [setup({snapText:`${TEXT}!`}), setup({seen:true}), setup({dayFree:false})]) {
    await run(s, `py:${ID}:abcd1234`);
    assert.equal(s.published, 0);
    assert.ok(!s.writes.includes('publishing'));
  }
});

test('publish: day claimed, marked publishing before the call, receipt updated', async () => {
  const s = setup();
  const out = await run(s, `py:${ID}:abcd1234`);
  assert.equal(s.published, 1);
  assert.deepEqual(s.writes, ['publishing', 'published']);
  assert.deepEqual(s.days, [['claim', 'posting'], ['write', 'api_accepted']]);
  assert.match(out.reply, /urn:li:share:1/);
});

test('publish error becomes needs_verification and is not retried', async () => {
  let calls = 0;
  const s = setup({publishImpl: async () => { calls++; throw new Error('ağ hatası'); }});
  const out = await run(s, `py:${ID}:abcd1234`);
  assert.equal(calls, 1);
  assert.deepEqual(s.writes, ['publishing', 'needs_verification']);
  assert.deepEqual(s.days.at(-1), ['write', 'needs_verification']);
  assert.match(out.reply, /tekrar denemedim/);
});

test('slot records lock <day>-<slot>, legacy records lock <day>', async () => {
  assert.equal(receiptKey('2026-11-25', '10'), '2026-11-25-10');
  assert.equal(receiptKey('2026-11-25', undefined), '2026-11-25');
  const slotted = setup({rec:{slot:'16'}});
  const r = await run(slotted, `py:${ID}:abcd1234`);
  assert.match(r.reply, /Post yayınlandı/);
  assert.deepEqual(slotted.keys, ['2026-11-25-16', '2026-11-25-16']);
  const busy = setup({rec:{slot:'10'}, dayFree:false});
  assert.match((await run(busy, `py:${ID}:abcd1234`)).reply, /10:00 postu zaten/);
  assert.equal(busy.published, 0);
  const legacy = setup();
  await run(legacy, `py:${ID}:abcd1234`);
  assert.equal(legacy.keys[0], '2026-11-25');
});

test('firstComment accepts one https URL only', () => {
  assert.equal(firstComment('https://techcrunch.com/a'), 'Kaynak: https://techcrunch.com/a');
  for (const bad of ['http://x.com', 'https://a.com b', 'javascript:alert(1)', '', undefined, `https://${'a'.repeat(600)}`]) assert.throws(() => firstComment(bad));
});

test('first comment: added after publish; failure keeps published, no retry', async () => {
  const calls = [];
  const ok = setup({rec:{first_comment:'Kaynak: https://x.com/a'}});
  const r = await run(ok, `py:${ID}:abcd1234`, undefined, async (urn, text) => { calls.push([urn, text]); return {id:'c1'}; });
  assert.deepEqual(calls, [['urn:li:share:1', 'Kaynak: https://x.com/a']]);
  assert.deepEqual(ok.writes, ['publishing', 'published', 'published']);
  assert.match(r.reply, /ilk yoruma eklendi/);
  let tries = 0;
  const bad = setup({rec:{first_comment:'Kaynak: https://x.com/a'}});
  const r2 = await run(bad, `py:${ID}:abcd1234`, undefined, async () => { tries++; throw new Error('400'); });
  assert.equal(tries, 1);
  assert.equal(bad.published, 1);
  assert.ok(!bad.writes.includes('needs_verification'));
  assert.match(r2.reply, /Post yayınlandı[\s\S]*eklenemedi/);
});

test('no first_comment in record means no comment call', async () => {
  let n = 0;
  await run(setup(), `py:${ID}:abcd1234`, undefined, async () => { n++; });
  assert.equal(n, 0);
});

test('autoPress publishes once through the same guards as a real press', async () => {
  const s = setup();
  const cb = autoPress(ID, 'abcd1234', OWNER, String(OWNER));
  const r = await handlePostCallback({cb, approverId:OWNER, chatId:String(OWNER), store:s.store, publish:s.publish, now:NOW});
  assert.match(r.reply, /Post yayınlandı/);
  assert.equal(s.published, 1);
  const busy = setup({dayFree:false});
  await handlePostCallback({cb, approverId:OWNER, chatId:String(OWNER), store:busy.store, publish:busy.publish, now:NOW});
  assert.equal(busy.published, 0); // slot already used today: no second post
});
