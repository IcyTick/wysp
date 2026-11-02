import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { ENV, type Env } from '../config/env';

/** `?schema=` is a Prisma URL option, not a libpq one: split it out for the pg adapter. */
export function parseDatabaseUrl(url: string): { connectionString: string; schema?: string } {
  const u = new URL(url);
  const schema = u.searchParams.get('schema') ?? undefined;
  u.searchParams.delete('schema');
  return { connectionString: u.toString(), schema };
}

/**
 * Prisma Client over the `pg` driver adapter (Rust-free engine): no native query-engine binary.
 * One instance per process; the pool is closed on shutdown (app.enableShutdownHooks()).
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(@Inject(ENV) env: Env) {
    const { connectionString, schema } = parseDatabaseUrl(env.DATABASE_URL);
    super({
      adapter: new PrismaPg({ connectionString }, schema ? { schema } : undefined),
      log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
  }

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Database connection established');
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
