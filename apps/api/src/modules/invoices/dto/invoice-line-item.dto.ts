import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class InvoiceLineItemDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  itemId?: string;

  @ApiPropertyOptional({ example: 'Web Development Retainer', maxLength: 180 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(180)
  itemName?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  itemDescription?: string;

  @ApiPropertyOptional({ enum: ['PRODUCT', 'SERVICE'] })
  @IsOptional()
  @IsIn(['PRODUCT', 'SERVICE'])
  itemType?: 'PRODUCT' | 'SERVICE';

  @ApiPropertyOptional({ example: '998314', maxLength: 8 })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  hsnSacCode?: string;

  @ApiPropertyOptional({ example: 'hrs', maxLength: 32 })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  unit?: string;

  @ApiProperty({ example: '2' })
  @IsString()
  quantity: string;

  @ApiPropertyOptional({ example: '2500.00' })
  @IsOptional()
  @IsString()
  unitPrice?: string;

  @ApiPropertyOptional({ example: '10' })
  @IsOptional()
  @IsString()
  discountPercent?: string;

  @ApiPropertyOptional({ example: '100.00' })
  @IsOptional()
  @IsString()
  discountAmount?: string;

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
}
