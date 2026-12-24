import crypto from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { ApiEnv } from '../../config/env.validation';

export const CSRF_COOKIE_NAME = 'invoicelite_csrf_token';
export const CSRF_HEADER_NAME = 'x-csrf-token';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class CsrfGuard implements CanActivate {
  private readonly allowedOrigin: string;

  constructor(configService: ConfigService<ApiEnv, true>) {
    this.allowedOrigin = new URL(configService.get('WEB_URL', { infer: true })).origin;
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    if (SAFE_METHODS.has(request.method.toUpperCase())) {
      return true;
    }

    // Defense in depth: validate Origin or Referer when present
    const originHeader = request.headers.origin;
    const refererHeader = request.headers.referer;
    if (originHeader) {
      if (originHeader !== this.allowedOrigin) {
        throw new ForbiddenException('Invalid request origin');
      }
    } else if (refererHeader) {
      let refererOrigin: string;
      try {
        refererOrigin = new URL(refererHeader).origin;
      } catch {
        throw new ForbiddenException('Invalid request referer');
      }
      if (refererOrigin !== this.allowedOrigin) {
        throw new ForbiddenException('Invalid request referer');
      }
    }

    const cookieToken = request.cookies?.[CSRF_COOKIE_NAME];
    const headerToken = request.headers[CSRF_HEADER_NAME];

    if (
      typeof cookieToken !== 'string' ||
      typeof headerToken !== 'string' ||
      cookieToken.length === 0 ||
      headerToken.length === 0
    ) {
      throw new ForbiddenException('Missing CSRF token');
    }

    const cookieBuf = Buffer.from(cookieToken);
    const headerBuf = Buffer.from(headerToken);

    if (cookieBuf.length !== headerBuf.length || !crypto.timingSafeEqual(cookieBuf, headerBuf)) {
      throw new ForbiddenException('Invalid CSRF token');
    }

    return true;
  }
}
