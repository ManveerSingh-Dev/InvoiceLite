import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  apiRequest,
  resetApiClientStateForTests,
  setSessionExpiredHandler,
} from '../api-client';

describe('apiRequest', () => {
  beforeEach(() => {
    resetApiClientStateForTests();
    setSessionExpiredHandler(null);
    vi.restoreAllMocks();
  });

  it('fetches CSRF token, attaches X-CSRF-Token, and sends credentials: include', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ csrfToken: 'csrf-123' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    vi.stubGlobal('fetch', fetchMock);

    const result = await apiRequest<{ success: true }>('/auth/logout', {
      method: 'POST',
      skipAuthRefresh: true,
    });

    expect(result.success).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondCallInit = fetchMock.mock.calls[1]?.[1] as RequestInit;
    expect(secondCallInit.credentials).toBe('include');
    const headers = secondCallInit.headers as Headers;
    expect(headers.get('X-CSRF-Token')).toBe('csrf-123');
  });

  it('attempts silent refresh on 401 and retries original request', async () => {
    const fetchMock = vi
      .fn()
      // 1. Original /auth/me -> 401
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 }))
      // 2. CSRF fetch for refresh
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ csrfToken: 'csrf-abc' }), { status: 200 }),
      )
      // 3. /auth/refresh -> 200
      .mockResolvedValueOnce(new Response(JSON.stringify({ user: { id: 'u1' } }), { status: 200 }))
      // 4. Retry /auth/me -> 200
      .mockResolvedValueOnce(new Response(JSON.stringify({ user: { id: 'u1' } }), { status: 200 }));

    vi.stubGlobal('fetch', fetchMock);

    const res = await apiRequest<{ user: { id: string } }>('/auth/me');
    expect(res.user.id).toBe('u1');
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('invokes sessionExpiredHandler when refresh fails after 401', async () => {
    const onExpired = vi.fn();
    setSessionExpiredHandler(onExpired);

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ csrfToken: 'csrf-abc' }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Expired' }), { status: 401 }));

    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/auth/me')).rejects.toThrow();
    expect(onExpired).toHaveBeenCalledTimes(1);
  });
});
