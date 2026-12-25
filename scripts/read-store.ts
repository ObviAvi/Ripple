// Has the AI model read a store's setup once and saves the result next to the snapshot.
import { readFileSync, writeFileSync } from 'node:fs';
import { readStore } from '../lib/ai.ts';

process.loadEnvFile('.env');
const name = process.argv[2] ?? 'pawprint';
const reading = await readStore(JSON.parse(readFileSync(`data/${name}.json`, 'utf8')));
writeFileSync(`data/${name}.reading.json`, JSON.stringify(reading, null, 1));
console.log(JSON.stringify(reading, null, 1));
