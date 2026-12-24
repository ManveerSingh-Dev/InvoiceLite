import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateItemDto {
  @ApiProperty({ example: 'Web Development Retainer', maxLength: 180 })
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  name: string;

  @ApiPropertyOptional({ example: 'Monthly full-stack engineering retainer', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ enum: ['PRODUCT', 'SERVICE'], default: 'SERVICE' })
  @IsOptional()
  @IsIn(['PRODUCT', 'SERVICE'])
  type?: 'PRODUCT' | 'SERVICE';

  @ApiPropertyOptional({ example: 'SRV-WEB-01', maxLength: 64 })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  sku?: string;

  @ApiPropertyOptional({ example: 'hrs', maxLength: 32 })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  unit?: string;

  @ApiProperty({ example: '2500.00', description: 'Non-negative decimal string (up to 2 decimal places)' })
  @IsString()
  unitPrice: string;

  @ApiPropertyOptional({ example: '8471', maxLength: 8 })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  hsnCode?: string;

  @ApiPropertyOptional({ example: '998314', maxLength: 6 })
  @IsOptional()
  @IsString()
  @MaxLength(6)
  sacCode?: string;

  @ApiPropertyOptional({ example: '18', default: '0' })
  @IsOptional()
  @IsString()
  gstRate?: string;

  @ApiPropertyOptional({
    enum: ['TAXABLE', 'EXEMPT', 'NIL_RATED', 'NON_GST'],
    default: 'TAXABLE',
  })
  @IsOptional()
  @IsIn(['TAXABLE', 'EXEMPT', 'NIL_RATED', 'NON_GST'])
  taxTreatment?: 'TAXABLE' | 'EXEMPT' | 'NIL_RATED' | 'NON_GST';

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isTaxInclusive?: boolean;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' })
  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE'])
  status?: 'ACTIVE' | 'INACTIVE';
}
