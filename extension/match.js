// match.js: decides which addresses count as a site's feed.
// Each rule's feed patterns become one regular expression. The browser's
// redirect rules (declarativeNetRequest, which uses RE2 syntax) and
// background.js (for pages that change without reloading) both use that same
// expression, so they always agree. No browser APIs here: Node tests run it.

// Sign-in, sign-up and account-recovery pages are never redirected, whatever a
// rule says. The match is loose on purpose: a false hit only leaves a page alone.
const SIGN_IN_WORDS = [
  'login', 'log-in', 'logout', 'log-out', 'signin', 'sign-in', 'sign_in',
  'signup', 'sign-up', 'sign_up', 'signout', 'sign-out', 'auth', 'sso',
  'checkpoint', 'challenge', '2fa', 'two-factor', 'two_factor', 'password',
  'recover', 'verify', 'consent', 'onetap',
];

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Matches any http(s) address whose path contains one of the words above.
export const SIGN_IN_FILTER =
  `^https?://[^/?#]+/[^?#]*(?:${SIGN_IN_WORDS.map(escapeRe).join('|')})`;
const SIGN_IN_RE = new RegExp(SIGN_IN_FILTER, 'i');

// "https://WWW.Example.com:443/x" -> "www.example.com". May return something
// invalid; check with isValidHost.
export function normalizeHost(input) {
  return String(input ?? '')
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .replace(/[/?#].*$/, '')
    .replace(/:\d*$/, '')
    .replace(/\.$/, '');
}

export function isValidHost(host) {
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(host);
}

// A feed pattern is a path: "/explore", "/explore/**", "/*/live", "/??".
export function patternProblem(pattern) {
  if (!pattern.startsWith('/')) return 'must start with /';
  if (/\s/.test(pattern)) return 'must not contain spaces';
  if (/[#=&]/.test(pattern)) return 'leave out the part after ? or #; it is ignored anyway';
  return null;
}

// Pattern syntax:  *  any text within one part of the path
//                  ** any text at all; "/x/**" also matches "/x" itself
//                  ?  exactly one letter (for language codes such as /en)
// A trailing slash is always optional.
export function patternToRegex(pattern) {
  let p = pattern.trim();
  if (p.length > 1) p = p.replace(/\/+$/, '');
  if (p === '/') return '';
  let out = '';
  for (let i = 0; i < p.length; i++) {
    const c = p[i];
    if (c === '*' && p[i + 1] === '*') {
      i++;
      if (out.endsWith('/') && i === p.length - 1) out = out.slice(0, -1) + '(?:/.*)?';
      else out += '.*';
    } else if (c === '*') out += '[^/]*';
    else if (c === '?') out += '[a-z]';
    else out += escapeRe(c);
  }
  return out;
}

// The whole-address expression for one rule. Used case-insensitively.
export function ruleRegex(rule) {
  const hosts = rule.hosts.map(escapeRe).join('|');
  const paths = rule.feed.map(patternToRegex).join('|');
  return `^https?://(?:${hosts})(?::[0-9]+)?(?:${paths})/?(?:[?#].*)?$`;
}

export function isSignInUrl(url) {
  return SIGN_IN_RE.test(url);
}

// Compiled expressions, kept so each rule is compiled once, not on every check.
const compiled = new Map();
function compile(rule) {
  const source = ruleRegex(rule);
  let re = compiled.get(source);
  if (!re) {
    if (compiled.size > 500) compiled.clear();
    re = new RegExp(source, 'i');
    compiled.set(source, re);
  }
  return re;
}

export function matchesFeed(rule, url) {
  let u;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
  if (isSignInUrl(u.href)) return false;
  return compile(rule).test(u.href);
}

// Where to send this address, or null to leave it alone.
export function findRedirect(rules, url) {
  const rule = rules.find((r) => matchesFeed(r, url));
  return rule ? rule.destination : null;
}

// The browser's redirect rules for the given (active) rules. The "allow" rule
// for sign-in pages has the higher priority, so it always wins.
export function buildDnrRules(rules) {
  if (!rules.length) return [];
  const cond = (regexFilter) => ({
    regexFilter, isUrlFilterCaseSensitive: false, resourceTypes: ['main_frame'],
  });
  return [
    { id: 1, priority: 2, action: { type: 'allow' }, condition: cond(SIGN_IN_FILTER) },
    ...rules.map((r, i) => ({
      id: i + 2,
      priority: 1,
      action: { type: 'redirect', redirect: { url: r.destination } },
      condition: cond(ruleRegex(r)),
    })),
  ];
}
