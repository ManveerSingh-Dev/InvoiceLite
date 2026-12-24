import crypto from 'node:crypto';
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { AuthUser } from '@invoicelite/shared';
import * as argon2 from 'argon2';
import type { ApiEnv } from '../../config/env.validation';
import { PrismaService } from '../../prisma/prisma.service';
import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';

export interface SessionMetadata {
  userAgent?: string;
  ipAddress?: string;
}

export interface AuthSessionResult {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

interface RefreshTokenPayload {
  sub: string;
  jti: string;
  familyId: string;
  type: 'refresh';
}

// Precomputed dummy Argon2id hash to equalize login timing when email does not exist
const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHR2YWx1ZTEyMw$4d6yN6g5lL1yY3x0vR7M9pN8qW2zA4bC6dE8fG0hI2j';

@Injectable()
export class AuthService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService<ApiEnv, true>,
  ) {}

  private getAccessSecret(): string {
    return this.configService.get('JWT_SECRET', { infer: true });
  }

  private getRefreshSecret(): string {
    return (
      this.configService.get('JWT_REFRESH_SECRET', { infer: true }) ??
      this.configService.get('JWT_SECRET', { infer: true })
    );
  }

  private hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  private toAuthUser(user: {
    id: string;
    name: string;
    email: string;
    status: AuthUser['status'];
    emailVerifiedAt: Date | null;
    createdAt: Date;
  }): AuthUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      status: user.status,
      emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
      createdAt: user.createdAt.toISOString(),
    };
  }

  private async signAccessToken(userId: string): Promise<string> {
    const ttlSeconds = this.configService.get('JWT_ACCESS_TTL_SECONDS', { infer: true });
    return this.jwtService.signAsync(
      { sub: userId, type: 'access' },
      { secret: this.getAccessSecret(), expiresIn: ttlSeconds },
    );
  }

  private async signRefreshToken(
    userId: string,
    familyId: string,
    jti: string,
  ): Promise<{ rawToken: string; tokenHash: string; expiresAt: Date }> {
    const ttlDays = this.configService.get('JWT_REFRESH_TTL_DAYS', { infer: true });
    const expiresInSeconds = ttlDays * 24 * 60 * 60;
    const rawToken = await this.jwtService.signAsync(
      { sub: userId, jti, familyId, type: 'refresh' },
      { secret: this.getRefreshSecret(), expiresIn: expiresInSeconds },
    );
    return {
      rawToken,
      tokenHash: this.hashToken(rawToken),
      expiresAt: new Date(Date.now() + expiresInSeconds * 1000),
    };
  }

  async register(dto: RegisterDto, metadata: SessionMetadata): Promise<AuthSessionResult> {
    const email = dto.email.trim();
    const normalizedEmail = email.toLowerCase();

    const existing = await this.prismaService.user.findUnique({
      where: { normalizedEmail },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('Unable to complete registration with the provided email');
    }

    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const familyId = crypto.randomUUID();
    const jti = crypto.randomUUID();

    const user = await this.prismaService.user.create({
      data: {
        name: dto.name.trim(),
        email,
        normalizedEmail,
        passwordHash,
        status: 'ACTIVE',
      },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        emailVerifiedAt: true,
        createdAt: true,
      },
    });

    const [accessToken, refresh] = await Promise.all([
      this.signAccessToken(user.id),
      this.signRefreshToken(user.id, familyId, jti),
    ]);

    await this.prismaService.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: refresh.tokenHash,
        familyId,
        expiresAt: refresh.expiresAt,
        userAgent: metadata.userAgent?.slice(0, 512),
        ipAddress: metadata.ipAddress?.slice(0, 64),
      },
    });

    return {
      user: this.toAuthUser(user),
      accessToken,
      refreshToken: refresh.rawToken,
    };
  }

  async login(dto: LoginDto, metadata: SessionMetadata): Promise<AuthSessionResult> {
    const normalizedEmail = dto.email.trim().toLowerCase();

    const user = await this.prismaService.user.findUnique({
      where: { normalizedEmail },
      select: {
        id: true,
        name: true,
        email: true,
        passwordHash: true,
        status: true,
        emailVerifiedAt: true,
        createdAt: true,
      },
    });

    if (!user) {
      await argon2.verify(DUMMY_PASSWORD_HASH, dto.password).catch(() => false);
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordValid = await argon2.verify(user.passwordHash, dto.password);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is inactive or suspended');
    }

    const familyId = crypto.randomUUID();
    const jti = crypto.randomUUID();
    const [accessToken, refresh] = await Promise.all([
      this.signAccessToken(user.id),
      this.signRefreshToken(user.id, familyId, jti),
    ]);

    await this.prismaService.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: refresh.tokenHash,
        familyId,
        expiresAt: refresh.expiresAt,
        userAgent: metadata.userAgent?.slice(0, 512),
        ipAddress: metadata.ipAddress?.slice(0, 64),
      },
    });

    return {
      user: this.toAuthUser(user),
      accessToken,
      refreshToken: refresh.rawToken,
    };
  }

  async refresh(rawRefreshToken: string, metadata: SessionMetadata): Promise<AuthSessionResult> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token missing');
    }

    let payload: RefreshTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(rawRefreshToken, {
        secret: this.getRefreshSecret(),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired session');
    }

    if (payload.type !== 'refresh' || !payload.sub || !payload.familyId) {
      throw new UnauthorizedException('Invalid or expired session');
    }

    const tokenHash = this.hashToken(rawRefreshToken);
    const now = new Date();
    const nextJti = crypto.randomUUID();
    const nextRefresh = await this.signRefreshToken(payload.sub, payload.familyId, nextJti);

    const txResult = await this.prismaService.$transaction(async (tx) => {
      const existing = await tx.refreshToken.findUnique({
        where: { tokenHash },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              status: true,
              emailVerifiedAt: true,
              createdAt: true,
            },
          },
        },
      });

      if (!existing) {
        return { ok: false as const, reason: 'NOT_FOUND' as const };
      }

      if (existing.revokedAt !== null || existing.replacedByTokenId !== null) {
        await tx.refreshToken.updateMany({
          where: { familyId: existing.familyId, revokedAt: null },
          data: { revokedAt: now, revokedReason: 'REUSE_DETECTED' },
        });
        return { ok: false as const, reason: 'REUSE_DETECTED' as const };
      }

      if (existing.expiresAt <= now || existing.user.status !== 'ACTIVE') {
        await tx.refreshToken.update({
          where: { id: existing.id },
          data: {
            revokedAt: now,
            revokedReason: existing.expiresAt <= now ? 'EXPIRED' : 'ACCOUNT_INACTIVE',
          },
        });
        return { ok: false as const, reason: 'EXPIRED_OR_INACTIVE' as const };
      }

      const claimed = await tx.refreshToken.updateMany({
        where: {
          id: existing.id,
          revokedAt: null,
          replacedByTokenId: null,
        },
        data: {
          revokedAt: now,
          revokedReason: 'ROTATED',
        },
      });

      if (claimed.count !== 1) {
        await tx.refreshToken.updateMany({
          where: { familyId: existing.familyId, revokedAt: null },
          data: { revokedAt: now, revokedReason: 'CONCURRENT_REUSE_DETECTED' },
        });
        return { ok: false as const, reason: 'CONCURRENT_REUSE' as const };
      }

      const replacement = await tx.refreshToken.create({
        data: {
          userId: existing.user.id,
          tokenHash: nextRefresh.tokenHash,
          familyId: existing.familyId,
          expiresAt: nextRefresh.expiresAt,
          userAgent: metadata.userAgent?.slice(0, 512),
          ipAddress: metadata.ipAddress?.slice(0, 64),
        },
      });

      await tx.refreshToken.update({
        where: { id: existing.id },
        data: { replacedByTokenId: replacement.id },
      });

      return { ok: true as const, user: existing.user };
    });

    if (!txResult.ok) {
      throw new UnauthorizedException('Invalid or expired session');
    }

    const accessToken = await this.signAccessToken(txResult.user.id);

    return {
      user: this.toAuthUser(txResult.user),
      accessToken,
      refreshToken: nextRefresh.rawToken,
    };
  }

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) {
      return;
    }
    const tokenHash = this.hashToken(rawRefreshToken);
    await this.prismaService.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: 'LOGOUT' },
    });
  }

  async logoutAll(userId: string): Promise<void> {
    await this.prismaService.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: 'LOGOUT_ALL' },
    });
  }
}
