import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { GroupsController, InvitationsController } from './groups.controller';
import { GroupsService } from './groups.service';
import { InvitationsService } from './invitations.service';

@Module({
  imports: [AuthModule],
  controllers: [GroupsController, InvitationsController],
  providers: [GroupsService, InvitationsService],
})
export class GroupsModule {}
