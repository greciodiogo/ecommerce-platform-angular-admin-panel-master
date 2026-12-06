import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import * as Excel from 'exceljs/dist/exceljs.min.js';
import { environment } from '../../../environments/environment';

export interface ImportRow {
  row: number;
  ref?: string;
  channel?: string;
  name?: string;
  phone?: string;
  email?: string;
  zone?: string;
  address?: string;
  product?: string;
  quantity?: string;
  payment?: string;
  delivery?: string;
  date?: string;
  time?: string;
  notes?: string;
}

export interface ImportItem {
  row: number;
  productId?: number;
  productName?: string;
  quantity?: number;
  unitPrice?: number;
  lineTotal?: number;
  errors: string[];
}

export interface ImportOrder {
  ref: string;
  channel: string;
  rows: number[];
  customer: { name: string; phone?: string; email?: string };
  zone?: { id: number; label: string; price: number };
  address: string;
  payment?: { id: number; name: string };
  delivery: { option: 'standard' | 'scheduled'; date?: string; time?: string };
  notes?: string;
  items: ImportItem[];
  itemsTotal: number;
  deliveryPrice: number;
  total: number;
  errors: string[];
}

export interface ImportPreview {
  orders: ImportOrder[];
  summary: { orders: number; valid: number; invalid: number; total: number };
}

export interface ImportResult {
  created: { ref: string; orderId: number; orderNumber?: string; total: number }[];
  failed: { ref: string; reason: string }[];
}

interface TemplateData {
  zones: { id: number; label: string; price: number }[];
  products: { id: number; name: string; price: number; promotionalPrice: number | null; stock: number }[];
  paymentMethods: string[];
}

/** Colunas da folha "Pedidos" (ordem do template) → campo enviado ao Nest */
export const COLUMNS: { key: keyof ImportRow; header: string; width: number; required?: boolean; note: string }[] = [
  { key: 'ref', header: 'Ref. pedido', width: 14, required: true, note: 'Código do pedido no marketplace. Várias linhas com a mesma Ref. = uma encomenda com vários produtos.' },
  { key: 'channel', header: 'Canal', width: 14, required: true, note: 'Onde foi feita a venda (ex.: Facebook, OLX, Instagram).' },
  { key: 'name', header: 'Nome do cliente', width: 24, required: true, note: 'Nome completo.' },
  { key: 'phone', header: 'Telefone', width: 14, required: true, note: '9 dígitos, começa por 9 (ex.: 923000000).' },
  { key: 'email', header: 'Email', width: 24, note: 'Opcional. Sem email não é enviada fatura.' },
  { key: 'zone', header: 'Zona', width: 32, required: true, note: 'Escolha da lista (Município › Bairro). Define o preço da entrega.' },
  { key: 'address', header: 'Morada', width: 32, required: true, note: 'Rua, casa, ponto de referência.' },
  { key: 'product', header: 'Produto', width: 36, required: true, note: 'Escolha da lista. O preço é o do catálogo (com promoção).' },
  { key: 'quantity', header: 'Quantidade', width: 11, required: true, note: 'Número inteiro ≥ 1.' },
  { key: 'payment', header: 'Pagamento', width: 13, required: true, note: 'Como o cliente vai pagar na entrega.' },
  { key: 'delivery', header: 'Entrega', width: 11, note: 'normal (por defeito) ou agendada.' },
  { key: 'date', header: 'Data entrega', width: 13, note: 'Só para agendada (AAAA-MM-DD).' },
  { key: 'time', header: 'Hora entrega', width: 12, note: 'Só para agendada (HH:MM).' },
  { key: 'notes', header: 'Observações', width: 30, note: 'Opcional.' },
];

const MAX_ROWS = 500;

@Injectable({ providedIn: 'root' })
export class OrderImportService {
  private readonly base = `${environment.apiUrl}/orders/import`;

  constructor(private http: HttpClient) {}

  preview(rows: ImportRow[]): Observable<ImportPreview> {
    return this.http.post<ImportPreview>(`${this.base}/preview`, { rows }, { withCredentials: true });
  }

  import(rows: ImportRow[]): Observable<ImportResult> {
    return this.http.post<ImportResult>(this.base, { rows }, { withCredentials: true });
  }

  /** Gera o template com as listas atuais de zonas, produtos e pagamentos */
  async downloadTemplate(): Promise<void> {
    const data = await this.http
      .get<TemplateData>(`${this.base}/template-data`, { withCredentials: true })
      .toPromise() as TemplateData;

    const wb = new Excel.Workbook();
    wb.creator = 'Encontrar Admin';
    const orders = wb.addWorksheet('Pedidos', { views: [{ state: 'frozen', ySplit: 1 }] });
    const zones = wb.addWorksheet('Zonas');
    const products = wb.addWorksheet('Produtos');
    const help = wb.addWorksheet('Instruções');

    // Listas de referência
    zones.columns = [
      { header: 'Zona (escolher na folha Pedidos)', key: 'label', width: 40 },
      { header: 'Preço entrega (Kz)', key: 'price', width: 18 },
    ];
    data.zones.forEach((z) => zones.addRow({ label: `#${z.id} · ${z.label}`, price: z.price }));
    products.columns = [
      { header: 'Produto (escolher na folha Pedidos)', key: 'label', width: 48 },
      { header: 'Preço (Kz)', key: 'price', width: 12 },
      { header: 'Preço promoção (Kz)', key: 'promo', width: 18 },
      { header: 'Stock', key: 'stock', width: 8 },
    ];
    data.products.forEach((p) =>
      products.addRow({ label: `#${p.id} · ${p.name}`, price: p.price, promo: p.promotionalPrice ?? '', stock: p.stock }),
    );
    [zones, products].forEach((ws) => {
      ws.getRow(1).font = { bold: true };
      ws.views = [{ state: 'frozen', ySplit: 1 }];
    });

    // Folha principal
    orders.columns = COLUMNS.map((c) => ({ header: c.required ? `${c.header} *` : c.header, key: c.key, width: c.width }));
    const header = orders.getRow(1);
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F2933' } };
    COLUMNS.forEach((c, i) => (orders.getCell(1, i + 1).note = c.note));

    const col = (key: keyof ImportRow) => COLUMNS.findIndex((c) => c.key === key) + 1;
    const zoneList = `Zonas!$A$2:$A$${data.zones.length + 1}`;
    const productList = `Produtos!$A$2:$A$${data.products.length + 1}`;
    const payments = `"${data.paymentMethods.join(',')}"`;
    for (let r = 2; r <= MAX_ROWS + 1; r++) {
      orders.getCell(r, col('zone')).dataValidation = { type: 'list', allowBlank: true, formulae: [zoneList], showErrorMessage: true, errorTitle: 'Zona', error: 'Escolha uma zona da lista.' };
      orders.getCell(r, col('product')).dataValidation = { type: 'list', allowBlank: true, formulae: [productList], showErrorMessage: true, errorTitle: 'Produto', error: 'Escolha um produto da lista.' };
      orders.getCell(r, col('payment')).dataValidation = { type: 'list', allowBlank: true, formulae: [payments] };
      orders.getCell(r, col('delivery')).dataValidation = { type: 'list', allowBlank: true, formulae: ['"normal,agendada"'] };
      orders.getCell(r, col('quantity')).dataValidation = { type: 'whole', allowBlank: true, operator: 'greaterThanOrEqual', formulae: [1], showErrorMessage: true, error: 'Número inteiro ≥ 1.' };
      orders.getCell(r, col('phone')).numFmt = '@';
      orders.getCell(r, col('date')).numFmt = 'yyyy-mm-dd';
      orders.getCell(r, col('time')).numFmt = '@';
    }

    help.columns = [{ header: 'Como preencher', key: 'text', width: 110 }];
    help.getRow(1).font = { bold: true, size: 14 };
    [
      'Uma linha por produto. Várias linhas com a mesma "Ref. pedido" e o mesmo "Canal" formam UMA encomenda.',
      'Zona e Produto: escolha sempre da lista (não escreva à mão). As listas vêm do sistema no momento em que descarrega o template.',
      'O preço dos produtos e da entrega é calculado pelo sistema (catálogo com promoção + preço da zona). Não há colunas de preço.',
      'Email é opcional: sem email a encomenda é criada mas não é enviada fatura ao cliente.',
      'Entrega agendada: preencha "agendada", a data (AAAA-MM-DD) e a hora (HH:MM).',
      'As encomendas são criadas como "pending" para a equipa confirmar. Reimportar a mesma Ref. + Canal é recusado.',
      `Máximo ${MAX_ROWS} linhas por ficheiro. Campos com * são obrigatórios.`,
      '',
      'Exemplo (2 produtos na mesma encomenda):',
      'FB-0001 | Facebook | Ana Silva | 923000000 | | #81 · Samba › Zamba 2 | Rua 3, casa 12 | #121 · Sal fino | 2 | CASH | normal',
      'FB-0001 | Facebook | Ana Silva | 923000000 | | #81 · Samba › Zamba 2 | Rua 3, casa 12 | #107 · Caldo | 1 | CASH | normal',
    ].forEach((text) => help.addRow({ text }));
    wb.views = [{ activeTab: 0 }] as any;

    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `template-encomendas-marketplace-${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /** Lê a folha "Pedidos" (pelos títulos das colunas) e ignora linhas vazias */
  async readFile(file: File): Promise<ImportRow[]> {
    const wb = new Excel.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    const ws = wb.getWorksheet('Pedidos') || wb.worksheets[0];
    if (!ws) throw new Error('O ficheiro não tem a folha "Pedidos".');

    const headerIndex = new Map<keyof ImportRow, number>();
    ws.getRow(1).eachCell((cell: any, colNumber: number) => {
      const title = String(cell.value ?? '').replace('*', '').trim().toLowerCase();
      const c = COLUMNS.find((x) => x.header.toLowerCase() === title);
      if (c) headerIndex.set(c.key, colNumber);
    });
    const missing = COLUMNS.filter((c) => c.required && !headerIndex.has(c.key)).map((c) => c.header);
    if (missing.length) throw new Error(`Faltam colunas no ficheiro: ${missing.join(', ')}. Use o template.`);

    const rows: ImportRow[] = [];
    ws.eachRow({ includeEmpty: false }, (row: any, rowNumber: number) => {
      if (rowNumber === 1) return;
      const item: ImportRow = { row: rowNumber };
      let filled = false;
      headerIndex.forEach((col, key) => {
        const v = cellText(row.getCell(col).value, key);
        if (v) {
          (item as any)[key] = v;
          filled = true;
        }
      });
      if (filled) rows.push(item);
    });
    if (!rows.length) throw new Error('A folha "Pedidos" está vazia.');
    if (rows.length > MAX_ROWS) throw new Error(`O ficheiro tem ${rows.length} linhas; o máximo é ${MAX_ROWS}.`);
    return rows;
  }
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Valor de célula do exceljs → texto (datas, horas, fórmulas, rich text) */
function cellText(value: any, key: keyof ImportRow): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) {
    // exceljs devolve datas em UTC; horas puras vêm como 1899-12-30
    if (key === 'time') return `${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}`;
    return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
  }
  if (typeof value === 'object') {
    if ('result' in value) return cellText(value.result, key);
    if ('richText' in value) return value.richText.map((t: any) => t.text).join('').trim();
    if ('text' in value) return String(value.text).trim();
  }
  if (typeof value === 'number' && key === 'time' && value < 1) {
    const minutes = Math.round(value * 24 * 60);
    return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
  }
  return String(value).trim();
}
