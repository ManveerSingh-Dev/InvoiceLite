import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthUser } from '@invoicelite/shared';
import type { Request } from 'express';

export interface AuthenticatedRequest extends Request {
  user: AuthUser;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return request.user;
  },
);
