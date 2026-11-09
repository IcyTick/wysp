import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { GroupDetailDto, GroupSummaryDto, InvitationDto } from '@wysp/shared';
import { ApiException } from '../../common/api-exception';
import { CurrentUser } from '../auth/decorators';
import type { AuthenticatedRequest, GroupMembership, SessionUser } from '../auth/auth.types';
import { GroupAccess } from '../authorization/group-access.guard';
import {
  AcceptByTokenDto,
  ChangeRoleDto,
  CreateGroupDto,
  InviteMemberDto,
  UpdateGroupDto,
} from './dto/group.dto';
import { GroupsService } from './groups.service';
import { InvitationsService } from './invitations.service';

const Id = () => new ParseUUIDPipe({ exceptionFactory: () => ApiException.notFound() });
const membership = (req: AuthenticatedRequest): GroupMembership => req.membership!;

/**
 * Route-level tenancy comes from @GroupAccess (404 for non-members); role rules live in the services via
 * policies.ts so they are identical wherever they are used.
 */
@ApiTags('groups')
@ApiCookieAuth('session')
@Controller('groups')
export class GroupsController {
  constructor(
    private readonly groups: GroupsService,
    private readonly invitations: InvitationsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Workspaces I belong to (personal first) with my role and counts' })
  list(@CurrentUser() user: SessionUser): Promise<GroupSummaryDto[]> {
    return this.groups.list(user);
  }

  @Post()
  @ApiOperation({ summary: 'Create a group; the creator becomes its Admin' })
  create(@CurrentUser() user: SessionUser, @Body() dto: CreateGroupDto): Promise<GroupSummaryDto> {
    return this.groups.create(user, dto);
  }

  @Get(':groupId')
  @GroupAccess()
  @ApiOperation({
    summary: 'Group details: members (emails for admins), pending invitations (admins), counts',
  })
  get(@CurrentUser() user: SessionUser, @Req() req: AuthenticatedRequest): Promise<GroupDetailDto> {
    return this.groups.get(user, membership(req));
  }

  @Patch(':groupId')
  @GroupAccess()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Rename / describe a group (admins)' })
  update(@Req() req: AuthenticatedRequest, @Body() dto: UpdateGroupDto): Promise<void> {
    return this.groups.update(membership(req), dto);
  }

  @Delete(':groupId')
  @GroupAccess()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete a group and everything in it (admins; never a personal workspace)',
  })
  remove(@Req() req: AuthenticatedRequest): Promise<void> {
    return this.groups.remove(membership(req));
  }

  @Patch(':groupId/members/:userId')
  @GroupAccess()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Change a member’s role (admins). The last admin can’t be demoted.' })
  changeRole(
    @Req() req: AuthenticatedRequest,
    @Param('userId', Id()) userId: string,
    @Body() dto: ChangeRoleDto,
  ): Promise<void> {
    return this.groups.changeRole(membership(req), userId, dto);
  }

  @Delete(':groupId/members/:userId')
  @GroupAccess()
  @ApiOperation({
    summary:
      'Remove a member (admins) or leave the group (yourself). Assigned tasks become unassigned.',
  })
  removeMember(
    @Req() req: AuthenticatedRequest,
    @Param('userId', Id()) userId: string,
  ): Promise<{ groupDeleted: boolean }> {
    return this.groups.removeMember(membership(req), userId);
  }

  @Post(':groupId/invitations')
  @GroupAccess()
  @ApiOperation({
    summary: 'Invite someone by email (admins). Access begins only after they accept.',
  })
  invite(
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
    @Body() dto: InviteMemberDto,
  ): Promise<InvitationDto> {
    return this.invitations.invite(user, membership(req), dto);
  }

  @Delete(':groupId/invitations/:invitationId')
  @GroupAccess()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Cancel a pending invitation (admins)' })
  revoke(
    @Req() req: AuthenticatedRequest,
    @Param('invitationId', Id()) invitationId: string,
  ): Promise<void> {
    return this.invitations.revoke(membership(req), invitationId);
  }
}

@ApiTags('invitations')
@ApiCookieAuth('session')
@Controller('invitations')
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Get('mine')
  @ApiOperation({ summary: 'Pending invitations addressed to my email' })
  mine(@CurrentUser() user: SessionUser): Promise<InvitationDto[]> {
    return this.invitations.mine(user);
  }

  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'What an invitation link is for (must be logged in as the invited email)',
  })
  preview(@CurrentUser() user: SessionUser, @Body() dto: AcceptByTokenDto): Promise<InvitationDto> {
    return this.invitations.preview(user, dto.token);
  }

  @Post('accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept an invitation from its link token' })
  accept(
    @CurrentUser() user: SessionUser,
    @Body() dto: AcceptByTokenDto,
  ): Promise<{ groupId: string }> {
    return this.invitations.acceptByToken(user, dto.token);
  }

  @Post(':id/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept one of my pending invitations' })
  acceptById(
    @CurrentUser() user: SessionUser,
    @Param('id', Id()) id: string,
  ): Promise<{ groupId: string }> {
    return this.invitations.acceptById(user, id);
  }

  @Post(':id/decline')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Decline one of my pending invitations' })
  decline(@CurrentUser() user: SessionUser, @Param('id', Id()) id: string): Promise<void> {
    return this.invitations.declineById(user, id);
  }
}
