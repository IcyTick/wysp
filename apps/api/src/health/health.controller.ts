import { Controller, Get, ServiceUnavailableException, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ApiHealth } from '@wysp/shared';
import { PrismaService } from '../prisma/prisma.service';
import { Public } from '../modules/auth/decorators';

@ApiTags('health')
@Public()
@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Liveness: the process is up' })
  live(): ApiHealth {
    return { status: 'ok', service: 'wysp-api', time: new Date().toISOString() };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness: the database answers' })
  async ready(): Promise<ApiHealth & { database: 'up' }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException('Database unavailable');
    }
    return { status: 'ok', service: 'wysp-api', time: new Date().toISOString(), database: 'up' };
  }
}
