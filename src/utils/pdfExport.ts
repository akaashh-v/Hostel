import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface PdfBillSummaryItem {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface PdfBillOptions {
  title: string;
  subtitle?: string;
  periodLabel?: string;
  fileName: string;
  columns: string[];
  rows: (string | number)[][];
  summary?: PdfBillSummaryItem[];
}

/**
 * Generates a formatted, invoice/bill-style PDF statement using jsPDF & autoTable.
 */
export function exportBillPdf(options: PdfBillOptions): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const invoiceNo = `TB-${Date.now().toString().slice(-6)}`;
  const generatedAt = new Date().toLocaleString('en-IN');

  // Top Brand Header Banner
  doc.setFillColor(13, 148, 136); // #0D9488
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('TASTEBOX MEALS CO.', 14, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Pure, Hygienic & Scheduled Food Collection', 14, 21);
  doc.text('Official Dining Hall Billing & Audit Statement', 14, 26);

  // Right-side Bill Badge
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('BILL / STATEMENT', pageWidth - 14, 14, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Ref: ${invoiceNo}`, pageWidth - 14, 20, { align: 'right' });
  doc.text(`Date: ${generatedAt}`, pageWidth - 14, 25, { align: 'right' });

  // Statement Meta Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, 40, pageWidth - 28, 20, 3, 3, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(options.title, 18, 48);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  if (options.subtitle) {
    doc.text(options.subtitle, 18, 54);
  }
  if (options.periodLabel) {
    doc.setFont('helvetica', 'bold');
    doc.text(`Period: ${options.periodLabel}`, pageWidth - 18, 48, { align: 'right' });
  }
  doc.setFont('helvetica', 'normal');
  doc.text(`Total Items: ${options.rows.length}`, pageWidth - 18, 54, { align: 'right' });

  // Itemized Table
  autoTable(doc, {
    startY: 66,
    head: [options.columns],
    body: options.rows,
    theme: 'striped',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [30, 41, 59]
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    },
    margin: { left: 14, right: 14 },
    styles: {
      cellPadding: 2.5,
      overflow: 'linebreak'
    }
  });

  // Bill Summary Box below table
  const finalY = (doc as any).lastAutoTable?.finalY || 90;
  if (options.summary && options.summary.length > 0) {
    const boxWidth = 86;
    const lineHeight = 7;
    const boxHeight = options.summary.length * lineHeight + 10;
    let startY = finalY + 8;

    if (startY + boxHeight > pageHeight - 20) {
      doc.addPage();
      startY = 20;
    }

    const boxX = pageWidth - 14 - boxWidth;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(boxX, startY, boxWidth, boxHeight, 3, 3, 'FD');

    options.summary.forEach((item, idx) => {
      const y = startY + 8 + idx * lineHeight;
      doc.setFont('helvetica', item.highlight ? 'bold' : 'normal');
      doc.setFontSize(item.highlight ? 10 : 8.5);
      doc.setTextColor(item.highlight ? 13 : 71, item.highlight ? 148 : 85, item.highlight ? 136 : 105);
      doc.text(item.label, boxX + 5, y);
      doc.setTextColor(15, 23, 42);
      doc.text(item.value, boxX + boxWidth - 5, y, { align: 'right' });
    });
  }

  // Footer on all pages
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, pageHeight - 14, pageWidth - 14, pageHeight - 14);
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('TASTEBOX MEALS CO. • System Generated Bill & Statement', 14, pageHeight - 9);
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - 14, pageHeight - 9, { align: 'right' });
  }

  doc.save(options.fileName.endsWith('.pdf') ? options.fileName : `${options.fileName}.pdf`);
}
