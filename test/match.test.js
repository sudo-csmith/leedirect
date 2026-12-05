// match.test.js: tests for address matching (extension/match.js) and the
// ready-made rules, including that no ready-made rule redirects a sign-in page.
// Runs in Node without a browser: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  patternToRegex, ruleRegex, matchesFeed, findRedirect, isSignInUrl,
  buildDnrRules, normalizeHost, isValidHost, patternProblem, SIGN_IN_FILTER,
} from '../extension/match.js';
import { PRESETS } from '../extension/presets.js';

// For each ready-made rule: addresses that are its feed, addresses that must
// be left alone, and its sign-in pages, which must never be redirected.
const CASES = {
  tiktok: {
    feed: [
      'https://www.tiktok.com/', 'https://tiktok.com', 'http://www.tiktok.com/?lang=en',
      'https://www.tiktok.com/en', 'https://www.tiktok.com/en-GB/', 'https://www.tiktok.com/foryou',
      'https://www.tiktok.com/foryou?is_from_webapp=1', 'https://www.tiktok.com/following',
      'https://www.tiktok.com/explore', 'https://www.tiktok.com/explore/trending',
      'https://www.tiktok.com/friends', 'https://www.tiktok.com/live',
      'https://www.tiktok.com/live/gaming', 'https://WWW.TikTok.com/ForYou',
    ],
    leaveAlone: [
      'https://www.tiktok.com/tiktokstudio', 'https://www.tiktok.com/tiktokstudio/upload',
      'https://www.tiktok.com/@someone', 'https://www.tiktok.com/@a',
      'https://www.tiktok.com/@someone/video/7234567890123456789',
      'https://www.tiktok.com/@someone/live', 'https://www.tiktok.com/foryoupage',
      'https://www.tiktok.com/tag/cats', 'https://www.tiktok.com/music/song-123',
      'https://seller.tiktok.com/', 'https://nottiktok.com/', 'https://tiktok.com.example.net/',
    ],
    signIn: [
      'https://www.tiktok.com/login', 'https://www.tiktok.com/login/',
      'https://www.tiktok.com/login/phone-or-email/email',
      'https://www.tiktok.com/login?redirect_url=https%3A%2F%2Fwww.tiktok.com%2Ftiktokstudio',
      'https://www.tiktok.com/signup', 'https://www.tiktok.com/signup/phone-or-email/email',
      'https://www.tiktok.com/logout',
    ],
  },
  youtube: {
    feed: [
      'https://www.youtube.com/', 'https://youtube.com', 'https://m.youtube.com/',
      'https://www.youtube.com/feed/subscriptions', 'https://www.youtube.com/feed/trending?bp=6gQJ',
      'https://www.youtube.com/feed/explore', 'https://www.youtube.com/shorts',
      'https://www.youtube.com/shorts/',
    ],
    leaveAlone: [
      'https://studio.youtube.com/', 'https://studio.youtube.com/channel/UCabc/videos',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/shorts/abc123XYZ',
      'https://www.youtube.com/@channel', 'https://www.youtube.com/feed/history',
      'https://www.youtube.com/feed/library', 'https://www.youtube.com/results?search_query=x',
      'https://www.youtube.com/playlist?list=PL123', 'https://music.youtube.com/',
    ],
    signIn: [
      'https://accounts.google.com/ServiceLogin?service=youtube',
      'https://accounts.google.com/v3/signin/identifier?continue=https%3A%2F%2Fwww.youtube.com%2F',
      'https://www.youtube.com/signin?action_handle_signin=true',
      'https://www.youtube.com/logout',
    ],
  },
  instagram: {
    feed: [
      'https://www.instagram.com/', 'https://instagram.com/', 'https://www.instagram.com/explore/',
      'https://www.instagram.com/explore/tags/cats/', 'https://www.instagram.com/reels/',
    ],
    leaveAlone: [
      'https://www.instagram.com/p/Cabc123/', 'https://www.instagram.com/reel/Cabc123/',
      'https://www.instagram.com/reels/Cabc123/', 'https://www.instagram.com/someone/',
      'https://www.instagram.com/direct/inbox/', 'https://business.facebook.com/latest/home',
    ],
    signIn: [
      'https://www.instagram.com/accounts/login/', 'https://www.instagram.com/accounts/login/?next=%2F',
      'https://www.instagram.com/accounts/emailsignup/',
      'https://www.instagram.com/accounts/password/reset/',
      'https://www.instagram.com/accounts/onetap/?next=%2F',
      'https://www.instagram.com/challenge/?next=/',
    ],
  },
  pinterest: {
    feed: [
      'https://www.pinterest.com/', 'https://pinterest.com', 'https://www.pinterest.com/today/',
      'https://www.pinterest.com/today/best/some-article/123/', 'https://www.pinterest.com/ideas/',
      'https://www.pinterest.com/ideas/home-decor/935249274030/',
    ],
    leaveAlone: [
      'https://www.pinterest.com/pin-creation-tool/', 'https://www.pinterest.com/pin/123456789/',
      'https://www.pinterest.com/someone/', 'https://www.pinterest.com/someone/board-name/',
      'https://www.pinterest.com/search/pins/?q=cats', 'https://uk.pinterest.com/',
    ],
    signIn: [
      'https://www.pinterest.com/login/', 'https://www.pinterest.com/login/?referrer=home_page',
      'https://www.pinterest.com/signup/', 'https://www.pinterest.com/password/reset/',
      'https://www.pinterest.com/logout/',
    ],
  },
};

test('every ready-made rule has test addresses', () => {
  assert.deepEqual(PRESETS.map((p) => p.id).sort(), Object.keys(CASES).sort());
});

for (const preset of PRESETS) {
  const cases = CASES[preset.id];

  test(`${preset.id}: feed addresses are redirected`, () => {
    for (const url of cases.feed) assert.ok(matchesFeed(preset, url), url);
  });

  test(`${preset.id}: single videos, posts, profiles and other sites are left alone`, () => {
    for (const url of cases.leaveAlone) assert.ok(!matchesFeed(preset, url), url);
  });

  test(`${preset.id}: the destination is not a feed (no redirect loop)`, () => {
    for (const p of PRESETS) assert.ok(!matchesFeed(p, preset.destination), `${p.id} -> ${preset.destination}`);
  });

  test(`${preset.id}: sign-in pages are never redirected`, () => {
    // Even with a rule that claimed the whole site, sign-in pages stay put.
    const everything = { ...preset, feed: ['/**'] };
    const allow = buildDnrRules([preset])[0];
    const allowRe = new RegExp(allow.condition.regexFilter, 'i');
    for (const url of cases.signIn) {
      assert.ok(!matchesFeed(preset, url), `ready-made rule: ${url}`);
      assert.ok(!matchesFeed(everything, url), `whole-site rule: ${url}`);
      assert.equal(findRedirect(PRESETS, url), null, `any rule: ${url}`);
      // In the browser, the "allow" rule outranks the redirect rule.
      if (preset.hosts.includes(new URL(url).hostname)) assert.ok(allowRe.test(url), `allow rule: ${url}`);
    }
  });
}

test('patternToRegex: the pattern syntax', () => {
  const ok = (pattern, path) => new RegExp(`^(?:${patternToRegex(pattern)})/?$`, 'i').test(path);
  assert.equal(patternToRegex('/'), '');
  assert.ok(ok('/', '/'));
  assert.ok(ok('/explore', '/explore'));
  assert.ok(ok('/explore/', '/explore'), 'trailing slash in pattern is optional');
  assert.ok(ok('/explore', '/explore/'), 'trailing slash in address is optional');
  assert.ok(!ok('/explore', '/explore/x'));
  assert.ok(!ok('/explore', '/explorer'));
  assert.ok(ok('/explore/**', '/explore'), '/x/** also matches /x');
  assert.ok(ok('/explore/**', '/explore/a/b/c'));
  assert.ok(!ok('/explore/**', '/explorer'));
  assert.ok(ok('/*/live', '/someone/live'));
  assert.ok(!ok('/*/live', '/a/b/live'), '* stays within one part');
  assert.ok(ok('/a/**/z', '/a/b/c/z'));
  assert.ok(ok('/??', '/en'));
  assert.ok(!ok('/??', '/@a'), '? is a letter only');
  assert.ok(!ok('/??', '/eng'));
  assert.ok(ok('/file.html', '/file.html'));
  assert.ok(!ok('/file.html', '/fileXhtml'), 'dots are literal');
  assert.ok(ok('/**', '/anything/at/all'));
});

test('ruleRegex: hosts, ports, queries, fragments and case', () => {
  const rule = { hosts: ['example.com', 'www.example.com'], feed: ['/', '/feed/**'] };
  const yes = [
    'https://example.com/', 'http://www.example.com', 'https://www.example.com:443/feed',
    'https://example.com/?x=1', 'https://example.com/#top', 'https://EXAMPLE.com/FEED/new',
  ];
  const no = [
    'https://shop.example.com/', 'https://example.com.evil.net/', 'https://evilexample.com/',
    'https://example.com/about', 'ftp://example.com/', 'chrome://settings/', 'not a url', '',
  ];
  for (const url of yes) assert.ok(matchesFeed(rule, url), url);
  for (const url of no) assert.ok(!matchesFeed(rule, url), url);
});

test('ruleRegex: only RE2-compatible syntax (no lookaround or back-references)', () => {
  for (const r of [...PRESETS, { hosts: ['a.com'], feed: ['/x/**', '/*/y', '/??'] }]) {
    const re = ruleRegex(r);
    assert.doesNotMatch(re, /\(\?[=!<]|\\[1-9]/, re);
  }
  assert.doesNotMatch(SIGN_IN_FILTER, /\(\?[=!<]|\\[1-9]/);
});

test('isSignInUrl looks at the path only', () => {
  assert.ok(isSignInUrl('https://a.com/login'));
  assert.ok(isSignInUrl('https://a.com/OAuth2/authorize'));
  assert.ok(!isSignInUrl('https://login.a.com/'), 'host name is not the path');
  assert.ok(!isSignInUrl('https://a.com/?next=login'), 'query is not the path');
});

test('an edited rule is matched as edited, never from an old compiled copy', () => {
  const rule = { hosts: ['a.com'], feed: ['/old'], destination: 'https://a.com/studio' };
  assert.ok(matchesFeed(rule, 'https://a.com/old'));
  rule.feed = ['/new'];
  assert.ok(!matchesFeed(rule, 'https://a.com/old'));
  assert.ok(matchesFeed(rule, 'https://a.com/new'));
});

test('findRedirect returns the first matching destination', () => {
  const rules = [
    { hosts: ['a.com'], feed: ['/'], destination: 'https://a.com/studio' },
    { hosts: ['b.com'], feed: ['/'], destination: 'https://b.com/studio' },
  ];
  assert.equal(findRedirect(rules, 'https://b.com/'), 'https://b.com/studio');
  assert.equal(findRedirect(rules, 'https://c.com/'), null);
  assert.equal(findRedirect([], 'https://a.com/'), null);
});

test('buildDnrRules: one allow rule first, then one redirect per rule', () => {
  assert.deepEqual(buildDnrRules([]), []);
  const out = buildDnrRules(PRESETS);
  assert.equal(out.length, PRESETS.length + 1);
  assert.equal(out[0].action.type, 'allow');
  assert.equal(new Set(out.map((r) => r.id)).size, out.length, 'ids are unique');
  for (const [i, p] of PRESETS.entries()) {
    const r = out[i + 1];
    assert.equal(r.action.type, 'redirect');
    assert.equal(r.action.redirect.url, p.destination);
    assert.equal(r.condition.regexFilter, ruleRegex(p));
    assert.ok(out[0].priority > r.priority, 'allow outranks redirect');
  }
  for (const r of out) {
    assert.deepEqual(r.condition.resourceTypes, ['main_frame']);
    assert.equal(r.condition.isUrlFilterCaseSensitive, false);
  }
});

test('normalizeHost and isValidHost', () => {
  assert.equal(normalizeHost(' https://WWW.Example.com:443/path?q#h '), 'www.example.com');
  assert.equal(normalizeHost('example.com.'), 'example.com');
  assert.equal(normalizeHost(undefined), '');
  for (const h of ['example.com', 'www.example.co.uk', 'xn--bcher-kva.example', 'a-b.c1.io']) {
    assert.ok(isValidHost(h), h);
  }
  for (const h of ['', 'localhost', '-a.com', 'a-.com', 'a..com', 'a com.org', '*.example.com']) {
    assert.ok(!isValidHost(h), h);
  }
});

test('patternProblem', () => {
  assert.equal(patternProblem('/explore/**'), null);
  assert.ok(patternProblem('explore'));
  assert.ok(patternProblem('/a b'));
  assert.ok(patternProblem('/page?x=1'));
  assert.ok(patternProblem('/page#top'));
});
