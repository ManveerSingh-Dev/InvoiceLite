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
import type { ItemSummary, PaginatedItemsResponse } from '@invoicelite/shared';
import {
  CurrentOrganization,
  type OrganizationContext,
} from '../../common/decorators/current-organization.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { CsrfGuard } from '../../common/guards/csrf.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OrganizationContextGuard } from '../../common/guards/organization-context.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { CreateItemDto } from './dto/create-item.dto';
import { ListItemsQueryDto } from './dto/list-items-query.dto';
import { UpdateItemDto } from './dto/update-item.dto';
import { ItemsService } from './items.service';

@ApiTags('Items')
@ApiCookieAuth()
@Controller('organizations/:organizationId/items')
@UseGuards(JwtAuthGuard, OrganizationContextGuard, PermissionsGuard)
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @Post()
  @UseGuards(CsrfGuard)
  @RequirePermissions('item.create')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Create a product or service in the active organization catalog' })
  createItem(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Body() dto: CreateItemDto,
  ): Promise<ItemSummary> {
    return this.itemsService.createItem(orgCtx.organizationId, dto);
  }

  @Get()
  @RequirePermissions('item.read')
  @ApiOperation({ summary: 'List catalog items with pagination, search, type/status filters, and sorting' })
  listItems(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Query() query: ListItemsQueryDto,
  ): Promise<PaginatedItemsResponse> {
    return this.itemsService.listItems(orgCtx.organizationId, query);
  }

  @Get(':itemId')
  @RequirePermissions('item.read')
  @ApiOperation({ summary: 'Get item details by ID within the active organization' })
  getItem(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ): Promise<ItemSummary> {
    return this.itemsService.getItem(orgCtx.organizationId, itemId);
  }

  @Patch(':itemId')
  @UseGuards(CsrfGuard)
  @RequirePermissions('item.update')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Update a catalog item within the active organization' })
  updateItem(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: UpdateItemDto,
  ): Promise<ItemSummary> {
    return this.itemsService.updateItem(orgCtx.organizationId, itemId, dto);
  }

  @Delete(':itemId')
  @UseGuards(CsrfGuard)
  @RequirePermissions('item.delete')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Delete a catalog item within the active organization' })
  deleteItem(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ): Promise<{ success: true }> {
    return this.itemsService.deleteItem(orgCtx.organizationId, itemId);
  }
}
