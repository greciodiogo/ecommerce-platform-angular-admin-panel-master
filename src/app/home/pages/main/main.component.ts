import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { Store } from '@ngrx/store';
import { combineLatest, Subscription } from 'rxjs';
import { filter, startWith, switchMap, take } from 'rxjs/operators';
import { MyShopService, MyShopSummary, shopErrorMessage } from 'src/app/my-shop/my-shop.service';
import { orderStatus } from 'src/app/shared/ui/order-labels';
import { ProductsActions, selectProductsList, selectShopsList, ShopsActions } from 'src/app/catalog/store';
import { selectUsername, selectUserRole } from 'src/app/core/auth/store';
import {
  DashboardActions,
  OrdersActions,
  selectDashboardItems,
  selectOrdersListWithItems,
  selectOrderStatusDistribution,
  selectOrdersByPeriod,
} from 'src/app/sales/store';
import { FnService } from 'src/app/services/fn.helper.service';
import { currentSeason } from 'src/app/shared/season/season';

type Period = 'weekly' | 'monthly' | 'yearly';

/** Cor fixa por estado (o significado não muda com a ordem): cancelada nunca a verde */
const STATUS_COLORS: Record<string, string> = {
  pending: '#e0a800',
  awaiting_payment: '#f76707',
  confirmed: '#206bc4',
  open: '#7048e8',
  delivered: '#2fb344',
  cancelled: '#98a2b3',
  failed: '#d63939',
  refunded: '#667085',
};

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pendente',
  awaiting_payment: 'Aguarda pagamento',
  failed: 'Falhou',
  confirmed: 'Confirmada',
  open: 'Em aberto',
  cancelled: 'Cancelada',
  delivered: 'Entregue',
  refunded: 'Reembolsada',
};

@Component({
  selector: 'app-index',
  templateUrl: './main.component.html',
  styleUrls: ['./main.component.css'],
})
export class MainComponent implements OnInit, OnDestroy {
  periodControl = new FormControl<Period>('weekly', { nonNullable: true });
  readonly periods: { value: Period; label: string }[] = [
    { value: 'weekly', label: 'Semana' },
    { value: 'monthly', label: 'Mês' },
    { value: 'yearly', label: 'Ano' },
  ];

  dashboard$ = this.store.select(selectDashboardItems);
  orders$ = this.store.select(selectOrdersListWithItems);
  products$ = this.store.select(selectProductsList);
  shops$ = this.store.select(selectShopsList);
  role$ = this.store.select(selectUserRole);
  username$ = this.store.select(selectUsername);
  orderStatusDistribution$ = this.store.select(selectOrderStatusDistribution);

  orderStatusColors: string[] = [];
  orderStatusSeries: number[] = [];
  orderStatusLabels: string[] = [];
  barChartSeries: number[] = [];
  barChartLabels: string[] = [];
  hasOrdersInPeriod = false;

  /** Indicadores do perfil sales (calculados a partir dos produtos). */
  dashboard = {
    totalProductsInStock: 0,
    totalProductsValue: 0,
    totalActiveProducts: 0,
  };

  summary = {
    confirmedToday: 0,
    confirmedOrderWeek: 0,
    completedDeliveriesWeek: 0,
    newUsers: 0,
    totalSales: 0,
    lowStockProductsCount: 0,
  };

  totals = { shops: 0, products: 0, orders: 0 };

  private subscriptions: Subscription[] = [];

  /** Dashboard da loja (perfil sales) */
  shopSummary: MyShopSummary | null = null;
  shopError = '';

  constructor(
    public configService: FnService,
    private store: Store,
    private cdr: ChangeDetectorRef,
    private myShop: MyShopService,
  ) {}

  orderStatus(s: string) {
    return orderStatus(s);
  }

  private loadShopSummary() {
    this.myShop.summary().subscribe({
      next: (s) => {
        this.shopSummary = s;
        this.cdr.detectChanges();
      },
      error: (e) => {
        this.shopError = shopErrorMessage(e, 'Não foi possível carregar o resumo da loja.');
        this.cdr.detectChanges();
      },
    });
  }

  get periodLabel(): string {
    return { weekly: 'esta semana', monthly: 'este mês', yearly: 'este ano' }[this.periodControl.value];
  }

  /** época festiva (liga/desliga sozinha pela data) */
  readonly season = currentSeason();

  get greeting(): string {
    const h = new Date().getHours();
    return h < 12 ? 'Bom dia' : h < 19 ? 'Boa tarde' : 'Boa noite';
  }

  setPeriod(p: Period) {
    this.periodControl.setValue(p);
  }

  ngOnInit() {
    this.subscriptions.push(
      this.role$.pipe(filter(Boolean), take(1)).subscribe((role) => {
        if (role === 'sales') this.loadShopSummary();
      }),
    );
    this.store.dispatch(ProductsActions.loadProducts({}));
    this.store.dispatch(OrdersActions.loadOrders({}));
    this.store.dispatch(DashboardActions.loadDashboard({ period: this.periodControl.value }));
    this.store.dispatch(ShopsActions.loadShops());

    this.subscriptions.push(
      this.periodControl.valueChanges.subscribe((period) => {
        this.store.dispatch(DashboardActions.loadDashboard({ period }));
      }),
    );

    const period$ = this.periodControl.valueChanges.pipe(startWith(this.periodControl.value));
    const ordersInPeriod$ = period$.pipe(switchMap((p) => this.store.select(selectOrdersByPeriod(p))));

    this.subscriptions.push(
      combineLatest([this.shops$, this.products$, this.orders$, this.dashboard$, this.orderStatusDistribution$, ordersInPeriod$]).subscribe(
        ([shops, products, orders, dashboard, statusDistribution, filteredOrders]) => {
          this.totals = { shops: shops?.length || 0, products: products?.length || 0, orders: orders?.length || 0 };
          this.summary = {
            confirmedToday: dashboard?.confirmedToday ?? 0,
            confirmedOrderWeek: dashboard?.confirmedOrderWeek ?? 0,
            completedDeliveriesWeek: dashboard?.completedDeliveriesWeek ?? 0,
            newUsers: dashboard?.newUsers ?? 0,
            totalSales: dashboard?.totalSales ?? 0,
            lowStockProductsCount: dashboard?.lowStockProductsCount ?? 0,
          };

          const statusKeys = Object.keys(statusDistribution || {});
          this.orderStatusLabels = statusKeys.map((k) => STATUS_LABELS[k] || k);
          this.orderStatusSeries = statusKeys.map((k) => statusDistribution[k]);
          this.orderStatusColors = statusKeys.map((k) => STATUS_COLORS[k] || '#667085');

          this.buildBarChart(filteredOrders || []);
          this.cdr.detectChanges();
        },
      ),
    );

    this.subscriptions.push(
      this.products$.subscribe((products) => {
        const list = products || [];
        this.dashboard = {
          totalProductsInStock: list.reduce((acc, p) => acc + (p.stock ?? 0), 0),
          totalProductsValue: list.reduce((acc, p) => acc + (p.stock ?? 0) * (p.price ?? 0), 0),
          totalActiveProducts: list.filter((p) => p.visible === true).length,
        };
      }),
    );
  }

  private buildBarChart(filteredOrders: { created: string | Date }[]) {
    const period = this.periodControl.value;
    let labels: string[];
    let bucket: (d: Date) => string;
    if (period === 'weekly') {
      labels = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
      bucket = (d) => labels[d.getDay() === 0 ? 6 : d.getDay() - 1];
    } else if (period === 'monthly') {
      labels = Array.from({ length: 31 }, (_, i) => (i + 1).toString());
      bucket = (d) => d.getDate().toString();
    } else {
      labels = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      bucket = (d) => labels[d.getMonth()];
    }
    const counts: Record<string, number> = Object.fromEntries(labels.map((l) => [l, 0]));
    filteredOrders.forEach((o) => counts[bucket(new Date(o.created))]++);
    this.hasOrdersInPeriod = filteredOrders.length > 0;
    this.barChartLabels = labels;
    this.barChartSeries = labels.map((l) => counts[l]);
  }

  ngOnDestroy() {
    this.subscriptions.forEach((s) => s.unsubscribe());
  }
}
