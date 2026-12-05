// ui.js: small helpers shared by the popup and the settings page. It builds
// page elements safely (text is never read as HTML) and asks the browser for
// access to one rule's sites.

import { originsFor } from './store.js';

export const storage = chrome.storage.local;

// h('button', { class: 'x', onclick: fn }, 'text', childElement)
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'checked' || key === 'disabled') el[key] = !!value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child != null && child !== false) el.append(child instanceof Node ? child : String(child));
  }
  return el;
}

// An on/off switch. `onchange` gets the new state.
export function toggle(on, label, onchange) {
  return h('label', { class: 'switch', title: label },
    h('input', {
      type: 'checkbox', role: 'switch', checked: on, 'aria-label': label,
      onchange: (e) => onchange(e.target.checked),
    }),
    h('span', { class: 'track', 'aria-hidden': 'true' }));
}

export const hasAccess = (rule) => chrome.permissions.contains({ origins: originsFor(rule) });

// Must be called straight from a click, before anything is awaited: the
// browser only shows its question in answer to something the person did.
export const askAccess = (rules) => chrome.permissions
  .request({ origins: [...new Set([rules].flat().flatMap(originsFor))] })
  .catch(() => false);

export const timeOf = (ms) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
