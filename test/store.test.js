// store.test.js: tests for rule storage (extension/store.js): first-run
// rules, saving and checking rules, turning them off, pausing, and export and
// import. Uses an in-memory stand-in for the browser's storage: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as store from '../extension/store.js';
import { PRESETS } from '../extension/presets.js';

// Behaves like chrome.storage.local: values are copied in and out.
function memory(initial = {}) {
  const data = structuredClone(initial);
  return {
    data,
    async get(key) { return key in data ? { [key]: structuredClone(data[key]) } : {}; },
    async set(obj) { Object.assign(data, structuredClone(obj)); },
  };
}

const example = (over = {}) => ({
  name: 'Example → Studio',
  enabled: true,
  hosts: ['example.com', 'www.example.com'],
  feed: ['/', '/feed/**'],
  destination: 'https://studio.example.com/',
  ...over,
});

test('first run saves the ready-made rules; only TikTok is on', async () => {
  const s = memory();
  const rules = await store.getRules(s);
  assert.deepEqual(rules.map((r) => r.id), PRESETS.map((p) => p.id));
  assert.deepEqual(rules.filter((r) => r.enabled).map((r) => r.id), ['tiktok']);
  assert.deepEqual(s.data.rules, rules, 'saved, not just returned');
  rules[0].name = 'changed';
  assert.notEqual(PRESETS[0].name, 'changed', 'presets are copied, not shared');
});

test('saved rules are not replaced by the ready-made ones', async () => {
  const s = memory({ rules: [] });
  assert.deepEqual(await store.getRules(s), []);
});

test('the ready-made rules pass every check', () => {
  assert.deepEqual(store.validateAll(PRESETS.map((p) => store.cleanRule(p))), []);
});

test('cleanRule tidies input', () => {
  const r = store.cleanRule({
    name: '  My rule ', hosts: 'https://Example.com/x,  WWW.example.com\nexample.com',
    feed: ['/', ' /a ', '', '/'], destination: ' https://x.example.org/ ', enabled: 'yes',
  });
  assert.equal(r.name, 'My rule');
  assert.deepEqual(r.hosts, ['example.com', 'www.example.com']);
  assert.deepEqual(r.feed, ['/', '/a']);
  assert.equal(r.destination, 'https://x.example.org/');
  assert.equal(r.enabled, false, 'only true counts as on');
  assert.match(r.id, /^[\w-]+$/);
  assert.equal(store.cleanRule({ id: 'keep-me' }).id, 'keep-me');
  assert.notEqual(store.cleanRule({ id: 'bad id!' }).id, 'bad id!');
});

test('saveRule adds, then updates by id', async () => {
  const s = memory({ rules: [] });
  const added = await store.saveRule(s, example());
  assert.equal((await store.getRules(s)).length, 1);
  await store.saveRule(s, { ...added, name: 'Renamed' });
  const rules = await store.getRules(s);
  assert.equal(rules.length, 1);
  assert.equal(rules[0].name, 'Renamed');
});

test('saveRule refuses bad rules and saves nothing', async () => {
  const s = memory({ rules: [] });
  const bad = [
    [{ name: '' }, /name/],
    [{ name: 'x'.repeat(61) }, /name/],
    [{ hosts: [] }, /site/],
    [{ hosts: ['not a host'] }, /site name/],
    [{ feed: [] }, /feed address/],
    [{ feed: ['explore'] }, /start with \//],
    [{ destination: 'http://studio.example.com/' }, /https/],
    [{ destination: 'javascript:alert(1)' }, /https/],
    [{ destination: '' }, /https/],
    [{ destination: 'https://www.example.com/feed/new' }, /circle/],
  ];
  for (const [over, message] of bad) {
    await assert.rejects(store.saveRule(s, example(over)), (e) => {
      assert.ok(e instanceof store.RuleError);
      assert.match(e.message, message, JSON.stringify(over));
      return true;
    });
  }
  assert.deepEqual(s.data.rules, []);
});

test('a rule may not send you into another rule\'s feed, either way round', async () => {
  const s = memory({ rules: [] });
  await store.saveRule(s, example({ id: 'a' }));
  // B's destination is A's feed.
  await assert.rejects(
    store.saveRule(s, { name: 'B', enabled: true, hosts: ['b.com'], feed: ['/'], destination: 'https://example.com/' }),
    /circle/);
  // C's feed includes A's destination.
  await assert.rejects(
    store.saveRule(s, { name: 'C', enabled: true, hosts: ['studio.example.com'], feed: ['/'], destination: 'https://c.com/' }),
    /circle/);
  // Editing A itself is not a clash with A.
  await store.saveRule(s, example({ id: 'a', name: 'A again' }));
});

test('deleteRule and setEnabled', async () => {
  const s = memory();
  await store.setEnabled(s, 'youtube', true);
  assert.ok((await store.getRules(s)).find((r) => r.id === 'youtube').enabled);
  await store.setEnabled(s, 'youtube', false);
  assert.ok(!(await store.getRules(s)).find((r) => r.id === 'youtube').enabled);
  await store.deleteRule(s, 'youtube');
  assert.ok(!(await store.getRules(s)).some((r) => r.id === 'youtube'));
  await store.deleteRule(s, 'no-such-rule');
  assert.equal((await store.getRules(s)).length, PRESETS.length - 1);
});

test('turnOffSite matches www. and m. forms of the same site', async () => {
  const s = memory();
  await store.setEnabled(s, 'youtube', true);
  assert.deepEqual(await store.turnOffSite(s, 'm.youtube.com'), ['YouTube → YouTube Studio']);
  assert.deepEqual(await store.turnOffSite(s, 'www.tiktok.com'), ['TikTok → TikTok Studio']);
  assert.deepEqual(await store.turnOffSite(s, 'www.tiktok.com'), [], 'already off');
  assert.deepEqual(await store.turnOffSite(s, 'example.com'), []);
  assert.ok((await store.getRules(s)).every((r) => !r.enabled));
});

test('pause and resume', async () => {
  const s = memory();
  assert.equal(await store.getPausedUntil(s), 0);
  const now = 1_000_000;
  const until = await store.pause(s, 10, now);
  assert.equal(until, now + 600_000);
  assert.ok(store.isPaused(until, now + 599_999));
  assert.ok(!store.isPaused(until, now + 600_000));
  await store.resume(s);
  assert.ok(!store.isPaused(await store.getPausedUntil(s), now));
});

test('export then import gives back the same rules', async () => {
  const s = memory();
  const before = await store.getRules(s);
  const text = store.exportRules(before);
  assert.equal(JSON.parse(text).format, store.EXPORT_FORMAT);
  assert.deepEqual(store.parseImport(text), before);
});

test('parseImport refuses bad files', () => {
  const file = (rules) => JSON.stringify({ format: store.EXPORT_FORMAT, rules });
  const bad = [
    ['not json', /not valid JSON/],
    ['{"rules": []}', /not a leedirect export/],
    ['{"format": "leedirect/1"}', /not a leedirect export/],
    ['"hello"', /not a leedirect export/],
    [file([null]), /not a rule/],
    [file([example({ destination: 'http://x.com/' })]), /https/],
    [file(Array.from({ length: 101 }, (_, i) => example({ name: `r${i}`, hosts: [`h${i}.com`] }))), /At most 100/],
    [file([example({ id: 'a' }), { name: 'B', hosts: ['b.com'], feed: ['/'], destination: 'https://example.com/' }]), /circle/],
  ];
  for (const [text, message] of bad) {
    assert.throws(() => store.parseImport(text), (e) => e instanceof store.RuleError && message.test(e.message), text.slice(0, 60));
  }
});

test('parseImport accepts a bare list and fixes repeated ids', () => {
  const rules = store.parseImport(JSON.stringify([
    example({ id: 'same' }), example({ id: 'same', hosts: ['other.com'], destination: 'https://other.com/studio' }),
  ]));
  assert.equal(rules.length, 2);
  assert.equal(rules[0].id, 'same');
  assert.notEqual(rules[1].id, 'same');
});

test('importRules: merge replaces same ids and adds new ones; replace swaps the list', async () => {
  const s = memory();
  const changedTikTok = { ...PRESETS[0], enabled: false };
  const text = store.exportRules([changedTikTok, store.cleanRule(example({ id: 'ex' }))]);

  assert.equal(await store.importRules(s, text, 'merge'), 2);
  let rules = await store.getRules(s);
  assert.deepEqual(rules.map((r) => r.id), [...PRESETS.map((p) => p.id), 'ex']);
  assert.equal(rules[0].enabled, false);

  await store.importRules(s, text, 'replace');
  rules = await store.getRules(s);
  assert.deepEqual(rules.map((r) => r.id), ['tiktok', 'ex']);
});

test('importRules saves nothing when the file is bad', async () => {
  const s = memory();
  const before = structuredClone(await store.getRules(s));
  await assert.rejects(store.importRules(s, 'nope', 'replace'), store.RuleError);
  // A file that is fine alone but clashes with a saved rule.
  const clash = store.exportRules([{ id: 'x', name: 'X', enabled: true, hosts: ['x.com'], feed: ['/'], destination: 'https://www.tiktok.com/' }]);
  await assert.rejects(store.importRules(s, clash, 'merge'), /circle/);
  assert.deepEqual(await store.getRules(s), before);
});

test('restorePresets adds back only deleted ready-made rules', async () => {
  const s = memory();
  assert.equal(await store.restorePresets(s), 0);
  await store.deleteRule(s, 'pinterest');
  await store.deleteRule(s, 'youtube');
  assert.equal(await store.restorePresets(s), 2);
  assert.equal((await store.getRules(s)).length, PRESETS.length);
});

test('originsFor and unusedOrigins', () => {
  const a = store.cleanRule(example({ hosts: ['a.com', 'www.a.com'] }));
  const b = store.cleanRule(example({ hosts: ['www.a.com', 'b.com'] }));
  assert.deepEqual(store.originsFor(a), ['*://a.com/*', '*://www.a.com/*']);
  assert.deepEqual(store.unusedOrigins([a, b], [b]), ['*://a.com/*']);
  assert.deepEqual(store.unusedOrigins([a, b], [a, b]), []);
  assert.deepEqual(store.unusedOrigins([a, b], []).sort(), ['*://a.com/*', '*://b.com/*', '*://www.a.com/*']);
});
