import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { InvoicePaymentHistoryResponse } from '@invoicelite/shared';
import {
  CurrentOrganization,
  type OrganizationContext,
} from '../../common/decorators/current-organization.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { CsrfGuard } from '../../common/guards/csrf.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OrganizationContextGuard } from '../../common/guards/organization-context.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RecordPaymentDto } from './dto/record-payment.dto';
import { VoidPaymentDto } from './dto/void-payment.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Payments')
@ApiCookieAuth()
@Controller('organizations/:organizationId/invoices/:invoiceId/payments')
@UseGuards(JwtAuthGuard, OrganizationContextGuard, PermissionsGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  @RequirePermissions('payment.read')
  @ApiOperation({ summary: 'Get payment summary and history for an invoice' })
  listInvoicePayments(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
  ): Promise<InvoicePaymentHistoryResponse> {
    return this.paymentsService.listInvoicePayments(orgCtx.organizationId, invoiceId);
  }

  @Post()
  @UseGuards(CsrfGuard)
  @RequirePermissions('payment.record')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  @ApiOperation({ summary: 'Record a full or partial payment against an issued invoice' })
  recordPayment(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
    @Body() dto: RecordPaymentDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<InvoicePaymentHistoryResponse> {
    return this.paymentsService.recordPayment(orgCtx, invoiceId, dto, idempotencyKey);
  }

  @Post(':paymentId/void')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermissions('payment.void')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Void a recorded payment with a mandatory reason' })
  voidPayment(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @Body() dto: VoidPaymentDto,
  ): Promise<InvoicePaymentHistoryResponse> {
    return this.paymentsService.voidPayment(orgCtx, invoiceId, paymentId, dto);
  }
}
