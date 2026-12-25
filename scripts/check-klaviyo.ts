// Checks Ripple's logic against the real Klaviyo account:
// 1. its segment results match Klaviyo's for every customer, 2. approving and undoing an update really works.
import { readFileSync } from 'node:fs';
import { apply, readCustomer, undo } from '../lib/apply.ts';
import { inAudience } from '../lib/conditions.ts';
import { klaviyoAll } from '../lib/klaviyo.ts';
import { makePlan } from '../lib/plan.ts';
import type { Store } from '../lib/types.ts';

process.loadEnvFile('.env');
const load = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
const store: Store = load('data/pawprint.json');
const reading = load('data/pawprint.reading.json');

let agree = 0, differ: string[] = [];
await Promise.all(store.segments.map(async (s) => {
  const ids = new Set((await klaviyoAll(`/api/segments/${s.id}/profiles?page[size]=100`)).map((p) => p.id));
  for (const p of store.profiles) ids.has(p.id) === inAudience(s.id, store, p) ? agree++ : differ.push(`${p.email} / ${s.name}`);
}));
console.log(`Segments: ${agree} of ${agree + differ.length} results match Klaviyo`, differ);

const sam = store.profiles[0];
const plan = makePlan(store, reading, sam, ['pet_1_']);
const name = (id: string) => [...store.segments, ...store.lists].find((x) => x.id === id)?.name;
const show = async (label: string) => {
  const c = await readCustomer(sam);
  console.log(label, { pets: c.properties.pet_names, max: Object.keys(c.properties).filter((k) => k.startsWith('pet_1_')).length, sizes: c.properties.dog_sizes, count: c.properties.pet_count, paused: c.properties.ripple_paused, lists: c.lists.map(name), segments: c.segments.map(name).filter(Boolean) });
  return c;
};
const settle = async (want: boolean) => {
  const large = store.segments.find((s) => s.name === 'Large dog owners')!.id;
  const start = Date.now();
  while (Date.now() - start < 45_000 && (await readCustomer(sam)).segments.includes(large) !== want) await new Promise((r) => setTimeout(r, 2000));
  console.log(`  Klaviyo updated the segment after about ${Math.round((Date.now() - start) / 1000)}s`);
};
await show('before');
console.log(await apply(plan, store, sam, 'Max is no longer a current pet.'));
await settle(false);
await show('after');
await undo(plan, sam);
await settle(true);
await show('undone');
