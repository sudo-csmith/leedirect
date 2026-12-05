// background.js: the extension's background worker.
// - Turns the saved rules into the browser's redirect rules, which catch feed
//   pages before they load.
// - Catches feed pages that a site opens without reloading (TikTok does this).
// - Runs the right-click menu on the icon, and ends a pause after 10 minutes.
// It makes no network requests. It sees tab addresses only on sites you allowed.

import * as store from './store.js';
import { buildDnrRules, findRedirect, ruleRegex } from './match.js';

const storage = chrome.storage.local;
const dnr = chrome.declarativeNetRequest;
const PAUSE_MINUTES = 10;
const RESUME_ALARM = 'resume';
const MENU = [
  ['add-rule', 'Add a rule for this site'],
  ['pause', `Pause for ${PAUSE_MINUTES} minutes`],
  ['site-off', 'Turn off for this site'],
  ['manage', 'Manage rules'],
];

const hasAccess = (rule) => chrome.permissions.contains({ origins: store.originsFor(rule) });

// Rules that are on, whose sites the browser has allowed, unless paused.
// Kept in memory, so checking an address needs no storage reads; sync()
// clears it whenever rules, access or the pause change.
let active = null;
function activeRules() {
  active ??= (async () => {
    const [rules, until] = await Promise.all([store.getRules(storage), store.getPausedUntil(storage)]);
    if (store.isPaused(until)) return [];
    const allowed = await Promise.all(rules.map((r) => r.enabled && hasAccess(r)));
    return rules.filter((_, i) => allowed[i]);
  })();
  return active;
}

// Rebuilds the redirect rules. Calls run one after another, never overlapping.
let queue = Promise.resolve();
function sync() {
  active = null;
  queue = queue.then(applyRules).catch((e) => console.error('leedirect:', e));
  return queue;
}

async function applyRules() {
  const usable = [];
  for (const rule of await activeRules()) {
    const check = await dnr.isRegexSupported({ regex: ruleRegex(rule), isCaseSensitive: false });
    if (check.isSupported) usable.push(rule);
    else console.warn(`leedirect: rule "${rule.name}" is too complex (${check.reason}).`);
  }
  const old = await dnr.getDynamicRules();
  await dnr.updateDynamicRules({
    removeRuleIds: old.map((r) => r.id),
    addRules: buildDnrRules(usable),
  });
  await showState();
}

async function showState() {
  const until = await store.getPausedUntil(storage);
  const paused = store.isPaused(until);
  await chrome.action.setBadgeBackgroundColor({ color: '#9AA4B2' });
  await chrome.action.setBadgeText({ text: paused ? 'II' : '' });
  const time = new Date(until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  await chrome.action.setTitle({ title: paused ? `leedirect: paused until ${time}` : 'leedirect' });
}

// Shows a short word on the icon for two seconds.
function flash(text) {
  chrome.action.setBadgeBackgroundColor({ color: '#22C55E' });
  chrome.action.setBadgeText({ text });
  setTimeout(showState, 2000);
}

async function pauseNow() {
  const until = await store.pause(storage, PAUSE_MINUTES);
  await chrome.alarms.create(RESUME_ALARM, { when: until });
}

async function resumeNow() {
  await chrome.alarms.clear(RESUME_ALARM);
  await store.resume(storage);
}

// ---- events ----

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  await chrome.contextMenus.removeAll();
  for (const [id, title] of MENU) chrome.contextMenus.create({ id, title, contexts: ['action'] });
  await store.getRules(storage); // saves the ready-made rules on first run
  await sync();
  if (reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('options.html?welcome=1') });
  }
});

chrome.runtime.onStartup.addListener(sync);
chrome.storage.onChanged.addListener((_, area) => { if (area === 'local') sync(); });
chrome.permissions.onAdded.addListener(sync);
chrome.permissions.onRemoved.addListener(sync);
chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === RESUME_ALARM) store.resume(storage); });

// Sites like TikTok change the address without loading a new page, which the
// redirect rules above cannot see. The browser reports tab changes here, with
// the address only for sites the extension may access.
// - While a page is still loading (pendingUrl is set), the redirect rules are
//   already handling it; redirecting again would restart that load.
// - Each new address is checked once, at the first report after it changes,
//   so a feed you opened while paused is not yanked away later.
const checked = new Map(); // tab id -> last address checked
chrome.tabs.onUpdated.addListener(async (tabId, _change, tab) => {
  const url = tab.url;
  if (!url || tab.pendingUrl || checked.get(tabId) === url) return;
  checked.set(tabId, url);
  const destination = findRedirect(await activeRules(), url);
  if (destination) chrome.tabs.update(tabId, { url: destination });
});
chrome.tabs.onRemoved.addListener((tabId) => checked.delete(tabId));

// The right-click menu. Clicking it lets the extension read this one tab's
// address ("activeTab"), and only at that moment.
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const url = /^https?:/.test(tab?.url ?? '') ? tab.url : '';
  switch (info.menuItemId) {
    case 'add-rule':
      chrome.tabs.create({
        url: chrome.runtime.getURL(url ? `options.html?add=${encodeURIComponent(url)}` : 'options.html#new'),
      });
      break;
    case 'pause':
      await pauseNow();
      break;
    case 'site-off': {
      const names = url ? await store.turnOffSite(storage, new URL(url).hostname) : [];
      flash(names.length ? 'off' : 'none');
      break;
    }
    case 'manage':
      chrome.runtime.openOptionsPage();
      break;
  }
});

// Requests from the popup, which may close before its own work finishes.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return false;
  const work = {
    pause: pauseNow,
    resume: resumeNow,
    'set-enabled': () => store.setEnabled(storage, msg.id, msg.on),
  }[msg?.cmd];
  if (!work) return false;
  work().then(() => reply({ ok: true }), (e) => reply({ ok: false, error: String(e) }));
  return true;
});
