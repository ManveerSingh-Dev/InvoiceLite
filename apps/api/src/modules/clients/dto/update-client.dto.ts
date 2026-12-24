import { ApiPropertyOptional } from '@nestjs/swagger';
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

export class UpdateClientDto {
  @ApiPropertyOptional({ example: 'Kiran Enterprises', maxLength: 180 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  name?: string;

  @ApiPropertyOptional({ enum: ['INDIVIDUAL', 'BUSINESS'] })
  @IsOptional()
  @IsIn(['INDIVIDUAL', 'BUSINESS'])
  clientType?: 'INDIVIDUAL' | 'BUSINESS';

  @ApiPropertyOptional({ example: 'accounts@kiran.in', maxLength: 320, nullable: true })
  @IsOptional()
  @IsEmail()
  @MaxLength(320)
  email?: string | null;

  @ApiPropertyOptional({ example: '+91 9820012345', maxLength: 30, nullable: true })
  @IsOptional()
  @IsString()
  @Matches(/^[+\d\s()-]{6,30}$/, { message: 'Enter a valid phone number' })
  phone?: string | null;

  @ApiPropertyOptional({ example: '+91 2226001234', maxLength: 30, nullable: true })
  @IsOptional()
  @IsString()
  @Matches(/^[+\d\s()-]{6,30}$/, { message: 'Enter a valid alternate phone number' })
  alternatePhone?: string | null;

  @ApiPropertyOptional({ example: 'https://kiran.in', maxLength: 255, nullable: true })
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(255)
  website?: string | null;

  @ApiPropertyOptional({ example: '27ABCDE1234F1Z5', maxLength: 15, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(15)
  gstin?: string | null;

  @ApiPropertyOptional({ example: 'ABCDE1234F', maxLength: 10, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  pan?: string | null;

  @ApiPropertyOptional({ maxLength: 255, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  billingLine1?: string | null;

  @ApiPropertyOptional({ maxLength: 255, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  billingLine2?: string | null;

  @ApiPropertyOptional({ maxLength: 100, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string | null;

  @ApiPropertyOptional({ maxLength: 100, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  state?: string | null;

  @ApiPropertyOptional({ maxLength: 2, nullable: true })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{2}$/, { message: 'State code must be 2 digits' })
  stateCode?: string | null;

  @ApiPropertyOptional({ maxLength: 20, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  postalCode?: string | null;

  @ApiPropertyOptional({ example: 'IN' })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]{2}$/, { message: 'Country code must be a 2-letter ISO code' })
  countryCode?: string;

  @ApiPropertyOptional({ maxLength: 2000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'INACTIVE'] })
  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE'])
  status?: 'ACTIVE' | 'INACTIVE';
}
