import * as Excel from 'exceljs/dist/exceljs.min.js';

export interface SheetSpec {
  name: string;
  columns: { header: string; key: string; width?: number; money?: boolean; pct?: boolean }[];
  rows: any[];
}

/** Gera um .xlsx simples (uma folha por secção), com cabeçalho e formato Kz. */
export async function downloadXlsx(filename: string, title: string, periodLabel: string, sheets: SheetSpec[]) {
  const wb = new Excel.Workbook();
  wb.creator = 'Encontrar';
  wb.created = new Date();
  sheets.forEach((s) => {
    const ws = wb.addWorksheet(s.name.slice(0, 31));
    ws.addRow([title]).font = { bold: true, size: 14 };
    ws.addRow([`Período: ${periodLabel}`]).font = { color: { argb: 'FF667085' } };
    ws.addRow([]);
    const head = ws.addRow(s.columns.map((c) => c.header));
    head.font = { bold: true };
    head.eachCell((c: any) => {
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF4DC' } };
      c.border = { bottom: { style: 'thin', color: { argb: 'FFB37D00' } } };
    });
    s.rows.forEach((r) => ws.addRow(s.columns.map((c) => r[c.key])));
    s.columns.forEach((c, i) => {
      const col = ws.getColumn(i + 1);
      col.width = c.width ?? Math.max(12, c.header.length + 2);
      if (c.money) col.numFmt = '#,##0.00 "Kz"';
      if (c.pct) col.numFmt = '0.0%';
    });
  });
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
