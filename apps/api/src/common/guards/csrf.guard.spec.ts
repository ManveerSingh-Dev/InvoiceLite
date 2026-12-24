import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ApiEnv } from '../../config/env.validation';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME, CsrfGuard } from './csrf.guard';

function createMockContext(req: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
}

describe('CsrfGuard', () => {
  let guard: CsrfGuard;

  beforeEach(() => {
    const configService = {
      get: () => 'http://localhost:3000',
    } as unknown as ConfigService<ApiEnv, true>;
    guard = new CsrfGuard(configService);
  });

  it('allows safe GET requests without CSRF header', () => {
    const ctx = createMockContext({ method: 'GET', headers: {}, cookies: {} });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('allows POST when Origin, CSRF cookie, and CSRF header match', () => {
    const ctx = createMockContext({
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        [CSRF_HEADER_NAME]: 'abc123',
      },
      cookies: {
        [CSRF_COOKIE_NAME]: 'abc123',
      },
    });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('rejects POST with mismatched CSRF token', () => {
    const ctx = createMockContext({
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        [CSRF_HEADER_NAME]: 'wrong-token',
      },
      cookies: {
        [CSRF_COOKIE_NAME]: 'abc123',
      },
    });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('rejects POST from untrusted Origin', () => {
    const ctx = createMockContext({
      method: 'POST',
      headers: {
        origin: 'https://evil.example.com',
        [CSRF_HEADER_NAME]: 'abc123',
      },
      cookies: {
        [CSRF_COOKIE_NAME]: 'abc123',
      },
    });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });
});
