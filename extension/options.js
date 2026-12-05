// options.js: runs the settings page: lists the rules, adds, edits, deletes
// and switches them, and exports or imports them as a JSON file. Saving or
// turning on a rule asks the browser for access to that rule's sites only;
// deleting the last rule for a site gives that access back.

import * as store from './store.js';
import { h, toggle, hasAccess, askAccess, storage } from './ui.js';

const $ = (id) => document.getElementById(id);
const form = $('form');
const fields = form.elements; // form.name would be the form's own name, so go through .elements
let rules = [];
let editing = null; // the rule being edited, or null for a new one
let importMode = 'merge';

function say(text, kind = '') {
  $('message').textContent = text;
  $('message').className = `message ${kind}`;
}

// Gives back access to sites that no rule uses any more.
async function dropUnusedAccess(before) {
  const unused = store.unusedOrigins(before, await store.getRules(storage));
  if (unused.length) await chrome.permissions.remove({ origins: unused }).catch(() => {});
}

// ---- the list ----

function ruleRow(rule, access) {
  const state = !rule.enabled ? 'off' : access ? 'live' : 'wait';
  const label = { off: 'off', live: 'on', wait: 'on · needs access' }[state];
  return h('li', { class: 'row rule' },
    h('span', { class: `dot ${state}` }),
    h('div', { class: 'who' },
      h('h3', { class: 'name' }, rule.name),
      h('span', { class: `state ${state}` }, label),
      h('dl', { class: 'facts' },
        h('dt', {}, 'sites'), h('dd', {}, rule.hosts.join('  ')),
        h('dt', {}, 'feed'), h('dd', {}, rule.feed.map((p) => h('code', {}, p))),
        h('dt', {}, 'go to'), h('dd', {}, h('code', {}, rule.destination))),
      h('div', { class: 'actions' },
        state === 'wait' && h('button', { type: 'button', class: 'primary', onclick: () => askAccess(rule) },
          `allow ${rule.hosts.join(', ')}`),
        h('button', { type: 'button', onclick: () => openEditor(rule) }, 'edit'),
        h('button', { type: 'button', class: 'danger', onclick: () => remove(rule) }, 'delete'))),
    toggle(rule.enabled, `Turn "${rule.name}" on or off`, async (on) => {
      if (on) askAccess(rule);
      await store.setEnabled(storage, rule.id, on);
    }));
}

async function render() {
  rules = await store.getRules(storage);
  const access = await Promise.all(rules.map(hasAccess));
  $('rules').replaceChildren(...(rules.length
    ? rules.map((r, i) => ruleRow(r, access[i]))
    : [h('li', { class: 'row muted' }, 'No rules. Add one, or add the ready-made rules back.')]));
  $('count').textContent = `[${rules.length}]`;

  // One button to allow every site that a rule which is on still needs.
  const waiting = rules.filter((r, i) => r.enabled && !access[i]);
  $('access').hidden = !waiting.length;
  if (waiting.length) {
    const sites = [...new Set(waiting.map((r) => r.hosts[0]))].join(', ');
    $('access-text').textContent = waiting.length === 1
      ? `"${waiting[0].name}" is on, but the browser has not allowed ${sites} yet.`
      : `${waiting.length} rules are on, but the browser has not allowed ${sites} yet.`;
    $('access-button').textContent = `allow ${sites}`;
    $('access-button').onclick = () => askAccess(waiting);
  }
}

async function remove(rule) {
  if (!confirm(`Delete "${rule.name}"?`)) return;
  const before = rules;
  await store.deleteRule(storage, rule.id);
  await dropUnusedAccess(before);
  say(`Deleted "${rule.name}".`);
}

// ---- the editor ----

function openEditor(rule = null, prefill = null) {
  editing = rule;
  const r = rule ?? prefill ?? { name: '', hosts: [], feed: [], destination: '' };
  fields.name.value = r.name;
  fields.hosts.value = r.hosts.join('\n');
  fields.feed.value = r.feed.join('\n');
  fields.destination.value = r.destination;
  $('errors').replaceChildren();
  $('editor-title').textContent = rule ? `edit · ${rule.name}` : 'new rule';
  $('editor').hidden = false;
  $('editor').scrollIntoView({ behavior: 'smooth' });
  fields.name.focus({ preventScroll: true });
}

function closeEditor() {
  $('editor').hidden = true;
  editing = null;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const rule = store.cleanRule({
    id: editing?.id,
    enabled: editing ? editing.enabled : true,
    name: fields.name.value,
    hosts: fields.hosts.value,
    feed: fields.feed.value.split('\n'),
    destination: fields.destination.value,
  });
  const errors = store.validateRule(rule, rules);
  $('errors').replaceChildren(...errors.map((t) => h('li', {}, t)));
  if (errors.length) return;

  const asked = rule.enabled ? askAccess(rule) : null; // must start inside the click
  const before = rules;
  await store.saveRule(storage, rule);
  await dropUnusedAccess(before);
  closeEditor();
  const granted = asked ? await asked : true;
  say(granted
    ? `Saved "${rule.name}".`
    : `Saved "${rule.name}". It will work once you allow ${rule.hosts.join(', ')}.`, granted ? '' : 'warn');
});

$('cancel').addEventListener('click', closeEditor);
$('new').addEventListener('click', () => openEditor());

// ---- backup ----

$('export').addEventListener('click', () => {
  const blob = new Blob([store.exportRules(rules)], { type: 'application/json' });
  const link = h('a', { href: URL.createObjectURL(blob), download: 'leedirect-rules.json' });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});

for (const [id, mode] of [['import-merge', 'merge'], ['import-replace', 'replace']]) {
  $(id).addEventListener('click', () => { importMode = mode; $('file').click(); });
}

$('file').addEventListener('change', async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  if (importMode === 'replace' && !confirm('Replace all your rules with the ones in this file?')) return;
  const before = rules;
  try {
    const n = await store.importRules(storage, await file.text(), importMode);
    await dropUnusedAccess(before);
    say(`Imported ${n} rule${n === 1 ? '' : 's'}. Rules that are on may need you to allow their sites.`);
  } catch (err) {
    say(`Nothing imported. ${err.errors ? err.errors.join(' ') : err.message}`, 'error');
  }
});

$('restore').addEventListener('click', async () => {
  try {
    const n = await store.restorePresets(storage);
    say(n ? `Added ${n} ready-made rule${n === 1 ? '' : 's'} back.` : 'All ready-made rules are already here.');
  } catch (err) {
    say(`Could not add them back. ${err.errors ? err.errors.join(' ') : err.message}`, 'error');
  }
});

// ---- start ----

chrome.storage.onChanged.addListener(render);
chrome.permissions.onAdded.addListener(render);
chrome.permissions.onRemoved.addListener(render);

await render();

// Opened from "Add a rule for this site": fill in that site and page.
const params = new URLSearchParams(location.search);
const from = params.get('add');
if (from) {
  try {
    const u = new URL(from);
    const host = u.hostname;
    const other = host.startsWith('www.') ? host.slice(4) : `www.${host}`;
    openEditor(null, {
      name: host.replace(/^www\./, ''),
      hosts: [host, other],
      feed: [u.pathname],
      destination: '',
    });
  } catch { openEditor(); }
} else if (location.hash === '#new') {
  openEditor();
}
if (params.has('welcome')) {
  say('Welcome. TikTok is on and goes to TikTok Studio once you allow tiktok.com above. The other ready-made rules are off.');
}
