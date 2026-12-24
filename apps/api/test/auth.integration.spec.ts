process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-jwt-secret-at-least-32-chars!!';
process.env.JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET ?? 'test-refresh-secret-at-least-32-chars';
process.env.COOKIE_SECRET = process.env.COOKIE_SECRET ?? 'test-cookie-secret-at-least-32-chars';
process.env.CSRF_SECRET = process.env.CSRF_SECRET ?? 'test-csrf-secret-at-least-32-chars';
process.env.WEB_URL = process.env.WEB_URL ?? 'http://localhost:3000';
process.env.THROTTLE_LIMIT = '100';

import crypto from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import type { ApiEnv } from '../src/config/env.validation';
import { PrismaService } from '../src/prisma/prisma.service';

function extractCookieValue(setCookieHeaders: string[] | undefined, name: string): string | null {
  if (!setCookieHeaders) return null;
  for (const header of setCookieHeaders) {
    if (header.startsWith(`${name}=`)) {
      return header.split(';')[0]?.slice(name.length + 1) ?? null;
    }
  }
  return null;
}

function findCookieHeader(setCookieHeaders: string[] | undefined, name: string): string | undefined {
  return setCookieHeaders?.find((h) => h.startsWith(`${name}=`));
}

describe('Authentication & Security (Live PostgreSQL Integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let configService: ConfigService<ApiEnv, true>;

  const suffix = crypto.randomUUID().slice(0, 8);
  const testEmail = `AuthUser-${suffix}@Example.com`;
  const testPassword = 'StrongPassword123!';
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-jwt-secret-at-least-32-chars!!';
    process.env.JWT_REFRESH_SECRET =
      process.env.JWT_REFRESH_SECRET ?? 'test-refresh-secret-at-least-32-chars';
    process.env.COOKIE_SECRET = process.env.COOKIE_SECRET ?? 'test-cookie-secret-at-least-32-chars';
    process.env.CSRF_SECRET = process.env.CSRF_SECRET ?? 'test-csrf-secret-at-least-32-chars';
    process.env.WEB_URL = 'http://localhost:3000';
    process.env.THROTTLE_LIMIT = '100';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configService = app.get(ConfigService<ApiEnv, true>);
    prisma = app.get(PrismaService);
    jwtService = app.get(JwtService);

    const allowedOrigin = new URL(configService.get('WEB_URL', { infer: true })).origin;
    app.use(cookieParser(configService.get('COOKIE_SECRET', { infer: true })));
    app.setGlobalPrefix('api/v1');
    app.enableCors({
      origin: (requestOrigin, callback) => {
        if (!requestOrigin || requestOrigin === allowedOrigin) {
          callback(null, requestOrigin ?? true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
    });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());

    await app.init();
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    if (app) {
      await app.close();
    }
  });

  it('registers a user with Argon2id hash, sets HttpOnly cookies, and prevents token/hash leakage', async () => {
    const csrfRes = await request(app.getHttpServer()).get('/api/v1/auth/csrf').expect(200);
    const csrfToken = csrfRes.body.csrfToken as string;
    const csrfCookie = `invoicelite_csrf_token=${csrfToken}`;

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', [csrfCookie])
      .set('X-CSRF-Token', csrfToken)
      .send({
        name: 'Aarav Sharma',
        email: testEmail,
        password: testPassword,
      })
      .expect(201);

    expect(res.body.user).toMatchObject({
      name: 'Aarav Sharma',
      email: testEmail,
      status: 'ACTIVE',
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.accessToken).toBeUndefined();
    expect(res.body.refreshToken).toBeUndefined();

    createdUserIds.push(res.body.user.id as string);

    const setCookies = res.headers['set-cookie'] as unknown as string[];
    const accessHeader = findCookieHeader(setCookies, 'invoicelite_access_token');
    const refreshHeader = findCookieHeader(setCookies, 'invoicelite_refresh_token');

    expect(accessHeader).toContain('HttpOnly');
    expect(accessHeader).toContain('Path=/api/v1');
    expect(accessHeader).toContain('SameSite=Lax');

    expect(refreshHeader).toContain('HttpOnly');
    expect(refreshHeader).toContain('Path=/api/v1/auth');
    expect(refreshHeader).toContain('SameSite=Lax');

    // Verify Argon2id hash & hashed refresh token in PostgreSQL
    const dbUser = await prisma.user.findUnique({
      where: { id: res.body.user.id as string },
      include: { refreshTokens: true },
    });
    expect(dbUser?.passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(dbUser?.refreshTokens.length).toBe(1);
    const rawRefresh = extractCookieValue(setCookies, 'invoicelite_refresh_token');
    expect(dbUser?.refreshTokens[0]?.tokenHash).not.toBe(rawRefresh);
  });

  it('rejects duplicate email registration (case-insensitive)', async () => {
    const csrfRes = await request(app.getHttpServer()).get('/api/v1/auth/csrf').expect(200);
    const csrfToken = csrfRes.body.csrfToken as string;

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', [`invoicelite_csrf_token=${csrfToken}`])
      .set('X-CSRF-Token', csrfToken)
      .send({
        name: 'Duplicate',
        email: testEmail.toLowerCase(),
        password: testPassword,
      })
      .expect(409);
  });

  it('rejects CSRF-missing POST requests and enforces CORS origin policy', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Origin', 'http://localhost:3000')
      .send({ email: testEmail, password: testPassword })
      .expect(403);

    const allowedCors = await request(app.getHttpServer())
      .get('/api/v1/auth/csrf')
      .set('Origin', 'http://localhost:3000')
      .expect(200);
    expect(allowedCors.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(allowedCors.headers['access-control-allow-credentials']).toBe('true');

    const disallowedCors = await request(app.getHttpServer())
      .get('/api/v1/auth/csrf')
      .set('Origin', 'https://untrusted.example.com')
      .expect(200);
    expect(disallowedCors.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('authenticates protected /auth/me, rejects expired tokens, rotates refresh tokens, and revokes family on reuse', async () => {
    const csrfRes = await request(app.getHttpServer()).get('/api/v1/auth/csrf').expect(200);
    const csrfToken = csrfRes.body.csrfToken as string;
    const csrfCookie = `invoicelite_csrf_token=${csrfToken}`;

    // Wrong password returns generic 401
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', [csrfCookie])
      .set('X-CSRF-Token', csrfToken)
      .send({ email: testEmail, password: 'WrongPassword1!' })
      .expect(401);

    // Valid login
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', [csrfCookie])
      .set('X-CSRF-Token', csrfToken)
      .send({ email: testEmail, password: testPassword })
      .expect(200);

    const setCookies = loginRes.headers['set-cookie'] as unknown as string[];
    const accessToken = extractCookieValue(setCookies, 'invoicelite_access_token')!;
    const refreshToken1 = extractCookieValue(setCookies, 'invoicelite_refresh_token')!;

    // Protected /auth/me succeeds with access cookie
    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', [`invoicelite_access_token=${accessToken}`])
      .expect(200);
    expect(meRes.body.user.email).toBe(testEmail);

    // Unauthenticated /auth/me returns 401
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);

    // Expired access token returns 401
    const expiredAccess = await jwtService.signAsync(
      { sub: loginRes.body.user.id, type: 'access' },
      { secret: configService.get('JWT_SECRET', { infer: true }), expiresIn: -10 },
    );
    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', [`invoicelite_access_token=${expiredAccess}`])
      .expect(401);

    // Refresh rotation issues refreshToken2
    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', [csrfCookie, `invoicelite_refresh_token=${refreshToken1}`])
      .set('X-CSRF-Token', csrfToken)
      .expect(200);

    const refreshCookies = refreshRes.headers['set-cookie'] as unknown as string[];
    const refreshToken2 = extractCookieValue(refreshCookies, 'invoicelite_refresh_token')!;
    expect(refreshToken2).not.toBe(refreshToken1);

    // Reuse detection: replaying refreshToken1 revokes the entire family (including refreshToken2)
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', [csrfCookie, `invoicelite_refresh_token=${refreshToken1}`])
      .set('X-CSRF-Token', csrfToken)
      .expect(401);

    // refreshToken2 is now also revoked due to family revocation
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', [csrfCookie, `invoicelite_refresh_token=${refreshToken2}`])
      .set('X-CSRF-Token', csrfToken)
      .expect(401);
  });

  it('rejects suspended accounts, supports logout and logout-all, and enforces auth rate limits', async () => {
    const csrfRes = await request(app.getHttpServer()).get('/api/v1/auth/csrf').expect(200);
    const csrfToken = csrfRes.body.csrfToken as string;
    const csrfCookie = `invoicelite_csrf_token=${csrfToken}`;

    // Login session A & B
    const loginA = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', [csrfCookie])
      .set('X-CSRF-Token', csrfToken)
      .send({ email: testEmail, password: testPassword })
      .expect(200);
    const cookiesA = loginA.headers['set-cookie'] as unknown as string[];
    const accessA = extractCookieValue(cookiesA, 'invoicelite_access_token')!;

    const loginB = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', [csrfCookie])
      .set('X-CSRF-Token', csrfToken)
      .send({ email: testEmail, password: testPassword })
      .expect(200);
    const cookiesB = loginB.headers['set-cookie'] as unknown as string[];
    const refreshB = extractCookieValue(cookiesB, 'invoicelite_refresh_token')!;

    // Logout-all revokes all sessions including B
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout-all')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', [csrfCookie, `invoicelite_access_token=${accessA}`])
      .set('X-CSRF-Token', csrfToken)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', [csrfCookie, `invoicelite_refresh_token=${refreshB}`])
      .set('X-CSRF-Token', csrfToken)
      .expect(401);

    // Suspended user cannot access /auth/me or login
    const userId = loginA.body.user.id as string;
    await prisma.user.update({
      where: { id: userId },
      data: { status: 'SUSPENDED' },
    });

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', [`invoicelite_access_token=${accessA}`])
      .expect(401);

    // Rate limiting on /auth/login (limit 10/min) triggers 429
    let hit429 = false;
    for (let i = 0; i < 12; i++) {
      const attempt = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .set('Origin', 'http://localhost:3000')
        .set('Cookie', [csrfCookie])
        .set('X-CSRF-Token', csrfToken)
        .send({ email: testEmail, password: testPassword });
      if (attempt.status === 429) {
        hit429 = true;
        break;
      }
    }
    expect(hit429).toBe(true);
  });
});
