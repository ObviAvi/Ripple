import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { check } from '../lib/conditions.ts';
import { makePlan } from '../lib/plan.ts';
import { simulate } from '../lib/simulate.ts';
import type { Store } from '../lib/types.ts';
import { SAMS_PLACES } from './answer-key.ts';

const load = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
const pets: Store = load('data/pawprint.json'), petReading = load('data/pawprint.reading.json');
const bikes: Store = load('data/bikes.json'), bikeReading = load('data/bikes.reading.json');
const sam = pets.profiles[0], jordan = bikes.profiles[0];

test('finds every place that depends on Max, and nothing else', () => {
  const plan = makePlan(pets, petReading, sam, ['pet_1_']);
  assert.deepEqual(plan.items.map((i) => i.name).sort(), [...SAMS_PLACES].sort());
});

test('Sam gets nothing about Max and keeps everything for Bella', () => {
  const plan = makePlan(pets, petReading, sam, ['pet_1_']);
  assert.ok(plan.before.some((s) => s.outdated));
  assert.equal(plan.after.filter((s) => s.outdated || /Max/.test(s.subject + s.text)).length, 0);
  for (const m of ['Birthday, pet 2', 'Small breed refill 1', 'Small breed refill 2', 'Small dog sweaters', 'Pack picks']) assert.ok(plan.after.some((s) => s.message === m), m);
});

test('changes only what described Max', () => {
  const plan = makePlan(pets, petReading, sam, ['pet_1_']);
  assert.ok(plan.changes.every((c) => !c.property.startsWith('pet_2_') && c.property !== 'loyalty_tier'));
  assert.deepEqual(plan.changes.find((c) => c.property === 'dog_sizes')?.after, ['small']);
});

test('losing Bella instead keeps everything for Max', () => {
  const plan = makePlan(pets, petReading, sam, ['pet_2_']);
  assert.ok(plan.after.some((s) => s.message === 'Orthopedic bed sale') && plan.after.some((s) => s.message === 'Joint care 1'));
  assert.ok(!plan.after.some((s) => s.message === 'Small dog sweaters' || s.message === 'Birthday, pet 2'));
});

test('the same engine handles a bike shop', () => {
  const plan = makePlan(bikes, bikeReading, jordan, ['bike_1_']);
  const left = plan.after.map((s) => s.message).sort();
  assert.deepEqual(left, ['Gift cards', 'Mud season kit', 'Service, bike 2', 'Trail tire refill']);
});

test('a flow email with a pause check is skipped only for paused customers', () => {
  const filter = { condition_groups: [{ conditions: [{ type: 'profile-property', property: "properties['ripple_paused']", filter: { type: 'list', operator: 'not-contains', value: 'X' } }] }] };
  assert.equal(check(filter, pets, sam), true);
  assert.equal(check(filter, pets, { ...sam, properties: { ripple_paused: ['X'] } }), false);
});

test('unsupported Klaviyo filters stop the run instead of being guessed', () => {
  assert.throws(() => check({ condition_groups: [{ conditions: [{ type: 'profile-region', region: 'US' }] }] }, pets, sam), /Unsupported/);
  assert.equal(simulate(pets, { ...sam, properties: {}, lists: [], id: 'nobody' }, 90).length, 0);
});
