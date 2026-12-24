import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import type { ApiEnv } from '../config/env.validation';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly pool: Pool;

  constructor(configService: ConfigService<ApiEnv, true>) {
    const connectionString = configService.get('DATABASE_URL', { infer: true });
    const pool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
    const adapter = new PrismaPg(pool);
    super({ adapter });
    this.pool = pool;
  }

  async checkConnection(): Promise<'connected' | 'disconnected'> {
    try {
      await this.$queryRaw`SELECT 1`;
      return 'connected';
    } catch (error) {
      this.logger.warn(
        `Database health check failed: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      return 'disconnected';
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    await this.pool.end();
  }
}
