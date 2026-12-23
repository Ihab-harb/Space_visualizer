import { describe, expect, it } from 'vitest';
import { checkHead } from './verifySources';

const head = (status: number, length: number | null) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: (n: string) => (n.toLowerCase() === 'content-length' && length !== null ? String(length) : null) },
});

describe('checkHead', () => {
  const product = { approxBytes: 1000 };
  it('accepts a length within 25 %, 25 % included', () => {
    expect(checkHead(product, head(200, 1100)).ok).toBe(true);
    expect(checkHead(product, head(200, 1250)).ok).toBe(true);
  });
  it('rejects a length more than 25 % off', () => {
    expect(checkHead(product, head(200, 1300)).ok).toBe(false);
  });
  it('rejects a bad status', () => {
    expect(checkHead(product, head(404, 1000)).ok).toBe(false);
  });
  it('accepts an answer with no length', () => {
    expect(checkHead(product, head(200, null)).ok).toBe(true);
  });
});
