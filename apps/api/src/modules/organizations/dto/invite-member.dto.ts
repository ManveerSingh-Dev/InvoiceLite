import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsUUID, MaxLength } from 'class-validator';

export class InviteMemberDto {
  @ApiProperty({ example: 'accountant@example.com' })
  @IsEmail()
  @MaxLength(320)
  email: string;

  @ApiProperty({ format: 'uuid', description: 'Organization-scoped Role ID' })
  @IsUUID()
  roleId: string;
}
