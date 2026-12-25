import { undo } from '../../../lib/apply';
import { getCustomer, getStore, isLive, type StoreId } from '../../../lib/server';
import type { Plan } from '../../../lib/plan';

export async function POST(req: Request) {
  const { storeId, plan } = (await req.json()) as { storeId: StoreId; plan: Plan };
  if (!isLive(storeId)) return Response.json({ live: false });
  try {
    const { store } = await getStore(storeId);
    await undo(plan, store.profiles[0]);
    return Response.json({ live: true, customer: await getCustomer(storeId) });
  } catch (e) {
    return Response.json({ error: `Klaviyo did not accept the undo: ${(e as Error).message}` }, { status: 502 });
  }
}
