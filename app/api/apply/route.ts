import { apply } from '../../../lib/apply';
import { getCustomer, getStore, isLive, planFor, type StoreId } from '../../../lib/server';

export async function POST(req: Request) {
  const { storeId, goneSlots, summary } = (await req.json()) as { storeId: StoreId; goneSlots: string[]; summary: string };
  if (!isLive(storeId)) return Response.json({ live: false });
  try {
    const [{ store }, customer] = await Promise.all([getStore(storeId), getCustomer(storeId)]);
    const plan = await planFor(storeId, customer, goneSlots);
    if (!plan) return Response.json({ error: 'This was already updated.' }, { status: 409 });
    return Response.json({ live: true, ...(await apply(plan, store, customer, summary)) });
  } catch (e) {
    return Response.json({ error: `Klaviyo did not accept the update: ${(e as Error).message}` }, { status: 502 });
  }
}
