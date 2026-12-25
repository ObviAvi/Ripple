import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readStore, understand } from './ai.ts';
import { readCustomer } from './apply.ts';
import { makePlan } from './plan.ts';
import { readKlaviyo } from './snapshot.ts';
import type { Profile, Reading, Store, Understanding } from './types.ts';

export type StoreId = 'pawprint' | 'bikes';
const load = (f: string) => JSON.parse(readFileSync(join(process.cwd(), 'data', f), 'utf8'));

export const isLive = (id: StoreId) => id === 'pawprint' && Boolean(process.env.KLAVIYO_PRIVATE_KEY);

type Loaded = { store: Store; reading: Reading };
const cache = ((globalThis as any).rippleStores ??= new Map()) as Map<StoreId, Promise<Loaded>>;

async function loadStore(id: StoreId): Promise<Loaded> {
  const saved: Loaded = { store: load(`${id}.json`), reading: load(`${id}.reading.json`) };
  if (!isLive(id)) return saved;
  const store = await readKlaviyo(saved.store.today);
  // The AI reading is reused until the store's emails or lists change.
  const known = new Set([...saved.reading.messages.map((m) => m.message), ...saved.reading.lists.map((l) => l.list)]);
  const names = [...store.campaigns.map((c) => c.name), ...store.lists.map((l) => l.name), ...store.flows.flatMap((f) => f.definition.actions.filter((a) => a.type === 'send-email').map((a) => a.data.message.name))];
  return { store, reading: names.every((n) => known.has(n)) ? saved.reading : await readStore(store) };
}

export function getStore(id: StoreId) {
  if (!cache.has(id)) {
    const loading = loadStore(id);
    loading.catch(() => cache.delete(id));
    cache.set(id, loading);
  }
  return cache.get(id)!;
}

// The demo customer, read fresh so the plan always matches what Klaviyo holds right now.
export async function getCustomer(id: StoreId): Promise<Profile & { segments?: string[] }> {
  const { store } = await getStore(id);
  return isLive(id) ? readCustomer(store.profiles[0]) : store.profiles[0];
}

export async function readMessage(id: StoreId, message: string, p: Profile): Promise<Understanding | null> {
  const saved = load('demo-answers.json')[id]?.[message];
  if (!process.env.OPENAI_API_KEY) return saved ?? null;
  const { store, reading } = await getStore(id);
  return understand(message, p, reading, store.today);
}

export async function planFor(id: StoreId, p: Profile, goneSlots: string[]) {
  const { store, reading } = await getStore(id);
  if (!goneSlots.length || !goneSlots.every((s) => reading.slots.includes(s) && Object.keys(p.properties).some((k) => k.startsWith(s)))) return null;
  return makePlan(store, reading, p, goneSlots);
}
