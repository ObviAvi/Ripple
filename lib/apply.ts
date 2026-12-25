import { klaviyo, klaviyoAll } from './klaviyo.ts';
import { holdName, pausedCondition, pauseFilter, PAUSED, type Plan } from './plan.ts';
import type { Profile, Store } from './types.ts';

const profileRef = (id: string) => ({ data: [{ type: 'profile', id }] });
const patchProfile = (id: string, properties: object, unset: string[]) =>
  klaviyo(`/api/profiles/${id}`, 'PATCH', { data: { type: 'profile', id, attributes: { properties }, meta: { patch_properties: { unset } } } });

// Checks go in before the profile changes, so no email can slip out in between.
async function addPauseChecks(plan: Plan, store: Store) {
  let added = 0;
  for (const x of plan.pause) {
    if (x.kind === 'flow') {
      const flow = (await klaviyo(`/api/flows/${x.id}?additional-fields[flow]=definition`)).data.attributes.definition;
      for (const action of flow.actions.filter((a: any) => a.type === 'send-email')) {
        const current = action.data.message.additional_filters;
        const next = pauseFilter(current, x.name);
        if (next === current) continue;
        action.data.message.additional_filters = next;
        await klaviyo(`/api/flow-actions/${action.id}`, 'PATCH', { data: { type: 'flow-action', id: action.id, attributes: { definition: action } } });
        added++;
      }
      continue;
    }
    const name = holdName(x.name);
    const hold = (await klaviyoAll('/api/segments')).find((s) => s.attributes.name === name)?.id
      ?? (await klaviyo('/api/segments', 'POST', { data: { type: 'segment', attributes: { name, definition: { condition_groups: [{ conditions: [pausedCondition(x.name, 'contains')] }] } } } })).data.id;
    const { audienceId } = store.campaigns.find((c) => c.id === x.id)!;
    const { definition } = (await klaviyo(`/api/campaign-audiences/${audienceId}`)).data.attributes;
    if (definition.excluded.includes(hold)) continue;
    await klaviyo(`/api/campaign-audiences/${audienceId}`, 'PATCH', { data: { type: 'campaign-audience', id: audienceId, attributes: { definition: { name: definition.name, included: definition.included, excluded: [...definition.excluded, hold] } } } });
    added++;
  }
  return added;
}

export async function apply(plan: Plan, store: Store, p: Profile, summary: string) {
  const checksAdded = await addPauseChecks(plan, store);
  await Promise.all(plan.leaveLists.map((id) => klaviyo(`/api/lists/${id}/relationships/profiles`, 'DELETE', profileRef(p.id))));
  const set = Object.fromEntries(plan.changes.filter((c) => c.after !== null).map((c) => [c.property, c.after]));
  if (plan.pause.length) set[PAUSED] = [...new Set([...(p.properties[PAUSED] ?? []), ...plan.pause.map((x) => x.name)])];
  await patchProfile(p.id, set, plan.changes.filter((c) => c.after === null).map((c) => c.property));
  await klaviyo('/api/events', 'POST', { data: { type: 'event', attributes: {
    properties: { Summary: summary, 'Places fixed': plan.items.length },
    metric: { data: { type: 'metric', attributes: { name: 'Ripple Update' } } },
    profile: { data: { type: 'profile', id: p.id, attributes: {} } },
  } } });
  return { checksAdded };
}

// Puts the customer back as they were. The pause checks stay, because they do nothing without the marker.
export async function undo(plan: Plan, p: Profile) {
  await patchProfile(p.id, Object.fromEntries(plan.changes.map((c) => [c.property, c.before])), [PAUSED]);
  await Promise.all(plan.leaveLists.map((id) => klaviyo(`/api/lists/${id}/relationships/profiles`, 'POST', profileRef(p.id))));
}

export async function readCustomer(p: Profile): Promise<Profile & { segments: string[] }> {
  const [profile, lists, segments] = await Promise.all([klaviyo(`/api/profiles/${p.id}`), klaviyoAll(`/api/profiles/${p.id}/lists`), klaviyoAll(`/api/profiles/${p.id}/segments`)]);
  return { ...p, properties: profile.data.attributes.properties, lists: lists.map((l) => l.id), segments: segments.map((s) => s.id) };
}
