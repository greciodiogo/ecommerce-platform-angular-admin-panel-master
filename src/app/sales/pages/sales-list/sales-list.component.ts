import { AfterViewInit, Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { Subscription } from 'rxjs';
import { ProductsActions } from '../../../catalog/store';
import { Order } from '../../../core/api';
import { OrdersActions, selectSalesListWithItems, selectSalesLoaded } from '../../store';

type Sale = Order & { itemsCount: number; itemsTotal: number };

@Component({
  selector: 'app-sales-list',
  templateUrl: './sales-list.component.html',
  styleUrls: ['./sales-list.component.scss'],
})
export class SalesListComponent implements OnInit, AfterViewInit, OnDestroy {
  sales$ = this.store.select(selectSalesListWithItems);
  loaded$ = this.store.select(selectSalesLoaded);
  dataSource = new MatTableDataSource<Sale>();
  private subscription?: Subscription;

  readonly columns = ['expand', 'id', 'updated', 'customer', 'itemsCount', 'delivery', 'payment', 'status', 'total'];

  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  search = '';
  delivery = '';
  payment = '';
  deliveryOptions: string[] = [];
  paymentOptions: string[] = [];
  expandedId: number | null = null;
  kpis = { count: 0, total: 0, avg: 0, items: 0 };

  constructor(private store: Store, private router: Router) {}

  ngOnInit() {
    this.store.dispatch(ProductsActions.loadProducts({}));
    this.dataSource.filterPredicate = (s, f) => {
      const { q, d, p } = JSON.parse(f) as { q: string; d: string; p: string };
      if (d && s.delivery?.method?.name !== d) return false;
      if (p && s.payment?.method?.name !== p) return false;
      if (!q) return true;
      return [String(s.id), s.order_number, s.fullName, s.contactPhone, s.contactEmail].filter(Boolean).join(' ').toLowerCase().includes(q);
    };
    this.dataSource.sortingDataAccessor = (s, col) => {
      switch (col) {
        case 'total': return this.total(s);
        case 'updated': return new Date(s.updated).getTime();
        case 'customer': return (s.fullName || '').toLowerCase();
        case 'delivery': return s.delivery?.method?.name || '';
        case 'payment': return s.payment?.method?.name || '';
        default: return (s as any)[col] ?? '';
      }
    };
  }

  ngAfterViewInit() {
    this.subscription = this.sales$.subscribe((sales) => {
      this.dataSource.data = sales;
      this.deliveryOptions = [...new Set(sales.map((s) => s.delivery?.method?.name).filter(Boolean))] as string[];
      this.paymentOptions = [...new Set(sales.map((s) => s.payment?.method?.name).filter(Boolean))] as string[];
      this.computeKpis();
    });
    this.store.dispatch(OrdersActions.loadSales());
    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;
  }

  ngOnDestroy() {
    this.subscription?.unsubscribe();
  }

  total(s: Sale): number {
    return s.itemsTotal + (s.delivery?.price || 0) + (s.payment?.method?.price || 0);
  }

  applyFilter() {
    this.dataSource.filter = JSON.stringify({ q: this.search.trim().toLowerCase(), d: this.delivery, p: this.payment });
    this.expandedId = null;
    this.paginator?.firstPage();
    this.computeKpis();
  }

  private computeKpis() {
    const list = this.dataSource.filter ? this.dataSource.filteredData : this.dataSource.data;
    const total = list.reduce((a, s) => a + this.total(s), 0);
    this.kpis = {
      count: list.length,
      total,
      avg: list.length ? total / list.length : 0,
      items: list.reduce((a, s) => a + (s.itemsCount || 0), 0),
    };
  }

  toggle(s: Sale, e?: Event) {
    e?.stopPropagation();
    this.expandedId = this.expandedId === s.id ? null : s.id;
  }

  open(s: Sale, e?: Event) {
    e?.stopPropagation();
    this.router.navigate(['/sales/orders', s.id]);
  }
}
