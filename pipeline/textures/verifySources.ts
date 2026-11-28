import { pathToFileURL } from 'node:url';
import { PRODUCTS } from './manifest';

/** A HEAD answer is good when it is OK and any stated length is within 25 % of the manifest's approximate size. */
export function checkHead(
  product: { approxBytes: number },
  res: { ok: boolean; status: number; headers: { get(n: string): string | null } },
): { ok: boolean; note: string } {
  if (!res.ok) return { ok: false, note: `HTTP ${res.status}` };
  const length = res.headers.get('content-length');
  if (length === null) return { ok: true, note: 'no length given' };
  const bytes = Number(length);
  if (Math.abs(bytes - product.approxBytes) > product.approxBytes * 0.25) {
    return { ok: false, note: `length ${bytes} differs from ${product.approxBytes} by more than 25 %` };
  }
  return { ok: true, note: '' };
}

if (import.meta.url === pathToFileURL(process.argv[1]!).href) {
  let failures = 0;
  for (const [id, product] of Object.entries(PRODUCTS)) {
    try {
      const res = await fetch(product.url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(30_000) });
      const bytes = Number(res.headers.get('content-length') ?? 0);
      const check = checkHead(product, res);
      if (!check.ok) failures += 1;
      console.log(`${check.ok ? 'OK  ' : 'FAIL'} ${res.status} ${(bytes / 1e6).toFixed(1).padStart(8)} MB  ${id}${check.note ? `  ${check.note}` : ''}`);
    } catch (error) {
      failures += 1;
      console.log(`FAIL ---         -   ${id}: ${String(error)}`);
    }
  }
  if (failures > 0) {
    console.error(`${failures} product(s) unavailable`);
    process.exit(1);
  }
}
