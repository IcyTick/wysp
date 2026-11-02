import { Global, Module } from '@nestjs/common';
import { AccessService } from './access.service';
import { GroupAccessGuard } from './group-access.guard';

@Global()
@Module({
  providers: [GroupAccessGuard, AccessService],
  exports: [GroupAccessGuard, AccessService],
})
export class AuthorizationModule {}
