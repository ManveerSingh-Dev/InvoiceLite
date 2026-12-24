import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';

function createContext(organizationContext?: { permissions: Set<string> }): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ organizationContext }),
    }),
  } as unknown as ExecutionContext;
}

describe('PermissionsGuard', () => {
  it('allows access when no permissions are required', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);

    expect(guard.canActivate(createContext())).toBe(true);
  });

  it('fails closed when organizationContext is missing', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['organization.read']),
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);

    expect(() => guard.canActivate(createContext(undefined))).toThrow(ForbiddenException);
  });

  it('allows access when all required permissions are held', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['organization.read', 'organization.update']),
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);

    const ctx = createContext({
      permissions: new Set(['organization.read', 'organization.update']),
    });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('rejects access when any required permission is missing', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['organization.roles.manage']),
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);

    const ctx = createContext({
      permissions: new Set(['organization.read', 'organization.update']),
    });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });
});
