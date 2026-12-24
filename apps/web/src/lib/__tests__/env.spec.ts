import { describe, expect, it } from 'vitest';
import { parsePublicEnv } from '../env';

describe('parsePublicEnv', () => {
  it('applies safe defaults when optional public env vars are omitted', () => {
    const parsed = parsePublicEnv({});
    expect(parsed.NEXT_PUBLIC_API_URL).toBe('http://localhost:4000');
    expect(parsed.NEXT_PUBLIC_APP_NAME).toBe('InvoiceLite');
  });

  it('rejects an invalid API URL', () => {
    expect(() =>
      parsePublicEnv({
        NEXT_PUBLIC_API_URL: 'not-a-valid-url',
      }),
    ).toThrow();
  });
});
