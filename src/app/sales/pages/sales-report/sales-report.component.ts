import { shopErrorMessage } from 'src/app/my-shop/my-shop.service';
import { AfterViewInit, Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { Subject, Subscription, debounceTime, firstValueFrom } from 'rxjs';
import * as moment from 'moment';
import { ShopkeepersalesApiService } from 'src/app/core/api/api/shopkeepersales-api.service';
import { ExportExcelService } from 'src/app/settings/services/export-excel.service';
import { orderStatus } from 'src/app/shared/ui/order-labels';

interface SaleRow {
  order_number: string;
  productId: number;
  productName: string;
  quantity: number;
  date: string;
  status: string;
  /** O que a loja recebe (preço de compra × quantidade) */
  value: number;
}

/** Relatório de vendas do parceiro (lojista): produtos da sua loja vendidos por encomenda */
@Component({
  selector: 'app-sales-report',
  templateUrl: './sales-report.component.html',
  styleUrls: ['./sales-report.component.scss'],
})
export class SalesReportComponent implements OnInit, AfterViewInit, OnDestroy {
  readonly columns = ['date', 'order_number', 'status', 'product', 'quantity', 'value'];
  dataSource = new MatTableDataSource<SaleRow>([]);
  rows: SaleRow[] = [];
  loading = false;
  error = '';

  search = '';
  range: 'month' | 'last30' | 'year' | 'custom' = 'month';
  startDate = moment().startOf('month').format('YYYY-MM-DD');
  endDate = moment().format('YYYY-MM-DD');

  kpis = { orders: 0, units: 0, products: 0, value: 0 };

  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  private search$ = new Subject<void>();
  private sub?: Subscription;

  constructor(private salesApi: ShopkeepersalesApiService, private exportExcelService: ExportExcelService) {
    this.dataSource.filterPredicate = (r, f) =>
      r.order_number?.toLowerCase().includes(f) || r.productName?.toLowerCase().includes(f) || String(r.productId) === f;
  }

  ngOnInit() {
    this.sub = this.search$.pipe(debounceTime(200)).subscribe(() => this.applySearch());
    void this.load();
  }

  ngAfterViewInit() {
    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  /** Atalhos de período */
  setRange(kind: 'month' | 'last30' | 'year') {
    this.range = kind;
    const now = moment();
    this.endDate = now.format('YYYY-MM-DD');
    this.startDate =
      kind === 'month'
        ? now.clone().startOf('month').format('YYYY-MM-DD')
        : kind === 'year'
        ? now.clone().startOf('year').format('YYYY-MM-DD')
        : now.clone().subtract(29, 'days').format('YYYY-MM-DD');
    void this.load();
  }

  async load() {
    this.loading = true;
    this.error = '';
    try {
      const sales = await firstValueFrom(
        this.salesApi.findMySales(undefined, undefined, undefined, this.startDate || undefined, this.endDate || undefined),
      );
      const rows: SaleRow[] = [];
      for (const sale of sales || []) {
        for (const p of (sale as any).products || []) {
          rows.push({
            order_number: sale.order_number,
            productId: p.product?.id,
            productName: p.product?.name || '—',
            quantity: Number(p.quantity || 0),
            date: sale.created as any,
            status: (sale as any).status || '',
            value: Number(p.purchasePrice ?? 0) * Number(p.quantity || 0),
          });
        }
      }
      rows.sort((a, b) => +new Date(b.date) - +new Date(a.date));
      this.rows = rows;
      this.dataSource.data = rows;
      this.applySearch();
    } catch (e: any) {
      this.rows = [];
      this.dataSource.data = [];
      this.error =
        shopErrorMessage(e, 'Não foi possível carregar as vendas.');
    } finally {
      this.loading = false;
    }
  }

  status(s: string) {
    return orderStatus(s);
  }

  onDateChange() {
    this.range = 'custom';
    void this.load();
  }

  onSearch() {
    this.search$.next();
  }

  private applySearch() {
    this.dataSource.filter = this.search.trim().toLowerCase();
    const visible = this.dataSource.filteredData;
    this.kpis = {
      orders: new Set(visible.map((r) => r.order_number)).size,
      units: visible.reduce((a, r) => a + r.quantity, 0),
      products: new Set(visible.map((r) => r.productId)).size,
      value: visible.reduce((a, r) => a + (r.value || 0), 0),
    };
    this.paginator?.firstPage();
  }

  exportAsExcel() {
    const data = this.dataSource.filteredData.map((r) => ({
      ...r,
      date: moment(r.date).format('DD/MM/YYYY HH:mm'),
      status: orderStatus(r.status).label,
    }));
    const keys = [
      { key: 'date', width: 20 },
      { key: 'order_number', width: 20 },
      { key: 'productId', width: 12 },
      { key: 'productName', width: 40 },
      { key: 'status', width: 16 },
      { key: 'quantity', width: 12 },
      { key: 'value', width: 16 },
    ];
    const cols = ['Data', 'Encomenda', 'ID do produto', 'Produto', 'Estado', 'Quantidade', 'A receber (Kz)'];
    const title = `Relatório de vendas (${moment(this.startDate).format('DD/MM/YYYY')} a ${moment(this.endDate).format('DD/MM/YYYY')})`;
    const nameFile = 'Relatório de vendas [' + moment().format('DD-MM-YYYY_HH-mm') + ']';
    this.exportExcelService.excels(data, nameFile, keys, cols, title, 5, 7, 20, 3, [1], false, []);
  }
}
