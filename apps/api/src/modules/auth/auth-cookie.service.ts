import crypto from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Response } from 'express';
import type { ApiEnv } from '../../config/env.validation';
import { CSRF_COOKIE_NAME } from '../../common/guards/csrf.guard';
import { ACCESS_TOKEN_COOKIE_NAME } from '../../common/guards/jwt-auth.guard';

export const REFRESH_TOKEN_COOKIE_NAME = 'invoicelite_refresh_token';

@Injectable()
export class AuthCookieService {
  constructor(private readonly configService: ConfigService<ApiEnv, true>) {}

  private getBaseCookieOptions(): CookieOptions {
    const isProduction = this.configService.get('NODE_ENV', { infer: true }) === 'production';
    const sameSite = this.configService.get('COOKIE_SAME_SITE', { infer: true });
    const domain = this.configService.get('COOKIE_DOMAIN', { infer: true });

    return {
      secure: isProduction || sameSite === 'none',
      sameSite,
      ...(domain ? { domain } : {}),
    };
  }

  getAccessCookieOptions(): CookieOptions {
    const ttlSeconds = this.configService.get('JWT_ACCESS_TTL_SECONDS', { infer: true });
    return {
      ...this.getBaseCookieOptions(),
      httpOnly: true,
      path: '/api/v1',
      maxAge: ttlSeconds * 1000,
    };
  }

  getRefreshCookieOptions(): CookieOptions {
    const ttlDays = this.configService.get('JWT_REFRESH_TTL_DAYS', { infer: true });
    return {
      ...this.getBaseCookieOptions(),
      httpOnly: true,
      path: '/api/v1/auth',
      maxAge: ttlDays * 24 * 60 * 60 * 1000,
    };
  }

  getCsrfCookieOptions(): CookieOptions {
    return {
      ...this.getBaseCookieOptions(),
      httpOnly: false,
      path: '/',
      maxAge: 24 * 60 * 60 * 1000,
    };
  }

  setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
    res.cookie(ACCESS_TOKEN_COOKIE_NAME, accessToken, this.getAccessCookieOptions());
    res.cookie(REFRESH_TOKEN_COOKIE_NAME, refreshToken, this.getRefreshCookieOptions());
  }

  clearAuthCookies(res: Response): void {
    res.clearCookie(ACCESS_TOKEN_COOKIE_NAME, {
      ...this.getBaseCookieOptions(),
      httpOnly: true,
      path: '/api/v1',
    });
    res.clearCookie(REFRESH_TOKEN_COOKIE_NAME, {
      ...this.getBaseCookieOptions(),
      httpOnly: true,
      path: '/api/v1/auth',
    });
  }

  issueCsrfToken(res: Response): string {
    const token = crypto.randomBytes(32).toString('hex');
    res.cookie(CSRF_COOKIE_NAME, token, this.getCsrfCookieOptions());
    return token;
  }
}
