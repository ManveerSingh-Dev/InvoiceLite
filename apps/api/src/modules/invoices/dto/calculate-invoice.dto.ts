import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  Matches,
  ValidateNested,
} from 'class-validator';
import { InvoiceLineItemDto } from './invoice-line-item.dto';

export class CalculateInvoiceDto {
  @ApiPropertyOptional({ example: '27' })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{2}$/, { message: 'Supplier state code must be 2 digits' })
  supplierStateCode?: string;

  @ApiProperty({ example: '27' })
  @IsString()
  @Matches(/^[0-9]{2}$/, { message: 'Place of supply state code must be 2 digits' })
  placeOfSupplyStateCode: string;

  @ApiPropertyOptional({ example: '0.00' })
  @IsOptional()
  @IsString()
  invoiceDiscount?: string;

  @ApiProperty({ type: [InvoiceLineItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => InvoiceLineItemDto)
  lineItems: InvoiceLineItemDto[];
}
