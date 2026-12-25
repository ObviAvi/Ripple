import { inAudience, propertiesUsed, propertyName } from './conditions.ts';
import { lookups, simulate } from './simulate.ts';
import type { MessageReading, Need, Profile, Props, Reading, Send, Store } from './types.ts';

type Thing = { slot: string; fields: Props };
export const PAUSED = 'ripple_paused';

export const things = (p: Profile, r: Reading): Thing[] =>
  r.slots
    .map((slot) => ({ slot, fields: Object.fromEntries(Object.entries(p.properties).filter(([k]) => k.startsWith(slot)).map(([k, v]) => [k.slice(slot.length), v])) }))
    .filter((t) => Object.keys(t.fields).length);

const older = (date: string, years: number, today: string) => Date.parse(today) - Date.parse(date) >= years * 365.25 * 864e5;
const fits = (t: Thing, needs: Need[], today: string) =>
  needs.every((n) => (n.op === 'equals' ? String(t.fields[n.field]) === n.value : older(t.fields[n.field], Number(n.value), today)));

function derive(rule: Reading['derived'][0], from: Thing[], today: string) {
  if (rule.rule === 'count') return from.length;
  const values = from.map((t) => t.fields[rule.field!]).filter((v) => v != null);
  return rule.rule === 'list' ? [...new Set(values)] : values.some((v) => older(v, rule.years!, today));
}

// Is this email still true for the customer once some of their things are gone?
export function isOutdated(m: MessageReading, all: Thing[], gone: string[], event: Props | undefined, today: string) {
  if (!m.needsThing) return false;
  if (m.slot) return gone.includes(m.slot);
  const left = all.filter((t) => !gone.includes(t.slot));
  if (m.eventProperty) {
    const named = event?.[m.eventProperty];
    return all.some((t) => gone.includes(t.slot) && Object.values(t.fields).includes(named)) && !left.some((t) => Object.values(t.fields).includes(named));
  }
  const fit = (ts: Thing[]) => ts.filter((t) => fits(t, m.needs, today)).length >= m.minCount;
  return fit(all) && !fit(left);
}

export type PropertyChange = { property: string; before: unknown; after: unknown };
export type Fix = 'profile' | 'list' | 'pause';
export type Item = {
  id: string; kind: 'property' | 'segment' | 'list' | 'flow' | 'campaign'; name: string; why: string; fix: Fix;
  from: string[];       // ids of the items that lead here
  namesIt: boolean;     // would a search for the thing's name have found it?
  sends: Send[];        // outdated emails it would have sent in the window
};
export type Plan = {
  gone: string[]; kept: string[];
  changes: PropertyChange[]; leaveLists: string[]; pause: { kind: 'flow' | 'campaign'; id: string; name: string }[];
  items: Item[];
  before: (Send & { outdated: boolean })[]; after: (Send & { outdated: boolean })[];
  warnings: string[];
};

export const holdName = (campaign: string) => `Ripple hold: ${campaign}`;

// The store as it will look once the pause checks are in place.
export function withPauseChecks(store: Store, pause: Plan['pause']): Store {
  if (!pause.length) return store;
  const s = structuredClone(store);
  for (const x of pause) {
    if (x.kind === 'flow') {
      for (const a of s.flows.find((f) => f.id === x.id)!.definition.actions) if (a.type === 'send-email') a.data.message.additional_filters = pauseFilter(a.data.message.additional_filters, x.name);
    } else {
      s.segments.push({ id: holdName(x.name), name: holdName(x.name), definition: { condition_groups: [{ conditions: [pausedCondition(x.name, 'contains')] }] } });
      s.campaigns.find((c) => c.id === x.id)!.excluded.push(holdName(x.name));
    }
  }
  return s;
}
export const pausedCondition = (name: string, operator: 'contains' | 'not-contains') => ({ type: 'profile-property', property: `properties['${PAUSED}']`, filter: { type: 'list', operator, value: name } });
export function pauseFilter(existing: any, name: string) {
  const groups = existing?.condition_groups ?? [];
  const mine = pausedCondition(name, 'not-contains');
  return groups.some((g: any) => JSON.stringify(g).includes(PAUSED) && JSON.stringify(g).includes(name)) ? existing : { condition_groups: [...groups, { conditions: [mine] }] };
}

export function makePlan(store: Store, reading: Reading, p: Profile, gone: string[], days = 90): Plan {
  const all = things(p, reading);
  const left = all.filter((t) => !gone.includes(t.slot));
  const label = (t: Thing) => String(t.fields.name ?? Object.values(t.fields)[0]);
  const goneNames = all.filter((t) => gone.includes(t.slot)).map(label);
  const warnings: string[] = [];
  const same = (a: unknown, b: unknown) => JSON.stringify(Array.isArray(a) ? [...a].sort() : a) === JSON.stringify(Array.isArray(b) ? [...b].sort() : b);

  // 1. The profile: drop the thing's own fields, then recompute the fields that summarize all things.
  const changes: PropertyChange[] = Object.keys(p.properties).filter((k) => gone.some((s) => k.startsWith(s))).map((k) => ({ property: k, before: p.properties[k], after: null }));
  for (const d of reading.derived) {
    const before = p.properties[d.property];
    if (before === undefined) continue;
    if (!same(before, derive(d, all, store.today))) warnings.push(`${d.property} already disagrees with the rest of the profile, so check it by hand.`);
    const next = derive(d, left, store.today);
    const after = Array.isArray(next) && !next.length ? null : next;
    if (!same(before, after)) changes.push({ property: d.property, before, after });
  }
  const properties = { ...p.properties };
  for (const c of changes) c.after === null ? delete properties[c.property] : (properties[c.property] = c.after);

  // 2. Lists don't update themselves, so leave the ones that no longer fit.
  const listInfo = (id: string) => reading.lists.find((l) => l.list === store.lists.find((x) => x.id === id)?.name);
  const leaveLists = p.lists.filter((id) => {
    const l = listInfo(id);
    return l?.needsThing && !left.some((t) => fits(t, l.needs, store.today));
  });
  const fixed: Profile = { ...p, properties, lists: p.lists.filter((id) => !leaveLists.includes(id)) };

  // 3. Whatever would still send an outdated email needs a pause check.
  const read = (name: string) => reading.messages.find((m) => m.message === name);
  const source = new Map<string, string>([
    ...store.flows.flatMap((f) => f.definition.actions.filter((a) => a.type === 'send-email').map((a) => [a.data.message.name, a.data.message.subject_line + store.templates[a.data.message.template_id].text] as const)),
    ...store.campaigns.map((c) => [c.name, c.subject + store.templates[c.template_id].text] as const),
  ]);
  // An email can also be wrong just because it fills in the old name.
  const fillsInName = (s: Send) => goneNames.some((n) => (s.subject + s.text).includes(n) && !source.get(s.message)!.includes(n));
  const mark = (s: Send) => ({ ...s, outdated: isOutdated(read(s.message)!, all, gone, s.event, store.today) || fillsInName(s) });
  const YEAR = 365;
  const beforeYear = simulate(store, p, YEAR).map(mark);
  const still = simulate(store, fixed, YEAR).map(mark).filter((s) => s.outdated);
  const pause = [...new Map(still.map((s) => [s.from.id, s.from])).values()];
  if (pause.length) fixed.properties = { ...properties, [PAUSED]: [...new Set([...(p.properties[PAUSED] ?? []), ...pause.map((x) => x.name)])] };

  // 4. The map: everything that rested on the old fact, and what led there.
  const mentions = (...text: unknown[]) => goneNames.some((n) => JSON.stringify(text).includes(n));
  const items: Item[] = changes.map((c) => ({
    id: `property:${c.property}`, kind: 'property', name: c.property, fix: 'profile', from: [], sends: [], namesIt: mentions(c.before),
    why: c.after === null ? `Only described ${goneNames.join(' and ')}` : `Changes from ${show(c.before)} to ${show(c.after)}`,
  }));
  const changed = new Set(changes.map((c) => c.property));
  const uses = (props: string[]) => props.filter((x) => changed.has(x)).map((x) => `property:${x}`);
  for (const s of store.segments) {
    const was = inAudience(s.id, store, p);
    if (was === inAudience(s.id, store, fixed)) continue;
    items.push({ id: s.id, kind: 'segment', name: s.name, fix: 'profile', sends: [], namesIt: false, from: uses(propertiesUsed(s.definition)), why: was ? `${p.first} no longer belongs here` : `${p.first} now belongs here` });
  }
  for (const id of leaveLists) {
    const name = store.lists.find((l) => l.id === id)!.name;
    items.push({ id, kind: 'list', name, fix: 'list', from: [], sends: [], namesIt: false, why: listInfo(id)!.why });
  }
  const window = simulate(store, p, days).map(mark);
  for (const kind of ['flow', 'campaign'] as const) {
    const sources = new Map(beforeYear.filter((s) => s.outdated && s.from.kind === kind).map((s) => [s.from.id, s]));
    for (const [id, s] of sources) {
      const flow = store.flows.find((f) => f.id === id);
      const campaign = store.campaigns.find((c) => c.id === id);
      const trigger = flow?.definition.triggers[0];
      items.push({
        id, kind, name: s.from.name, fix: pause.some((x) => x.id === id) ? 'pause' : leaveLists.some((l) => campaign?.included.includes(l)) ? 'list' : 'profile',
        from: [
          ...uses([...new Set([propertyName(trigger?.date_profile_property ?? ''), ...propertiesUsed(flow?.definition.profile_filter), ...lookups(source.get(s.message)!)])]),
          ...(campaign?.included ?? []).filter((x) => items.some((i) => i.id === x)),
        ],
        sends: window.filter((x) => x.outdated && x.from.id === id), namesIt: mentions(s.subject, s.text), why: `Assumes: ${read(s.message)!.why[0].toLowerCase()}${read(s.message)!.why.slice(1)}`,
      });
    }
  }

  const after = simulate(withPauseChecks(store, pause), fixed, days).map(mark);
  const kept = new Set(after.map((s) => s.date + s.message));
  const alsoStops = window.filter((s) => !kept.has(s.date + s.message) && pause.some((x) => x.id === s.from.id) && !s.outdated);
  for (const name of new Set(alsoStops.map((s) => s.from.name))) {
    warnings.push(`Pausing "${name}" also stops ${alsoStops.filter((s) => s.from.name === name).length} emails that are still right. Klaviyo can't pause it for one ${reading.noun} only.`);
  }

  return {
    gone: goneNames, kept: left.map(label), changes, leaveLists, pause, items, warnings,
    before: window, after,
  };
}

export const show = (v: unknown) => (v == null ? 'nothing' : Array.isArray(v) ? v.join(', ') : v === true ? 'yes' : v === false ? 'no' : String(v));
