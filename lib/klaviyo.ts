const BASE = 'https://a.klaviyo.com';
const REVISION = '2026-10-15';

export class KlaviyoError extends Error {}

export async function klaviyo(path: string, method = 'GET', body?: unknown): Promise<any> {
  const key = process.env.KLAVIYO_PRIVATE_KEY;
  if (!key) throw new KlaviyoError('KLAVIYO_PRIVATE_KEY is not set');
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(path.startsWith('http') ? path : BASE + path, {
      method,
      headers: {
        Authorization: `Klaviyo-API-Key ${key}`,
        revision: REVISION,
        accept: 'application/vnd.api+json',
        ...(body ? { 'content-type': 'application/vnd.api+json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 429 && attempt < 6) {
      await new Promise((r) => setTimeout(r, (Number(res.headers.get('retry-after')) || 2) * 1000 + 250));
      continue;
    }
    const text = await res.text();
    if (!res.ok) throw new KlaviyoError(`${method} ${path} -> ${res.status} ${text.slice(0, 600)}`);
    return text ? JSON.parse(text) : null;
  }
}

export async function klaviyoAll(path: string): Promise<any[]> {
  const out: any[] = [];
  let next: string | null = path;
  while (next) {
    const page = await klaviyo(next);
    out.push(...page.data);
    next = page.links?.next ?? null;
  }
  return out;
}
