// store.js: keeps the rules and the pause time in the browser's local storage
// on this device (never synced). It checks every rule before saving it, and it
// handles export and import. `storage` is anything with chrome.storage.local's
// get/set, so Node tests can pass an in-memory stand-in.

import { PRESETS } from './presets.js';
import { normalizeHost, isValidHost, patternProblem, matchesFeed } from './match.js';

export const LIMITS = { rules: 100, hosts: 10, feed: 30, name: 60 };
export const EXPORT_FORMAT = 'leedirect/1';

export class RuleError extends Error {
  constructor(errors) {
    super(errors.join('\n'));
    this.errors = errors;
  }
}

const copy = (rule) => ({ ...rule, hosts: [...rule.hosts], feed: [...rule.feed] });
const unique = (list) => [...new Set(list)];
const toList = (x) => (Array.isArray(x) ? x : String(x ?? '').split(/[\s,]+/))
  .map((s) => String(s).trim()).filter(Boolean);
const newId = () => crypto.randomUUID();

// Tidies user input into a rule: trims text, lowercases sites, drops repeats.
export function cleanRule(input) {
  const id = typeof input.id === 'string' && /^[\w-]{1,64}$/.test(input.id) ? input.id : newId();
  return {
    id,
    name: String(input.name ?? '').trim(),
    enabled: input.enabled === true,
    hosts: unique(toList(input.hosts).map(normalizeHost).filter(Boolean)),
    feed: unique(toList(input.feed)),
    destination: String(input.destination ?? '').trim(),
  };
}

// Returns a list of problems, empty when the rule is fine. `others` are the
// rules it will sit beside: no rule may send you to another rule's feed, since
// that would send you round in circles.
export function validateRule(rule, others = []) {
  const errors = [];
  if (!rule.name) errors.push('Give the rule a name.');
  if (rule.name.length > LIMITS.name) errors.push(`Keep the name under ${LIMITS.name} characters.`);
  if (!rule.hosts.length) errors.push('Add at least one site, such as www.example.com.');
  if (rule.hosts.length > LIMITS.hosts) errors.push(`Use at most ${LIMITS.hosts} sites per rule.`);
  for (const h of rule.hosts) {
    if (!isValidHost(h)) errors.push(`"${h}" is not a site name like www.example.com.`);
  }
  if (!rule.feed.length) errors.push('Add at least one feed address, such as /.');
  if (rule.feed.length > LIMITS.feed) errors.push(`Use at most ${LIMITS.feed} feed addresses per rule.`);
  for (const p of rule.feed) {
    const problem = patternProblem(p);
    if (problem) errors.push(`Feed address "${p}" ${problem}.`);
  }
  let dest = null;
  try { dest = new URL(rule.destination); } catch { /* reported below */ }
  if (!dest || dest.protocol !== 'https:') {
    errors.push('"Go to" must be a full address starting with https://');
  }
  if (errors.length) return errors;

  for (const other of [rule, ...others.filter((o) => o.id !== rule.id)]) {
    if (matchesFeed(other, rule.destination)) {
      errors.push(`"Go to" counts as the feed of "${other.name}", which would send you in a circle.`);
    }
    if (other !== rule && matchesFeed(rule, other.destination)) {
      errors.push(`This feed includes where "${other.name}" sends you, which would send you in a circle.`);
    }
  }
  return errors;
}

// Checks a whole list; problems are prefixed with the rule's name.
export function validateAll(rules) {
  const errors = [];
  if (rules.length > LIMITS.rules) errors.push(`At most ${LIMITS.rules} rules.`);
  for (const r of rules) {
    for (const e of validateRule(r, rules)) errors.push(`${r.name || '(no name)'}: ${e}`);
  }
  return errors;
}

// The address patterns the browser is asked to allow for a rule.
export const originsFor = (rule) => rule.hosts.map((h) => `*://${h}/*`);

// Sites that `before` needed and `after` no longer does, as origin patterns.
export function unusedOrigins(before, after) {
  const still = new Set(after.flatMap(originsFor));
  return unique(before.flatMap(originsFor)).filter((o) => !still.has(o));
}

// "www.tiktok.com" and "m.tiktok.com" count as the same site as "tiktok.com".
export const sameSite = (a, b) => a.replace(/^(www|m)\./, '') === b.replace(/^(www|m)\./, '');

// ---- reading and writing ----

// The saved rules. On first use, saves and returns the ready-made ones.
export async function getRules(storage) {
  const { rules } = await storage.get('rules');
  if (Array.isArray(rules)) return rules;
  const seeded = PRESETS.map(copy);
  await storage.set({ rules: seeded });
  return seeded;
}

const putRules = (storage, rules) => storage.set({ rules });

// Adds a rule, or replaces the one with the same id. Throws RuleError.
export async function saveRule(storage, input) {
  const rules = await getRules(storage);
  const rule = cleanRule(input);
  const errors = validateRule(rule, rules);
  if (errors.length) throw new RuleError(errors);
  const i = rules.findIndex((r) => r.id === rule.id);
  if (i >= 0) rules[i] = rule;
  else if (rules.length >= LIMITS.rules) throw new RuleError([`At most ${LIMITS.rules} rules.`]);
  else rules.push(rule);
  await putRules(storage, rules);
  return rule;
}

export async function deleteRule(storage, id) {
  const rules = await getRules(storage);
  await putRules(storage, rules.filter((r) => r.id !== id));
}

export async function setEnabled(storage, id, on) {
  const rules = await getRules(storage);
  for (const r of rules) if (r.id === id) r.enabled = !!on;
  await putRules(storage, rules);
}

// Turns off every rule for the given site. Returns the names turned off.
export async function turnOffSite(storage, host) {
  const site = normalizeHost(host);
  const rules = await getRules(storage);
  const hit = rules.filter((r) => r.enabled && r.hosts.some((h) => sameSite(h, site)));
  if (!hit.length) return [];
  for (const r of hit) r.enabled = false;
  await putRules(storage, rules);
  return hit.map((r) => r.name);
}

// Adds back any ready-made rule that was deleted. Returns how many.
export async function restorePresets(storage) {
  const rules = await getRules(storage);
  const missing = PRESETS.filter((p) => !rules.some((r) => r.id === p.id)).map(copy);
  if (!missing.length) return 0;
  const next = [...rules, ...missing];
  const errors = validateAll(next);
  if (errors.length) throw new RuleError(errors);
  await putRules(storage, next);
  return missing.length;
}

// ---- pause ----

export async function getPausedUntil(storage) {
  const { pausedUntil } = await storage.get('pausedUntil');
  return Number(pausedUntil) || 0;
}

export const isPaused = (until, now = Date.now()) => until > now;

export async function pause(storage, minutes, now = Date.now()) {
  const until = now + minutes * 60_000;
  await storage.set({ pausedUntil: until });
  return until;
}

export const resume = (storage) => storage.set({ pausedUntil: 0 });

// ---- export and import ----

export function exportRules(rules) {
  return JSON.stringify({ format: EXPORT_FORMAT, rules: rules.map(copy) }, null, 2);
}

// Reads an exported file. Accepts the export format or a bare list of rules.
// Throws RuleError when anything is wrong; nothing is half-imported.
export function parseImport(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new RuleError(['That file is not valid JSON.']); }
  const list = Array.isArray(data) ? data : data?.rules;
  if (!Array.isArray(list) || (!Array.isArray(data) && data.format !== EXPORT_FORMAT)) {
    throw new RuleError(['That file is not a leedirect export.']);
  }
  const seen = new Set();
  const rules = list.map((item) => {
    if (!item || typeof item !== 'object') throw new RuleError(['The file holds something that is not a rule.']);
    const r = cleanRule(item);
    if (seen.has(r.id)) r.id = newId();
    seen.add(r.id);
    return r;
  });
  const errors = validateAll(rules);
  if (errors.length) throw new RuleError(errors);
  return rules;
}

// "merge": imported rules replace saved ones with the same id, others are added.
// "replace": the imported rules become the whole list.
export function combine(existing, incoming, mode) {
  if (mode === 'replace') return incoming;
  const byId = new Map(incoming.map((r) => [r.id, r]));
  const kept = existing.map((r) => byId.get(r.id) ?? r);
  const added = incoming.filter((r) => !existing.some((e) => e.id === r.id));
  return [...kept, ...added];
}

export async function importRules(storage, text, mode) {
  const incoming = parseImport(text);
  const next = combine(await getRules(storage), incoming, mode);
  const errors = validateAll(next);
  if (errors.length) throw new RuleError(errors);
  await putRules(storage, next);
  return incoming.length;
}
