import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { GroupRole } from '@prisma/client';
import { GROUP_LIMITS } from '@wysp/shared';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const trimLower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class CreateGroupDto {
  @ApiProperty({ minLength: 1, maxLength: GROUP_LIMITS.nameMax })
  @Transform(trim)
  @IsString()
  @Length(1, GROUP_LIMITS.nameMax, {
    message: `Enter a group name (1–${GROUP_LIMITS.nameMax} characters).`,
  })
  name!: string;

  @ApiPropertyOptional({ nullable: true, maxLength: GROUP_LIMITS.descriptionMax })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(GROUP_LIMITS.descriptionMax, {
    message: `Use ${GROUP_LIMITS.descriptionMax} characters or fewer.`,
  })
  description?: string | null;
}

export class UpdateGroupDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: GROUP_LIMITS.nameMax })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @Length(1, GROUP_LIMITS.nameMax, {
    message: `Enter a group name (1–${GROUP_LIMITS.nameMax} characters).`,
  })
  name?: string;

  @ApiPropertyOptional({ nullable: true, maxLength: GROUP_LIMITS.descriptionMax })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(GROUP_LIMITS.descriptionMax, {
    message: `Use ${GROUP_LIMITS.descriptionMax} characters or fewer.`,
  })
  description?: string | null;
}

export class InviteMemberDto {
  @ApiProperty({ example: 'alex.rivera@example.com' })
  @Transform(trimLower)
  @IsEmail({}, { message: 'Enter a valid email address, such as name@example.com.' })
  @MaxLength(254)
  email!: string;

  @ApiPropertyOptional({ enum: GroupRole, default: 'MEMBER' })
  @IsOptional()
  @IsEnum(GroupRole, { message: 'Role must be MEMBER or ADMIN.' })
  role?: GroupRole;
}

export class ChangeRoleDto {
  @ApiProperty({ enum: GroupRole })
  @IsEnum(GroupRole, { message: 'Role must be MEMBER or ADMIN.' })
  role!: GroupRole;
}

export class AcceptByTokenDto {
  @ApiProperty({ description: 'Token from the invitation link' })
  @IsString()
  @Length(20, 200)
  token!: string;
}
