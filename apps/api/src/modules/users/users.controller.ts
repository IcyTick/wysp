import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { UserSettingsDto } from '@wysp/shared';
import { CurrentUser } from '../auth/decorators';
import type { SessionUser } from '../auth/auth.types';
import { ApiUserDto } from '../auth/dto/auth.dto';
import { UpdateProfileDto, UpdateSettingsDto } from './dto/user.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiCookieAuth('session')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'The signed-in user (used by the web app to restore a session)' })
  me(@CurrentUser() user: SessionUser): Promise<ApiUserDto> {
    return this.users.me(user);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update profile (name, email)' })
  updateProfile(
    @CurrentUser() user: SessionUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<ApiUserDto> {
    return this.users.updateProfile(user, dto);
  }

  @Get('me/settings')
  @ApiOperation({ summary: 'Get user preferences (theme, notifications, accessibility)' })
  getSettings(@CurrentUser() user: SessionUser): Promise<UserSettingsDto> {
    return this.users.getSettings(user.id);
  }

  @Patch('me/settings')
  @ApiOperation({ summary: 'Update user preferences' })
  updateSettings(
    @CurrentUser() user: SessionUser,
    @Body() dto: UpdateSettingsDto,
  ): Promise<UserSettingsDto> {
    return this.users.updateSettings(user.id, dto);
  }
}
