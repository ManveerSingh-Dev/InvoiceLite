import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateClientDto {
  @ApiProperty({ example: 'Kiran Enterprises', maxLength: 180 })
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  name: string;

  @ApiPropertyOptional({ enum: ['INDIVIDUAL', 'BUSINESS'], default: 'BUSINESS' })
  @IsOptional()
  @IsIn(['INDIVIDUAL', 'BUSINESS'])
  clientType?: 'INDIVIDUAL' | 'BUSINESS';

  @ApiPropertyOptional({ example: 'accounts@kiran.in', maxLength: 320 })
  @IsOptional()
  @IsEmail()
  @MaxLength(320)
  email?: string;

  @ApiPropertyOptional({ example: '+91 9820012345', maxLength: 30 })
  @IsOptional()
  @IsString()
  @Matches(/^[+\d\s()-]{6,30}$/, { message: 'Enter a valid phone number' })
  phone?: string;

  @ApiPropertyOptional({ example: '+91 2226001234', maxLength: 30 })
  @IsOptional()
  @IsString()
  @Matches(/^[+\d\s()-]{6,30}$/, { message: 'Enter a valid alternate phone number' })
  alternatePhone?: string;

  @ApiPropertyOptional({ example: 'https://kiran.in', maxLength: 255 })
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(255)
  website?: string;

  @ApiPropertyOptional({ example: '27ABCDE1234F1Z5', maxLength: 15 })
  @IsOptional()
  @IsString()
  @MaxLength(15)
  gstin?: string;

  @ApiPropertyOptional({ example: 'ABCDE1234F', maxLength: 10 })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  pan?: string;

  @ApiPropertyOptional({ example: '401 Linking Road', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  billingLine1?: string;

  @ApiPropertyOptional({ example: 'Bandra West', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  billingLine2?: string;

  @ApiPropertyOptional({ example: 'Mumbai', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({ example: 'Maharashtra', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  state?: string;

  @ApiPropertyOptional({ example: '27', maxLength: 2 })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{2}$/, { message: 'State code must be 2 digits' })
  stateCode?: string;

  @ApiPropertyOptional({ example: '400050', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  postalCode?: string;

  @ApiPropertyOptional({ example: 'IN', default: 'IN' })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]{2}$/, { message: 'Country code must be a 2-letter ISO code' })
  countryCode?: string;

  @ApiPropertyOptional({ example: 'Net 15 payment terms', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' })
  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE'])
  status?: 'ACTIVE' | 'INACTIVE';
}
