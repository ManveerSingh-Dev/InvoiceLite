import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class TransferOwnershipDto {
  @ApiProperty({ format: 'uuid', description: 'Target active membership ID within this organization' })
  @IsUUID()
  targetMembershipId: string;
}
