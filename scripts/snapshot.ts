// Saves what Ripple reads from Klaviyo to data/pawprint.json, which powers demo mode and the tests.
import { writeFileSync } from 'node:fs';
import { readKlaviyo } from '../lib/snapshot.ts';
import { STORE_TODAY } from '../data/customers.ts';

process.loadEnvFile('.env');
const store = await readKlaviyo(STORE_TODAY);
writeFileSync('data/pawprint.json', JSON.stringify(store, null, 1).replace(/"reply_to_email": "[^"]*"/g, '"reply_to_email": null'));
console.log(Object.entries(store).map(([k, v]) => `${k}: ${typeof v === 'string' ? v : Array.isArray(v) ? v.length : Object.keys(v).length}`).join(', '));
