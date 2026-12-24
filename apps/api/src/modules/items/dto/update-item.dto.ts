import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateItemDto {
  @ApiPropertyOptional({ example: 'Web Development Retainer', maxLength: 180 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  name?: string;

  @ApiPropertyOptional({ maxLength: 2000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({ enum: ['PRODUCT', 'SERVICE'] })
  @IsOptional()
  @IsIn(['PRODUCT', 'SERVICE'])
  type?: 'PRODUCT' | 'SERVICE';

  @ApiPropertyOptional({ maxLength: 64, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  sku?: string | null;

  @ApiPropertyOptional({ maxLength: 32, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  unit?: string | null;

  @ApiPropertyOptional({ example: '2500.00' })
  @IsOptional()
  @IsString()
  unitPrice?: string;

  @ApiPropertyOptional({ maxLength: 8, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  hsnCode?: string | null;

  @ApiPropertyOptional({ maxLength: 6, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(6)
  sacCode?: string | null;

  @ApiPropertyOptional({ example: '18' })
  @IsOptional()
  @IsString()
  gstRate?: string;

  @ApiPropertyOptional({ enum: ['TAXABLE', 'EXEMPT', 'NIL_RATED', 'NON_GST'] })
  @IsOptional()
  @IsIn(['TAXABLE', 'EXEMPT', 'NIL_RATED', 'NON_GST'])
  taxTreatment?: 'TAXABLE' | 'EXEMPT' | 'NIL_RATED' | 'NON_GST';

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isTaxInclusive?: boolean;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'INACTIVE'] })
  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE'])
  status?: 'ACTIVE' | 'INACTIVE';
}
