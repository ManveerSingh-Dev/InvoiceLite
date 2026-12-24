import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiCookieAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  InvoiceCalculationPreview,
  InvoiceSummary,
  PaginatedInvoicesResponse,
} from '@invoicelite/shared';
import {
  CurrentOrganization,
  type OrganizationContext,
} from '../../common/decorators/current-organization.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { CsrfGuard } from '../../common/guards/csrf.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OrganizationContextGuard } from '../../common/guards/organization-context.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { CalculateInvoiceDto } from './dto/calculate-invoice.dto';
import { CancelInvoiceDto } from './dto/cancel-invoice.dto';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { ListInvoicesQueryDto } from './dto/list-invoices-query.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { InvoicesService } from './invoices.service';

@ApiTags('Invoices')
@ApiCookieAuth()
@Controller('organizations/:organizationId/invoices')
@UseGuards(JwtAuthGuard, OrganizationContextGuard, PermissionsGuard)
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Post('calculate')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermissions('invoice.create')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Calculate authoritative GST invoice preview without persisting' })
  calculatePreview(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Body() dto: CalculateInvoiceDto,
  ): Promise<InvoiceCalculationPreview> {
    return this.invoicesService.calculatePreview(orgCtx, dto);
  }

  @Post()
  @UseGuards(CsrfGuard)
  @RequirePermissions('invoice.create')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Create a draft invoice' })
  createDraft(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Body() dto: CreateInvoiceDto,
  ): Promise<InvoiceSummary> {
    return this.invoicesService.createDraft(orgCtx, dto);
  }

  @Get()
  @RequirePermissions('invoice.read')
  @ApiOperation({ summary: 'List invoices with pagination, search, status/client/date filters' })
  listInvoices(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Query() query: ListInvoicesQueryDto,
  ): Promise<PaginatedInvoicesResponse> {
    return this.invoicesService.listInvoices(orgCtx.organizationId, query);
  }

  @Get(':invoiceId')
  @RequirePermissions('invoice.read')
  @ApiOperation({ summary: 'Get invoice details and line-item snapshots' })
  getInvoice(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
  ): Promise<InvoiceSummary> {
    return this.invoicesService.getInvoice(orgCtx.organizationId, invoiceId);
  }

  @Get(':invoiceId/pdf')
  @RequirePermissions('invoice.read')
  @ApiOperation({ summary: 'Generate PDF for an issued GST invoice' })
  async getInvoicePdf(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
    @Query('download') download: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, filename } = await this.invoicesService.generateIssuedInvoicePdf(
      orgCtx.organizationId,
      invoiceId,
    );

    const dispositionType = download === 'true' || download === '1' ? 'attachment' : 'inline';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${dispositionType}; filename="${filename}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Length', String(buffer.length));
    res.status(HttpStatus.OK).send(buffer);
  }

  @Patch(':invoiceId')
  @UseGuards(CsrfGuard)
  @RequirePermissions('invoice.update')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Update a draft invoice' })
  updateDraft(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
    @Body() dto: UpdateInvoiceDto,
  ): Promise<InvoiceSummary> {
    return this.invoicesService.updateDraft(orgCtx, invoiceId, dto);
  }

  @Delete(':invoiceId')
  @UseGuards(CsrfGuard)
  @RequirePermissions('invoice.delete')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Delete a draft invoice' })
  deleteDraft(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
  ): Promise<{ success: true }> {
    return this.invoicesService.deleteDraft(orgCtx.organizationId, invoiceId);
  }

  @Post(':invoiceId/finalize')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermissions('invoice.send')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Finalize/issue a draft invoice and allocate sequential number' })
  finalizeInvoice(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
  ): Promise<InvoiceSummary> {
    return this.invoicesService.finalizeInvoice(orgCtx, invoiceId);
  }

  @Post(':invoiceId/cancel')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermissions('invoice.update')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Cancel an issued invoice with a required reason' })
  cancelInvoice(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
    @Body() dto: CancelInvoiceDto,
  ): Promise<InvoiceSummary> {
    return this.invoicesService.cancelInvoice(orgCtx.organizationId, invoiceId, dto);
  }
}
