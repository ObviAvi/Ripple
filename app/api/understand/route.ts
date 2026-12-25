import { inAudience } from '../../../lib/conditions';
import { getCustomer, getStore, isLive, planFor, readMessage, type StoreId } from '../../../lib/server';

export async function POST(req: Request) {
  const { storeId, message } = (await req.json()) as { storeId: StoreId; message: string };
  try {
    const [{ store }, customer] = await Promise.all([getStore(storeId), getCustomer(storeId)]);
    const understanding = await readMessage(storeId, message.trim().slice(0, 1000), customer);
    if (!understanding) return Response.json({ error: 'This demo has no AI key, so it only knows the example messages. Pick one of those, or run Ripple with your own key to try any message.' }, { status: 422 });
    const plan = understanding.status === 'clear' ? await planFor(storeId, customer, understanding.goneSlots) : null;
    const reaches = new Set(plan?.before.map((s) => s.from.id));
    const untouched = plan ? [
      ...store.segments.filter((s) => inAudience(s.id, store, customer)).map((s) => ({ id: s.id, kind: 'segment', name: s.name })),
      ...store.lists.filter((l) => customer.lists.includes(l.id)).map((l) => ({ id: l.id, kind: 'list', name: l.name })),
      ...[...store.flows, ...store.campaigns].filter((x) => reaches.has(x.id)).map((x) => ({ id: x.id, kind: 'definition' in x ? 'flow' : 'campaign', name: x.name })),
    ].filter((x) => !plan.items.some((i) => i.id === x.id)) : [];
    return Response.json({ understanding, plan, untouched, live: isLive(storeId), today: store.today, profileId: customer.id });
  } catch (e) {
    return Response.json({ error: `Could not read the store: ${(e as Error).message}` }, { status: 502 });
  }
}
