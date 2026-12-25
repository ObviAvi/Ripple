import { check, inAudience } from './conditions.ts';
import type { Flow, Profile, Props, Send, Store } from './types.ts';

const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * 864e5).toISOString().slice(0, 10);

// Klaviyo templates use Django tags. This covers the ones the sample stores use.
export function render(text: string, p: Profile, event: Props = {}) {
  return text
    .replace(/\{\{\s*(person|event)\|lookup:'([^']+)'(?:\|join:'([^']*)')?\s*\}\}/g, (_, from, key, join) => {
      const v = (from === 'person' ? p.properties : event)[key];
      return v == null ? '' : Array.isArray(v) ? v.join(join ?? ', ') : String(v);
    })
    .replace(/\{%.*?%\}/g, '').replace(/\s+/g, ' ').trim();
}

export const lookups = (text: string) => [...text.matchAll(/person\|lookup:'([^']+)'/g)].map((m) => m[1]);

type Entry = { date: string; event?: Props };

function entries(flow: Flow, store: Store, p: Profile, until: string): Entry[] {
  const [t] = flow.definition.triggers;
  if (t.type === 'metric') {
    return store.events
      .filter((e) => e.profileId === p.id && e.metricId === t.id && check(t.trigger_filter, store, p, e.properties))
      .map((e) => ({ date: e.date, event: e.properties }));
  }
  if (t.type === 'date' && t.date_field_type === 'profile-property') {
    const value = p.properties[t.date_profile_property.replace(/^properties\['(.+)'\]$/, '$1')];
    if (!value) return [];
    const out: Entry[] = [];
    for (let y = Number(store.today.slice(0, 4)); y <= Number(until.slice(0, 4)) + 1; y++) {
      out.push({ date: addDays(`${y}-${value.slice(5)}`, -t.timedelta_value_before_date) });
    }
    return out;
  }
  throw new Error(`Unsupported trigger: ${t.type}`);
}

export function simulate(store: Store, p: Profile, days: number): Send[] {
  const until = addDays(store.today, days);
  const inWindow = (d: string) => d >= store.today && d < until;
  const sends: Send[] = [];

  for (const flow of store.flows) {
    const { actions, entry_action_id, profile_filter } = flow.definition;
    for (const entry of entries(flow, store, p, until)) {
      let date = entry.date;
      let next: string | null = entry_action_id;
      while (next) {
        const a = actions.find((x) => x.id === next)!;
        next = a.links.next;
        if (a.type === 'target-date') continue;
        if (a.type === 'time-delay' && a.data.unit === 'days') { date = addDays(date, a.data.value); continue; }
        if (a.type !== 'send-email') throw new Error(`Unsupported step: ${a.type}`);
        const m = a.data.message;
        // Klaviyo checks these filters again right before each email.
        if (!inWindow(date) || !check(profile_filter, store, p) || !check(m.additional_filters, store, p)) continue;
        sends.push({
          date, message: m.name, subject: render(m.subject_line, p, entry.event), text: render(store.templates[m.template_id].text, p, entry.event),
          from: { kind: 'flow', id: flow.id, name: flow.name }, event: entry.event,
        });
      }
    }
  }
  for (const c of store.campaigns) {
    if (!inWindow(c.date) || !c.included.some((id) => inAudience(id, store, p)) || c.excluded.some((id) => inAudience(id, store, p))) continue;
    sends.push({ date: c.date, message: c.name, subject: render(c.subject, p), text: render(store.templates[c.template_id].text, p), from: { kind: 'campaign', id: c.id, name: c.name } });
  }
  return sends.sort((a, b) => a.date.localeCompare(b.date) || a.message.localeCompare(b.message));
}
