import { ApiPropertyOptional } from '@nestjs/swagger';
import type { DashboardGroupBy } from '@invoicelite/shared';
import { IsIn, IsOptional, Matches } from 'class-validator';

export class DashboardSummaryQueryDto {
  @ApiPropertyOptional({ example: '2026-12-01', description: 'Inclusive start date (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'startDate must be in YYYY-MM-DD format' })
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-12-31', description: 'Inclusive end date (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'endDate must be in YYYY-MM-DD format' })
  endDate?: string;

  @ApiPropertyOptional({ enum: ['day', 'week', 'month'] })
  @IsOptional()
  @IsIn(['day', 'week', 'month'])
  groupBy?: DashboardGroupBy;
}
