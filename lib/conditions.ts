import type { Condition, Filter, Profile, Store } from './types.ts';

const DAY = 864e5;
const matches: Record<string, (v: any, f: any, today: string) => boolean> = {
  string: (v, f) => ({ equals: v === f.value, 'not-equals': v !== f.value, contains: String(v ?? '').includes(f.value), 'not-contains': !String(v ?? '').includes(f.value) })[f.operator as string]!,
  numeric: (v, f) => typeof v === 'number' && ({ equals: v === f.value, 'not-equals': v !== f.value, 'greater-than': v > f.value, 'greater-than-or-equal': v >= f.value, 'less-than': v < f.value, 'less-than-or-equal': v <= f.value })[f.operator as string]!,
  boolean: (v, f) => v === f.value,
  list: (v, f) => (Array.isArray(v) && v.includes(f.value)) === (f.operator === 'contains'),
  existence: (v, f) => (v != null) === (f.operator === 'is-set'),
  date: (v, f, today) => f.operator === 'at-least' && f.unit === 'day' && v != null && Date.parse(today) - Date.parse(v) >= f.quantity * DAY,
};

export const propertyName = (path: string) => /^properties\['(.+)'\]$/.exec(path)?.[1] ?? path;

function test(value: any, filter: any, today: string) {
  const fn = matches[filter.type];
  const result = fn?.(value, filter, today);
  if (result === undefined) throw new Error(`Unsupported filter: ${filter.type} ${filter.operator}`);
  return result;
}

export function check(filter: Filter | undefined, store: Store, p: Profile, eventProps: Record<string, any> = {}): boolean {
  if (!filter) return true;
  const one = (c: Condition): boolean => {
    if (c.type === 'profile-property') return test(p.properties[propertyName(c.property)], c.filter, store.today);
    if (c.type === 'metric-property') return test(eventProps[c.field], c.filter, store.today);
    if (c.type === 'profile-group-membership') return c.group_ids.some((id: string) => inAudience(id, store, p)) === c.is_member;
    throw new Error(`Unsupported condition: ${c.type}`);
  };
  return filter.condition_groups.every((g) => g.conditions.some(one));
}

export function inAudience(id: string, store: Store, p: Profile): boolean {
  const segment = store.segments.find((s) => s.id === id);
  return segment ? check(segment.definition, store, p) : p.lists.includes(id);
}

export const propertiesUsed = (filter: Filter | undefined) =>
  (filter?.condition_groups ?? []).flatMap((g) => g.conditions).filter((c) => c.type === 'profile-property').map((c) => propertyName(c.property));
