import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ClientSummary, PaginatedClientsResponse } from '@invoicelite/shared';
import {
  CurrentOrganization,
  type OrganizationContext,
} from '../../common/decorators/current-organization.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { CsrfGuard } from '../../common/guards/csrf.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OrganizationContextGuard } from '../../common/guards/organization-context.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { ClientsService } from './clients.service';
import { CreateClientDto } from './dto/create-client.dto';
import { ListClientsQueryDto } from './dto/list-clients-query.dto';
import { UpdateClientDto } from './dto/update-client.dto';

@ApiTags('Clients')
@ApiCookieAuth()
@Controller('organizations/:organizationId/clients')
@UseGuards(JwtAuthGuard, OrganizationContextGuard, PermissionsGuard)
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Post()
  @UseGuards(CsrfGuard)
  @RequirePermissions('client.create')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Create a client in the active organization' })
  createClient(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Body() dto: CreateClientDto,
  ): Promise<ClientSummary> {
    return this.clientsService.createClient(orgCtx.organizationId, dto);
  }

  @Get()
  @RequirePermissions('client.read')
  @ApiOperation({ summary: 'List clients with pagination, search, status filter, and sorting' })
  listClients(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Query() query: ListClientsQueryDto,
  ): Promise<PaginatedClientsResponse> {
    return this.clientsService.listClients(orgCtx.organizationId, query);
  }

  @Get(':clientId')
  @RequirePermissions('client.read')
  @ApiOperation({ summary: 'Get client details by ID within the active organization' })
  getClient(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Param('clientId', ParseUUIDPipe) clientId: string,
  ): Promise<ClientSummary> {
    return this.clientsService.getClient(orgCtx.organizationId, clientId);
  }

  @Patch(':clientId')
  @UseGuards(CsrfGuard)
  @RequirePermissions('client.update')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Update client details within the active organization' })
  updateClient(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Param('clientId', ParseUUIDPipe) clientId: string,
    @Body() dto: UpdateClientDto,
  ): Promise<ClientSummary> {
    return this.clientsService.updateClient(orgCtx.organizationId, clientId, dto);
  }

  @Delete(':clientId')
  @UseGuards(CsrfGuard)
  @RequirePermissions('client.delete')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Delete a client within the active organization' })
  deleteClient(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Param('clientId', ParseUUIDPipe) clientId: string,
  ): Promise<{ success: true }> {
    return this.clientsService.deleteClient(orgCtx.organizationId, clientId);
  }
}
