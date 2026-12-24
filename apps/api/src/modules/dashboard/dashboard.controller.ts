import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { DashboardSummaryResponse } from '@invoicelite/shared';
import {
  CurrentOrganization,
  type OrganizationContext,
} from '../../common/decorators/current-organization.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OrganizationContextGuard } from '../../common/guards/organization-context.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { DashboardService } from './dashboard.service';
import { DashboardSummaryQueryDto } from './dto/dashboard-summary-query.dto';

@ApiTags('Dashboard')
@ApiCookieAuth()
@Controller('organizations/:organizationId/dashboard')
@UseGuards(JwtAuthGuard, OrganizationContextGuard, PermissionsGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  @RequirePermissions('report.read')
  @ApiOperation({ summary: 'Get organization-scoped KPIs, charts, top clients, and recent activity' })
  getSummary(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Query() query: DashboardSummaryQueryDto,
  ): Promise<DashboardSummaryResponse> {
    return this.dashboardService.getSummary(orgCtx, query);
  }
}
