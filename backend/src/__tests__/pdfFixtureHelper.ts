import PDFDocument from 'pdfkit';

export async function createPdfBuffer(
  pages: Array<string | { lines: string[] }>,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ autoFirstPage: false });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    for (const page of pages) {
      doc.addPage();
      if (typeof page === 'string') {
        if (page.length > 0) {
          doc.fontSize(12).text(page, 50, 60);
        }
      } else {
        let y = 60;
        for (const line of page.lines) {
          doc.fontSize(12).text(line, 50, y);
          y += 22;
        }
      }
    }

    doc.end();
  });
}

export async function createTablePdfBuffer(): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(14).text('Quarterly Financial Summary', 50, 50);

    const rows = [
      ['Quarter', 'Revenue', 'Margin'],
      ['Q1 2026', '$1.2M', '24%'],
      ['Q2 2026', '$1.8M', '29%'],
    ];

    let y = 100;
    for (const [col1, col2, col3] of rows) {
      doc.fontSize(11).text(col1, 50, y);
      doc.fontSize(11).text(col2, 220, y);
      doc.fontSize(11).text(col3, 380, y);
      y += 24;
    }

    doc.end();
  });
}

