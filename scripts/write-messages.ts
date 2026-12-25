// Writes the test messages with a different model from the one Ripple uses. Run once; the result is committed.
import { writeFileSync } from 'node:fs';
import { customers } from '../data/customers.ts';

process.loadEnvFile('.env');
const HOW = ['use the name', 'use the name', 'do not use any name, describe the pet so it cannot be confused with the others', 'use a nickname that is an obvious short form of the name', 'mention another pet of theirs too, and what it is doing, if they have one'];
const WHAT = ['died', 'died', 'was rehomed with a relative', 'died', 'now lives with an ex-partner'];
const TRICKY = ['a pet is unwell but still alive', 'a pet dislikes a product', 'a pet went missing and came home', 'they were vague: "we lost one of them", without any hint which', 'they ask about a delivery and mention a pet in passing', 'they say goodbye to an old pet bed or toy, not to a pet'];

async function write(prompt: string): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-6.2-sol', store: false, input: prompt }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error?.message);
  return j.output.flatMap((o: any) => o.content ?? []).map((c: any) => c.text).join('').trim().replace(/^"|"$/g, '');
}
const base = 'Write a short message (1 to 3 sentences) that a real customer might send to an online pet store. Casual, ordinary, natural. Return only the message, with no signature.';
const people = customers();
const clear = people.map((c, i) => ({ customer: c.id, gone: i === 0 ? [0] : c.pets.length > 1 && i % 12 === 0 ? [0, 1] : [i % c.pets.length] }));
const tricky = Array.from({ length: 30 }, (_, i) => ({ customer: people[i * 2 + 1].id, kind: TRICKY[i % TRICKY.length] }))
  .map((t) => (t.kind.startsWith('they were vague') && people.find((c) => c.id === t.customer)!.pets.length < 2 ? { ...t, customer: 'sam' } : t));

const jobs = [
  ...clear.map((x, i) => async () => {
    const c = people.find((p) => p.id === x.customer)!;
    const text = i === 0 ? 'Max passed away last week.' : await write(`${base}\nTheir pets: ${JSON.stringify(c.pets)}\nWhat happened: ${x.gone.map((g) => c.pets[g].name).join(' and ')} ${WHAT[i % 5]}. The message must make clear that this pet is no longer theirs. How to refer to it: ${x.gone.length > 1 ? 'use both names' : HOW[i % 5]}.`);
    return { ...x, text, expect: 'gone' };
  }),
  ...tricky.map((x) => async () => {
    const c = people.find((p) => p.id === x.customer)!;
    return { ...x, gone: [], text: await write(`${base}\nTheir pets: ${JSON.stringify(c.pets)}\nSituation: ${x.kind}. Nobody reading it could safely conclude that one specific pet is gone.`), expect: 'nothing' };
  }),
];
const out: any[] = [];
await Promise.all(Array.from({ length: 12 }, async (_, w) => { for (let i = w; i < jobs.length; i += 12) out[i] = await jobs[i](); }));
writeFileSync('test/messages.json', JSON.stringify(out, null, 1));
for (const m of out) console.log(`${m.customer}\t${m.gone.map((g: number) => people.find((p) => p.id === m.customer)!.pets[g].name).join('+') || '-'}\t${m.text}`);
