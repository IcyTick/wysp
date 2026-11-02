import { Controller, Get } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../prisma/prisma.service';
import { ApiException } from '../../common/api-exception';
import { CurrentUser } from '../auth/decorators';
import type { SessionUser } from '../auth/auth.types';
import { ApiUserDto } from '../auth/dto/auth.dto';

@ApiTags('users')
@ApiCookieAuth('session')
@Controller('users')
export class UsersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('me')
  @ApiOperation({ summary: 'The signed-in user (used by the web app to restore a session)' })
  async me(@CurrentUser() user: SessionUser): Promise<ApiUserDto> {
    const ws = await this.prisma.group.findUnique({
      where: { personalOwnerId: user.id },
      select: { id: true },
    });
    if (!ws) throw ApiException.notFound('Personal workspace missing.');
    return { id: user.id, email: user.email, name: user.name, personalWorkspaceId: ws.id };
  }
}
