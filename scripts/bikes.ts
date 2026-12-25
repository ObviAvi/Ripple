// Builds the second sample store, a bike shop, as a local file. It proves the engine isn't written around pets.
import { writeFileSync } from 'node:fs';
import type { Action, Flow, Store } from '../lib/types.ts';

const EMAILS: Record<string, [subject: string, text: string]> = {
  'Service, bike 1': ["Your {{ person|lookup:'bike_1_name' }} is due a tune-up", "It has been a year. Book a service for your {{ person|lookup:'bike_1_name' }}."],
  'Service, bike 2': ["Your {{ person|lookup:'bike_2_name' }} is due a tune-up", "It has been a year. Book a service for your {{ person|lookup:'bike_2_name' }}."],
  'Road tire refill': ['Those slicks are about done', 'Most riders replace 700x28 Road Tires after a season. Ready for a new pair?'],
  'Trail tire refill': ['Still got knobs left?', 'Most riders replace 29x2.4 Trail Tires after a season. Ready for a new pair?'],
  'Aero wheel sale': ['Free speed, 25% off', 'Deep-section carbon wheels for rim and disc brakes, made for long days on tarmac.'],
  'Saturday coffee ride': ['Saturday: 40 miles and a flat white', 'Meet the club at 8. Skinny tires, steady pace, good coffee.'],
  'Mud season kit': ['Mud season is coming', 'Fenders, pads and grips for the trails.'],
  'Two-bike rack': ['Where do they all go?', 'A wall rack for homes with more than one bike.'],
  'Gift cards': ['Gift cards, any amount', 'For the rider who has everything.'],
};
const id = (name: string) => name.toLowerCase().replace(/\W+/g, '-');
const prop = (property: string, filter: object) => ({ condition_groups: [{ conditions: [{ type: 'profile-property', property: `properties['${property}']`, filter }] }] });
const flow = (name: string, trigger: object, days: number | null, email: string): Flow => {
  const actions: Action[] = [
    { id: `${id(name)}-1`, ...(days === null ? { type: 'target-date', data: {} } : { type: 'time-delay', data: { unit: 'days', value: days } }), links: { next: `${id(name)}-2` } },
    { id: `${id(name)}-2`, type: 'send-email', data: { message: { name: email, subject_line: EMAILS[email][0], template_id: email, additional_filters: null } }, links: { next: null } },
  ];
  return { id: id(name), name, definition: { triggers: [trigger], profile_filter: null, actions, entry_action_id: actions[0].id } };
};
const bought = (n: number) => ({ type: 'date', date_field_type: 'profile-property', date_profile_property: `bike_${n}_bought`, timedelta_unit_before_date: 'days', timedelta_value_before_date: 0, recurrence_frequency: 'annually' });
const ordered = (item: string) => ({ type: 'metric', id: 'order', trigger_filter: { condition_groups: [{ conditions: [{ type: 'metric-property', metric_id: 'order', field: 'Item', filter: { type: 'string', operator: 'equals', value: item } }] }] } });
const campaign = (name: string, date: string, to: string) => ({ id: id(name), name, date, audienceId: '', included: [to], excluded: [], subject: EMAILS[name][0], template_id: name });

const store: Store = {
  name: 'Gearhouse', today: '2027-01-04', metrics: { order: 'Gearhouse Order' },
  lists: [{ id: 'everyone', name: 'Gearhouse News' }, { id: 'sunday', name: 'Coffee Ride Crew' }],
  segments: [
    { id: 'road', name: 'Road riders', definition: prop('bike_types', { type: 'list', operator: 'contains', value: 'road' }) },
    { id: 'trail', name: 'Trail riders', definition: prop('bike_types', { type: 'list', operator: 'contains', value: 'mountain' }) },
    { id: 'multi', name: 'Owns 2+ bikes', definition: prop('bike_count', { type: 'numeric', operator: 'greater-than', value: 1 }) },
  ],
  flows: [
    flow('Yearly service, first bike', bought(1), null, 'Service, bike 1'), flow('Yearly service, second bike', bought(2), null, 'Service, bike 2'),
    flow('Road tire refill', ordered('700x28 Road Tire'), 60, 'Road tire refill'), flow('Trail tire refill', ordered('29x2.4 Trail Tire'), 60, 'Trail tire refill'),
  ],
  campaigns: [
    campaign('Aero wheel sale', '2027-01-22', 'road'), campaign('Saturday coffee ride', '2027-02-05', 'sunday'), campaign('Gift cards', '2027-02-10', 'everyone'),
    campaign('Mud season kit', '2027-02-26', 'trail'), campaign('Two-bike rack', '2027-03-12', 'multi'),
  ],
  templates: Object.fromEntries(Object.entries(EMAILS).map(([name, [, text]]) => [name, { name, text }])),
  profiles: [{
    id: 'jordan', email: 'jordan.lee@gearhouse-demo.com', first: 'Jordan', last: 'Lee', lists: ['everyone', 'sunday'],
    properties: {
      bike_1_name: 'Domane', bike_1_type: 'road', bike_1_bought: '2023-02-18', bike_1_tire: '700x28 Road Tire',
      bike_2_name: 'Roscoe', bike_2_type: 'mountain', bike_2_bought: '2024-03-05', bike_2_tire: '29x2.4 Trail Tire',
      bike_names: ['Domane', 'Roscoe'], bike_types: ['road', 'mountain'], bike_count: 2,
    },
  }],
  events: [
    { profileId: 'jordan', metricId: 'order', date: '2026-11-20', properties: { Item: '700x28 Road Tire' } },
    { profileId: 'jordan', metricId: 'order', date: '2026-12-01', properties: { Item: '29x2.4 Trail Tire' } },
  ],
};
writeFileSync('data/bikes.json', JSON.stringify(store, null, 1));
