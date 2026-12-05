// popup.js: fills the left-click list. Each rule gets an on/off switch; the
// footer pauses for 10 minutes or opens the settings page. Changes go through
// background.js, because the popup can close before its own work finishes.

import * as store from './store.js';
import { h, toggle, hasAccess, askAccess, storage, timeOf } from './ui.js';

const list = document.getElementById('rules');
const status = document.getElementById('status');
const pauseButton = document.getElementById('pause');
let paused = false;

const send = (msg) => chrome.runtime.sendMessage(msg);

function row(rule, needsAccess) {
  const state = !rule.enabled ? 'off' : needsAccess ? 'wait' : 'live';
  return h('li', { class: 'row' },
    h('span', { class: `dot ${state}`, title: state }),
    h('div', { class: 'who' },
      h('span', { class: 'name' }, rule.name),
      needsAccess
        ? h('button', { class: 'link warn', type: 'button', onclick: () => askAccess(rule) },
          `allow ${rule.hosts[0]} →`)
        : h('span', { class: 'muted' }, rule.hosts[0])),
    toggle(rule.enabled, `Turn "${rule.name}" on or off`, (on) => {
      if (on) askAccess(rule); // asks only if the site is not allowed yet
      send({ cmd: 'set-enabled', id: rule.id, on });
    }));
}

async function render() {
  const [rules, until] = await Promise.all([store.getRules(storage), store.getPausedUntil(storage)]);
  paused = store.isPaused(until);
  const rows = await Promise.all(rules.map(async (r) => row(r, r.enabled && !(await hasAccess(r)))));
  list.replaceChildren(...(rows.length ? rows : [h('li', { class: 'row muted' }, 'No rules yet.')]));
  const on = rules.filter((r) => r.enabled).length;
  status.textContent = paused ? `paused · back ${timeOf(until)}` : `${on} on`;
  status.className = `status ${paused ? 'off' : 'live'}`;
  pauseButton.textContent = paused ? 'resume now' : 'pause 10 min';
}

pauseButton.addEventListener('click', () => send({ cmd: paused ? 'resume' : 'pause' }));
document.getElementById('manage').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
  window.close();
});

chrome.storage.onChanged.addListener(render);
chrome.permissions.onAdded.addListener(render);
render();
