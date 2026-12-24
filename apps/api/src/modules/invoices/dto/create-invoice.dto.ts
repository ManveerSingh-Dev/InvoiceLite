import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { InvoiceLineItemDto } from './invoice-line-item.dto';

export class CreateInvoiceDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  clientId: string;

  @ApiProperty({ example: '2026-12-24' })
  @IsDateString()
  invoiceDate: string;

  @ApiPropertyOptional({ example: '2027-01-08' })
  @IsOptional()
  @IsDateString()
  dueDate?: string;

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

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiPropertyOptional({ maxLength: 4000 })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  termsAndConditions?: string;

  @ApiProperty({ type: [InvoiceLineItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => InvoiceLineItemDto)
  lineItems: InvoiceLineItemDto[];
}
