import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrganizationsModule } from '../organizations/organizations.module';
import { GstCalculatorService } from './gst-calculator.service';
import { InvoicePdfService } from './invoice-pdf.service';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';

@Module({
  imports: [AuthModule, OrganizationsModule],
  controllers: [InvoicesController],
  providers: [GstCalculatorService, InvoicePdfService, InvoicesService],
  exports: [GstCalculatorService, InvoicePdfService, InvoicesService],
})
export class InvoicesModule {}
