import { klaviyo, klaviyoAll } from './klaviyo.ts';
import type { Store } from './types.ts';

const text = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#39;|&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

// Reads the parts of a Klaviyo account that Ripple needs.
// Only the sample store is kept: made-up profiles, and drafts created by the seed script.
export async function readKlaviyo(today: string): Promise<Store> {
  const DEFAULTS = /^(Engaged \(\d+ Days\)|New Subscribers|Ripple hold: .*)$/;
  const [profiles, lists, segments, flows, campaigns, metrics, events] = await Promise.all([
    klaviyoAll('/api/profiles?page[size]=100'), klaviyoAll('/api/lists'), klaviyoAll('/api/segments'), klaviyoAll('/api/flows'),
    klaviyoAll('/api/campaigns'), klaviyoAll('/api/metrics'),
    klaviyoAll('/api/events?page[size]=200&include=metric,profile'),
  ]);
  const ours = profiles.filter((p) => p.attributes.email?.endsWith('@pawprint-demo.com'));
  const usedLists = lists.filter((l) => ['Pawprint Newsletter', 'Big Dog Club'].includes(l.attributes.name));
  const planned = campaigns.filter((c) => c.attributes.definition.description?.startsWith('Planned send '));

  const [members, definitions, campaignParts] = await Promise.all([
    Promise.all(usedLists.map(async (l) => [l.id, new Set((await klaviyoAll(`/api/lists/${l.id}/profiles?page[size]=100`)).map((p) => p.id))] as const)),
    Promise.all(flows.map(async (f) => (await klaviyo(`/api/flows/${f.id}?additional-fields[flow]=definition`)).data)),
    Promise.all(planned.map(async (c) => {
      const [audience, message] = await Promise.all([klaviyo(`/api/campaigns/${c.id}/campaign-audiences`), klaviyo(`/api/campaigns/${c.id}/campaign-messages`)]);
      const variation = await klaviyo(`/api/campaign-variations/${message.data[0].relationships['campaign-variations'].data[0].id}`);
      return { c, audience: audience.data[0], details: variation.data.attributes.definition.details };
    })),
  ]);
  // Flows and campaigns use their own private copies of templates, which the template list leaves out.
  const used = new Set<string>([
    ...definitions.flatMap((f) => f.attributes.definition.actions).filter((a: any) => a.type === 'send-email').map((a: any) => a.data.message.template_id),
    ...campaignParts.map((c) => c.details.template_id),
  ]);
  const templates = await Promise.all([...used].map(async (id) => (await klaviyo(`/api/templates/${id}`)).data));
  const names = Object.fromEntries(metrics.map((m) => [m.id, m.attributes.name]));

  return {
    name: 'Pawprint', today,
    metrics: Object.fromEntries(flows.length ? definitions.flatMap((f) => f.attributes.definition.triggers).filter((t: any) => t.type === 'metric').map((t: any) => [t.id, names[t.id]]) : []),
    lists: usedLists.map((l) => ({ id: l.id, name: l.attributes.name })),
    segments: segments.filter((s) => !DEFAULTS.test(s.attributes.name)).map((s) => ({ id: s.id, name: s.attributes.name, definition: s.attributes.definition })),
    flows: definitions.map((f) => ({ id: f.id, name: f.attributes.name, definition: f.attributes.definition })),
    campaigns: campaignParts.map(({ c, audience, details }) => ({
      id: c.id, name: c.attributes.definition.name, date: c.attributes.definition.description.slice('Planned send '.length),
      audienceId: audience.id, included: audience.attributes.definition.included, excluded: audience.attributes.definition.excluded, subject: details.subject, template_id: details.template_id,
    })).sort((a, b) => a.date.localeCompare(b.date)),
    templates: Object.fromEntries(templates.map((t) => [t.id, { name: t.attributes.name, text: text(t.attributes.html) }])),
    profiles: ours.map((p) => ({
      id: p.id, email: p.attributes.email, first: p.attributes.first_name, last: p.attributes.last_name, properties: p.attributes.properties,
      lists: members.filter(([, ids]) => ids.has(p.id)).map(([id]) => id),
    })).sort((a, b) => Number(b.first === 'Sam') - Number(a.first === 'Sam') || a.email.localeCompare(b.email)),
    events: events.filter((e) => ours.some((p) => p.id === e.relationships.profile.data.id)).map((e) => ({
      profileId: e.relationships.profile.data.id, metricId: e.relationships.metric.data.id, date: e.attributes.datetime.slice(0, 10),
      properties: Object.fromEntries(Object.entries(e.attributes.event_properties).filter(([k]) => !k.startsWith('$'))),
    })),
  };
}
