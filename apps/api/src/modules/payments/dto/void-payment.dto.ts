import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class VoidPaymentDto {
  @ApiProperty({ example: 'Duplicate entry / bounced cheque' })
  @IsString()
  @IsNotEmpty({ message: 'Void reason is required' })
  @MaxLength(500)
  reason!: string;
}
