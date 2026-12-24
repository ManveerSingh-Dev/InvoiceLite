import { Injectable } from '@nestjs/common';
import type { InvoiceSummary } from '@invoicelite/shared';
import Decimal from 'decimal.js';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import {
  amountToIndianWords,
  formatIndianCurrency,
  getIndianStateLabel,
} from './invoice-pdf.helpers';

export interface InvoicePdfSupplierMeta {
  email?: string | null;
  phone?: string | null;
}

interface TableColumn {
  key: string;
  label: string;
  width: number;
  align: 'left' | 'right';
}

const TABLE_COLUMNS: TableColumn[] = [
  { key: 'sno', label: 'S.No.', width: 24, align: 'left' },
  { key: 'desc', label: 'Description', width: 115, align: 'left' },
  { key: 'hsn', label: 'HSN/SAC', width: 44, align: 'left' },
  { key: 'qty', label: 'Qty', width: 34, align: 'right' },
  { key: 'unit', label: 'Unit', width: 28, align: 'left' },
  { key: 'rate', label: 'Rate', width: 54, align: 'right' },
  { key: 'disc', label: 'Disc.', width: 38, align: 'right' },
  { key: 'taxable', label: 'Taxable', width: 56, align: 'right' },
  { key: 'gstRate', label: 'GST %', width: 32, align: 'right' },
  { key: 'tax', label: 'Tax', width: 44, align: 'right' },
  { key: 'total', label: 'Total', width: 54, align: 'right' },
];

const PAGE_MARGIN = 36;
const CONTENT_WIDTH = 523;
const BOTTOM_MARGIN = 46;

function resolveDejaVuFont(fileName: string): string {
  const pkgJsonPath = require.resolve('dejavu-fonts-ttf/package.json');
  return path.join(path.dirname(pkgJsonPath), 'ttf', fileName);
}

@Injectable()
export class InvoicePdfService {
  private readonly regularFontPath = resolveDejaVuFont('DejaVuSans.ttf');
  private readonly boldFontPath = resolveDejaVuFont('DejaVuSans-Bold.ttf');

  /**
   * Generates a GST-compliant PDF buffer from an issued invoice snapshot.
   * Future extension point: accept optional verified organization logo buffer when storage is added.
   */
  async generateInvoicePdf(
    invoice: InvoiceSummary,
    supplierMeta: InvoicePdfSupplierMeta = {},
  ): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: PAGE_MARGIN,
        bufferPages: true,
        info: {
          Title: `Tax Invoice ${invoice.invoiceNumber ?? invoice.id}`,
          Author: invoice.supplierNameSnapshot ?? 'InvoiceLite',
          Subject: 'GST Tax Invoice',
          Creator: 'InvoiceLite',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.registerFont('Sans', this.regularFontPath);
      doc.registerFont('Sans-Bold', this.boldFontPath);

      this.renderDocument(doc, invoice, supplierMeta);
      this.renderPageNumbers(doc);
      doc.end();
    });
  }

  private renderDocument(
    doc: PDFKit.PDFDocument,
    invoice: InvoiceSummary,
    supplierMeta: InvoicePdfSupplierMeta,
  ): void {
    let y = PAGE_MARGIN;

    // Header: Supplier Details (Left) & Invoice Title/Metadata (Right)
    const leftWidth = 280;
    const rightX = PAGE_MARGIN + leftWidth + 15;
    const rightWidth = CONTENT_WIDTH - leftWidth - 15;

    doc.font('Sans-Bold').fontSize(15).fillColor('#0f172a');
    doc.text(invoice.supplierNameSnapshot ?? 'Supplier', PAGE_MARGIN, y, {
      width: leftWidth,
    });
    let leftY = doc.y + 3;

    doc.font('Sans').fontSize(8.5).fillColor('#334155');
    if (invoice.supplierGstinSnapshot) {
      doc.text(`GSTIN: ${invoice.supplierGstinSnapshot}`, PAGE_MARGIN, leftY, {
        width: leftWidth,
      });
      leftY = doc.y + 2;
    }
    doc.text(`State: ${getIndianStateLabel(invoice.supplierStateCode)}`, PAGE_MARGIN, leftY, {
      width: leftWidth,
    });
    leftY = doc.y + 2;
    if (supplierMeta.email) {
      doc.text(`Email: ${supplierMeta.email}`, PAGE_MARGIN, leftY, { width: leftWidth });
      leftY = doc.y + 2;
    }
    if (supplierMeta.phone) {
      doc.text(`Phone: ${supplierMeta.phone}`, PAGE_MARGIN, leftY, { width: leftWidth });
      leftY = doc.y + 2;
    }

    // Right: TAX INVOICE + Metadata
    doc.font('Sans-Bold').fontSize(16).fillColor('#0f172a');
    doc.text('TAX INVOICE', rightX, y, { width: rightWidth, align: 'right' });
    let rightY = doc.y + 4;

    const metaRows: Array<[string, string]> = [
      ['Invoice No:', invoice.invoiceNumber ?? 'DRAFT'],
      ['Invoice Date:', invoice.invoiceDate],
    ];
    if (invoice.dueDate) {
      metaRows.push(['Due Date:', invoice.dueDate]);
    }
    metaRows.push(
      ['Place of Supply:', getIndianStateLabel(invoice.placeOfSupplyStateCode)],
      [
        'Supply Type:',
        invoice.supplyType === 'INTRA_STATE'
          ? 'Intra-State (CGST + SGST)'
          : 'Inter-State (IGST)',
      ],
    );

    doc.fontSize(8);
    for (const [label, value] of metaRows) {
      doc.font('Sans-Bold').fillColor('#475569');
      doc.text(label, rightX, rightY, { width: 88, align: 'left' });
      doc.font('Sans').fillColor('#0f172a');
      doc.text(value, rightX + 88, rightY, { width: rightWidth - 88, align: 'right' });
      rightY = Math.max(doc.y, rightY + 11);
    }

    y = Math.max(leftY, rightY) + 10;
    this.drawDivider(doc, y);
    y += 10;

    // Bill To (Client Snapshot)
    doc.font('Sans-Bold').fontSize(8).fillColor('#475569');
    doc.text('BILL TO', PAGE_MARGIN, y);
    y = doc.y + 3;

    doc.font('Sans-Bold').fontSize(10).fillColor('#0f172a');
    doc.text(invoice.clientNameSnapshot, PAGE_MARGIN, y, { width: CONTENT_WIDTH });
    y = doc.y + 2;

    doc.font('Sans').fontSize(8.5).fillColor('#334155');
    if (invoice.clientGstinSnapshot) {
      doc.text(`GSTIN: ${invoice.clientGstinSnapshot}`, PAGE_MARGIN, y, { width: CONTENT_WIDTH });
      y = doc.y + 2;
    }
    if (invoice.clientAddressSnapshot) {
      doc.text(invoice.clientAddressSnapshot, PAGE_MARGIN, y, { width: CONTENT_WIDTH });
      y = doc.y + 2;
    }
    if (invoice.clientEmailSnapshot) {
      doc.text(`Email: ${invoice.clientEmailSnapshot}`, PAGE_MARGIN, y, { width: CONTENT_WIDTH });
      y = doc.y + 2;
    }

    y += 10;

    // Line Items Table
    y = this.drawTableHeader(doc, y);

    invoice.lineItems.forEach((line, index) => {
      const descriptionText = line.itemDescription
        ? `${line.itemName}\n${line.itemDescription}`
        : line.itemName;

      doc.font('Sans').fontSize(7.5);
      const descHeight = doc.heightOfString(descriptionText, {
        width: TABLE_COLUMNS[1]!.width - 4,
      });
      const rowHeight = Math.max(20, descHeight + 8);

      if (y + rowHeight > doc.page.height - BOTTOM_MARGIN) {
        doc.addPage();
        y = this.drawTableHeader(doc, PAGE_MARGIN);
      }

      if (index % 2 === 1) {
        doc.save();
        doc.rect(PAGE_MARGIN, y, CONTENT_WIDTH, rowHeight).fill('#f8fafc');
        doc.restore();
      }

      const discountDisplay = new Decimal(line.discountPercent).gt(0)
        ? `${new Decimal(line.discountPercent).toFixed(1)}%`
        : '-';

      const rowValues: Record<string, string> = {
        sno: String(index + 1),
        desc: descriptionText,
        hsn: line.hsnSacCode ?? '-',
        qty: new Decimal(line.quantity).toDecimalPlaces(3).toString(),
        unit: line.unit ?? '-',
        rate: formatIndianCurrency(line.unitPrice, invoice.currency),
        disc: discountDisplay,
        taxable: formatIndianCurrency(line.taxableAmount, invoice.currency),
        gstRate:
          line.taxTreatment === 'TAXABLE'
            ? `${new Decimal(line.gstRate).toDecimalPlaces(2).toString()}%`
            : line.taxTreatment.replace('_', ' '),
        tax: formatIndianCurrency(line.totalTax, invoice.currency),
        total: formatIndianCurrency(line.totalAmount, invoice.currency),
      };

      let cellX = PAGE_MARGIN;
      doc.font('Sans').fontSize(7.5).fillColor('#0f172a');
      for (const col of TABLE_COLUMNS) {
        doc.text(rowValues[col.key] ?? '', cellX + 2, y + 4, {
          width: col.width - 4,
          align: col.align,
        });
        cellX += col.width;
      }

      y += rowHeight;
      doc
        .strokeColor('#e2e8f0')
        .lineWidth(0.5)
        .moveTo(PAGE_MARGIN, y)
        .lineTo(PAGE_MARGIN + CONTENT_WIDTH, y)
        .stroke();
    });

    y += 14;

    // Totals & Footer Section (ensure room, otherwise add page)
    const estimatedSummaryHeight = 200;
    if (y + estimatedSummaryHeight > doc.page.height - BOTTOM_MARGIN) {
      doc.addPage();
      y = PAGE_MARGIN;
    }

    // Left: Amount in Words | Right: Tax Summary
    const wordsWidth = 280;
    const totalsX = PAGE_MARGIN + wordsWidth + 15;
    const totalsWidth = CONTENT_WIDTH - wordsWidth - 15;

    const wordsStartY = y;
    doc.font('Sans-Bold').fontSize(8).fillColor('#475569');
    doc.text('AMOUNT IN WORDS', PAGE_MARGIN, wordsStartY, { width: wordsWidth });
    doc.font('Sans-Bold').fontSize(8.5).fillColor('#0f172a');
    doc.text(
      amountToIndianWords(invoice.grandTotal, invoice.currency),
      PAGE_MARGIN,
      doc.y + 3,
      { width: wordsWidth },
    );
    const wordsEndY = doc.y;

    let totalsY = wordsStartY;
    const summaryRows: Array<{ label: string; value: string; bold?: boolean }> = [
      { label: 'Subtotal', value: formatIndianCurrency(invoice.subtotal, invoice.currency) },
    ];
    if (new Decimal(invoice.discountTotal).gt(0)) {
      summaryRows.push({
        label: 'Discounts',
        value: `-${formatIndianCurrency(invoice.discountTotal, invoice.currency)}`,
      });
    }
    summaryRows.push({
      label: 'Taxable Amount',
      value: formatIndianCurrency(invoice.taxableAmount, invoice.currency),
    });

    if (invoice.supplyType === 'INTRA_STATE') {
      summaryRows.push(
        { label: 'CGST', value: formatIndianCurrency(invoice.cgstTotal, invoice.currency) },
        { label: 'SGST', value: formatIndianCurrency(invoice.sgstTotal, invoice.currency) },
      );
    } else {
      summaryRows.push({
        label: 'IGST',
        value: formatIndianCurrency(invoice.igstTotal, invoice.currency),
      });
    }

    summaryRows.push(
      { label: 'Total GST', value: formatIndianCurrency(invoice.totalTax, invoice.currency) },
      {
        label: 'Grand Total',
        value: formatIndianCurrency(invoice.grandTotal, invoice.currency),
        bold: true,
      },
    );

    for (const row of summaryRows) {
      if (row.bold) {
        this.drawDivider(doc, totalsY, totalsX, totalsWidth);
        totalsY += 5;
      }
      doc
        .font(row.bold ? 'Sans-Bold' : 'Sans')
        .fontSize(row.bold ? 9.5 : 8.5)
        .fillColor('#0f172a');
      doc.text(row.label, totalsX, totalsY, { width: 105, align: 'left' });
      doc.text(row.value, totalsX + 105, totalsY, { width: totalsWidth - 105, align: 'right' });
      totalsY = Math.max(doc.y, totalsY + 12) + 2;
    }

    y = Math.max(wordsEndY, totalsY) + 14;

    if (invoice.notes) {
      doc.font('Sans-Bold').fontSize(8).fillColor('#475569');
      doc.text('NOTES', PAGE_MARGIN, y);
      doc.font('Sans').fontSize(8).fillColor('#334155');
      doc.text(invoice.notes, PAGE_MARGIN, doc.y + 2, { width: CONTENT_WIDTH });
      y = doc.y + 8;
    }

    if (invoice.termsAndConditions) {
      doc.font('Sans-Bold').fontSize(8).fillColor('#475569');
      doc.text('TERMS & CONDITIONS', PAGE_MARGIN, y);
      doc.font('Sans').fontSize(8).fillColor('#334155');
      doc.text(invoice.termsAndConditions, PAGE_MARGIN, doc.y + 2, { width: CONTENT_WIDTH });
      y = doc.y + 12;
    }

    // Authorized Signatory Area
    if (y + 52 > doc.page.height - BOTTOM_MARGIN) {
      doc.addPage();
      y = PAGE_MARGIN;
    }
    const signX = PAGE_MARGIN + CONTENT_WIDTH - 190;
    doc.font('Sans').fontSize(8).fillColor('#475569');
    doc.text(`For ${invoice.supplierNameSnapshot ?? 'Supplier'}`, signX, y + 8, {
      width: 190,
      align: 'right',
    });
    doc
      .strokeColor('#94a3b8')
      .lineWidth(0.5)
      .moveTo(signX + 40, y + 40)
      .lineTo(PAGE_MARGIN + CONTENT_WIDTH, y + 40)
      .stroke();
    doc.font('Sans').fontSize(7.5).fillColor('#64748b');
    doc.text('Authorized Signatory', signX, y + 44, { width: 190, align: 'right' });
  }

  private drawTableHeader(doc: PDFKit.PDFDocument, y: number): number {
    const headerHeight = 20;
    doc.save();
    doc.rect(PAGE_MARGIN, y, CONTENT_WIDTH, headerHeight).fill('#0f172a');
    doc.restore();

    let cellX = PAGE_MARGIN;
    doc.font('Sans-Bold').fontSize(7.5).fillColor('#ffffff');
    for (const col of TABLE_COLUMNS) {
      doc.text(col.label, cellX + 2, y + 6, {
        width: col.width - 4,
        align: col.align,
      });
      cellX += col.width;
    }

    return y + headerHeight;
  }

  private drawDivider(
    doc: PDFKit.PDFDocument,
    y: number,
    x = PAGE_MARGIN,
    width = CONTENT_WIDTH,
  ): void {
    doc
      .strokeColor('#cbd5e1')
      .lineWidth(0.75)
      .moveTo(x, y)
      .lineTo(x + width, y)
      .stroke();
  }

  private renderPageNumbers(doc: PDFKit.PDFDocument): void {
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i += 1) {
      doc.switchToPage(range.start + i);
      doc.font('Sans').fontSize(7.5).fillColor('#64748b');
      doc.text(
        `Page ${i + 1} of ${range.count}`,
        PAGE_MARGIN,
        doc.page.height - 28,
        { width: CONTENT_WIDTH, align: 'right' },
      );
    }
  }
}
