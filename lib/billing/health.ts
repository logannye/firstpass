export type BillingHealth = { healthy: boolean; reason: string | null };
const REASONS = new Set(['known_incident', 'worker_unhealthy', 'monitor_unhealthy', 'monitor_coverage']);

// Pure validation also keeps private database/provider fields out of responses.
export function parseBillingHealth(value: unknown): BillingHealth {
  const data = value as Partial<BillingHealth> | null;
  if (data?.healthy === true && data.reason === null) return { healthy: true, reason: null };
  if (data?.healthy === false && typeof data.reason === 'string' && REASONS.has(data.reason)) {
    return { healthy: false, reason: data.reason };
  }
  throw new Error('invalid billing health');
}

// Bound the full response, including a stalled body. The deadline race also
// bounds a nonconforming injected transport; abort closes actual fetch I/O.
export async function boundedJsonRequest(url: string, init: RequestInit, timeoutMs: number,
  network: typeof fetch = fetch): Promise<{ status: number; data: unknown }> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || timeoutMs > 10_000) throw new Error('invalid request budget');
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new DOMException('billing health request deadline', 'TimeoutError');
      controller.abort(error); reject(error);
    }, timeoutMs);
  });
  const request = (async () => {
    const response = await network(url, { ...init, redirect: 'error', signal: controller.signal });
    const reader = response.body?.getReader(), chunks: Uint8Array[] = [];
    let size = 0;
    if (reader) {
      try {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          size += chunk.value.byteLength;
          if (size > 8192) throw new Error('billing health response too large');
          chunks.push(chunk.value);
        }
      } finally { void reader.cancel().catch(() => {}); }
    }
    const bytes = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    let data: unknown = null;
    try { data = JSON.parse(new TextDecoder().decode(bytes)); } catch { /* caller classifies invalid/empty JSON */ }
    return { status: response.status, data };
  })();
  try { return await Promise.race([request, deadline]); }
  finally { clearTimeout(timer!); controller.abort(); }
}

export async function readBillingHealth(settings: { databaseUrl: string; serviceKey: string },
  dependencies: { fetch?: typeof fetch; timeoutMs?: number } = {}): Promise<BillingHealth> {
  const url = new URL(settings.databaseUrl);
  if (!settings.serviceKey || url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(url.hostname)))) {
    throw new Error('invalid billing health database');
  }
  const timeoutMs = dependencies.timeoutMs ?? 5000;
  if (timeoutMs > 5000) throw new Error('invalid health database budget');
  const result = await boundedJsonRequest(`${url.origin}/rest/v1/rpc/billing_purchase_health`, {
    method: 'POST', headers: { apikey: settings.serviceKey, authorization: `Bearer ${settings.serviceKey}`, 'content-type': 'application/json' },
    body: '{}', cache: 'no-store',
  }, timeoutMs, dependencies.fetch);
  if (result.status !== 200) throw new Error('billing health unavailable');
  return parseBillingHealth(result.data);
}
