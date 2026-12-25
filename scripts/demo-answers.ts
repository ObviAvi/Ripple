// Saves the AI model's answers to the example messages, so demo mode works without an OpenAI key.
import { readFileSync, writeFileSync } from 'node:fs';
import { understand } from '../lib/ai.ts';

process.loadEnvFile('.env');
const load = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
const examples: Record<string, string[]> = load('data/examples.json');
const out: Record<string, Record<string, unknown>> = {};
await Promise.all(Object.entries(examples).map(async ([name, messages]) => {
  const store = load(`data/${name}.json`), reading = load(`data/${name}.reading.json`);
  out[name] = Object.fromEntries(await Promise.all(messages.map(async (m) => [m, await understand(m, store.profiles[0], reading, store.today)])));
}));
writeFileSync('data/demo-answers.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
