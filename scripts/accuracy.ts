// Compares Ripple with two simple options across 60 made-up customers.
// Uses saved AI answers by default. Add --live to ask the model again.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { customers } from '../data/customers.ts';
import { understand } from '../lib/ai.ts';
import { makePlan } from '../lib/plan.ts';
import { simulate } from '../lib/simulate.ts';
import type { Profile, Reading, Send, Store, Understanding } from '../lib/types.ts';
import { isWrong, SAMS_PLACES } from '../test/answer-key.ts';

const load = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
const store: Store = load('data/pawprint.json');
const reading: Reading = load('data/pawprint.reading.json');
const cases = load('test/messages.json') as { customer: string; gone: number[]; text: string; expect: string; kind?: string }[];
const people = customers();
const profileOf = (id: string) => store.profiles.find((p) => p.email === people.find((c) => c.id === id)!.email)!;

const CACHE = 'test/ai-answers.json';
let answers: Understanding[] = existsSync(CACHE) ? load(CACHE) : [];
if (process.argv.includes('--live') || !answers.length) {
  process.loadEnvFile('.env');
  answers = [];
  await Promise.all(Array.from({ length: 15 }, async (_, w) => {
    for (let i = w; i < cases.length; i += 15) answers[i] = await understand(cases[i].text, profileOf(cases[i].customer), reading, store.today);
  }));
  writeFileSync(CACHE, JSON.stringify(answers, null, 1));
}

const DAYS = 90;
function searchForName(p: Profile, names: string[]): Send[] {
  const has = (v: unknown) => names.some((n) => String(v).includes(n));
  const properties = Object.fromEntries(Object.entries(p.properties).flatMap(([k, v]) => (Array.isArray(v) ? [[k, v.filter((x) => !has(x))]] : has(v) ? [] : [[k, v]])));
  return simulate(store, { ...p, properties }, DAYS).filter((s) => !has(s.subject) && !has(s.text));
}

const total = { wrongBefore: 0, rightBefore: 0 };
const score = { 'Ripple': [0, 0], 'Search for the name': [0, 0], 'Block all marketing': [0, 0] } as Record<string, [number, number]>;
const misread: string[] = [], misses: string[] = [];
let understood = 0, leftAlone = 0;

cases.forEach((c, i) => {
  const person = people.find((x) => x.id === c.customer)!;
  const p = profileOf(c.customer);
  const a = answers[i];
  if (c.expect === 'nothing') {
    a.goneSlots.length === 0 ? leftAlone++ : misread.push(`${c.text} -> ${a.summary}`);
    return;
  }
  const want = c.gone.map((g) => `pet_${g + 1}_`).sort().join();
  [...a.goneSlots].sort().join() === want ? understood++ : misread.push(`${c.text} -> ${a.status} ${a.goneSlots}`);

  const wrong = (s: Send) => isWrong(s.message, person, c.gone, s.text, s.event?.['Pet Name']);
  const key = (s: Send) => `${s.date} ${s.message}`;
  const before = simulate(store, p, DAYS);
  // An email counts as right if it would still fit once the pet's name is taken out of it.
  const fixable = (s: Send) => !isWrong(s.message, person, c.gone, '', s.event?.['Pet Name']);
  const right = new Set(before.filter(fixable).map(key));
  total.wrongBefore += before.filter(wrong).length;
  total.rightBefore += right.size;

  const results: Record<string, Send[]> = {
    'Ripple': makePlan(store, reading, p, a.goneSlots, DAYS).after,
    'Search for the name': searchForName(p, c.gone.map((g) => person.pets[g].name)),
    'Block all marketing': [],
  };
  for (const [name, sends] of Object.entries(results)) {
    const kept = new Set(sends.filter((s) => !wrong(s)).map(key));
    const lost = [...right].filter((k) => !kept.has(k));
    score[name][0] += sends.filter(wrong).length;
    score[name][1] += lost.length;
    if (name === 'Ripple') misses.push(...sends.filter(wrong).map((s) => `${c.customer} still gets ${key(s)}`), ...lost.map((k) => `${c.customer} loses ${k}`));
  }
});

const sam = makePlan(store, reading, profileOf('sam'), ['pet_1_'], DAYS);
const found = sam.items.map((x) => x.name);
const result = {
  customers: people.length, days: DAYS, ...total,
  approaches: Object.fromEntries(Object.entries(score).map(([k, [stillSent, lost]]) => [k, { stillSent, lost }])),
  messages: { clear: people.length, understood, tricky: cases.length - people.length, leftAlone },
  sam: { places: SAMS_PLACES.length, found: SAMS_PLACES.filter((x) => found.includes(x)).length, extra: found.filter((x) => !SAMS_PLACES.includes(x)), byName: sam.items.filter((x) => x.namesIt).length },
};
writeFileSync('data/accuracy.json', JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, null, 1));
if (misread.length) console.log('Misread messages:\n ' + misread.join('\n '));
if (misses.length) console.log('Ripple mistakes:\n ' + misses.join('\n '));
