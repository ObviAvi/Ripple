// Fills a Klaviyo account with the Pawprint sample store. Safe to run again: it skips what already exists.
// Flows and campaigns are created as drafts, so nothing is ever sent.
import { klaviyo, klaviyoAll } from '../lib/klaviyo.ts';
import { customers, properties } from '../data/customers.ts';
import { CAMPAIGNS, EMAILS, FLOWS, LISTS, METRICS, SEGMENTS, html } from '../data/pawprint.ts';

process.loadEnvFile('.env');

const byName = (rows: any[]) => Object.fromEntries(rows.map((r) => [r.attributes.name, r.id]));
const create = async (type: string, path: string, attributes: object) =>
  (await klaviyo(path, 'POST', { data: { type, attributes } })).data.id as string;
async function ensure(type: string, path: string, wanted: Record<string, () => object>) {
  const have = byName(await klaviyoAll(path));
  for (const [name, make] of Object.entries(wanted)) {
    if (have[name]) continue;
    have[name] = await create(type, path, { name, ...make() });
    console.log(`+ ${type}: ${name}`);
  }
  return have;
}
const none = () => ({});

const people = customers();
const list = await ensure('list', '/api/lists', Object.fromEntries(LISTS.map((n) => [n, none])));

const existing = Object.fromEntries((await klaviyoAll('/api/profiles?page[size]=100')).map((p) => [p.attributes.email, p.id]));
const fresh = people.filter((c) => !existing[c.email]);
await Promise.all(fresh.map(async (c) => {
  existing[c.email] = await create('profile', '/api/profiles', { email: c.email, first_name: c.first, last_name: c.last, properties: properties(c) });
}));
console.log(`+ ${fresh.length} profiles`);

const sendEvent = (metric: string, c: (typeof people)[0], time: string, props: object) =>
  klaviyo('/api/events', 'POST', { data: { type: 'event', attributes: {
    properties: props, time: `${time}T15:00:00Z`, unique_id: `${c.id}-${metric}-${JSON.stringify(props)}`,
    metric: { data: { type: 'metric', attributes: { name: metric } } },
    profile: { data: { type: 'profile', attributes: { email: c.email } } },
  } } });
await Promise.all(fresh.flatMap((c) => [
  ...c.orders.map((o) => sendEvent('Pawprint Order', c, o.time, { Item: o.item })),
  ...c.quiz.map((q) => sendEvent('Joint Care Quiz', c, q.time, { 'Pet Name': q.pet })),
]));

const join = (id: string, who: typeof people) =>
  who.length && klaviyo(`/api/lists/${id}/relationships/profiles`, 'POST', { data: who.map((c) => ({ type: 'profile', id: existing[c.email] })) });
await join(list['Pawprint Newsletter'], fresh);
await join(list['Big Dog Club'], fresh.filter((c) => c.bigDogClub));

let metric: Record<string, string> = {};
for (let i = 0; i < 20 && !METRICS.every((m) => metric[m]); i++) {
  if (i) await new Promise((r) => setTimeout(r, 3000));
  metric = byName(await klaviyoAll('/api/metrics'));
}

const template = await ensure('template', '/api/templates', Object.fromEntries(
  Object.entries(EMAILS).map(([n, e]) => [n, () => ({ editor_type: 'CODE', html: html(e) })])));
const segment = await ensure('segment', '/api/segments', Object.fromEntries(
  Object.entries(SEGMENTS).map(([n, definition]) => [n, () => ({ definition })])));
const ids = { list, metric, template, segment };
await ensure('flow', '/api/flows', Object.fromEntries(
  Object.entries(FLOWS).map(([n, make]) => [n, () => ({ definition: make(ids) })])));

const haveCampaigns = new Set((await klaviyoAll('/api/campaigns')).map((c) => c.attributes.definition?.name ?? c.attributes.name));
for (const c of CAMPAIGNS.filter((x) => !haveCampaigns.has(x.email))) {
  await create('campaign', '/api/campaigns', {
    definition: { name: c.email, description: `Planned send ${c.date}` },
    audiences: [{ temporary_id: 'aud', name: c.to[1], included: [ids[c.to[0]][c.to[1]]], excluded: [] }],
    messages: [{ audience_temporary_id: 'aud', name: c.email, variations: [{ definition: { name: c.email, details: {
      channel: 'email', template_id: template[c.email], from_email: 'hello@pawprint-demo.com', from_label: 'Pawprint', subject: EMAILS[c.email].subject, preview_text: '' } } }] }],
  });
  console.log(`+ campaign: ${c.email}`);
}
console.log('Store ready.');
