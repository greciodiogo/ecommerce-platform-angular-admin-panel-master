import { isUnpaidOnlineCheckout } from '../shared/ui/order-labels';
import { Injectable } from '@angular/core';
import { forkJoin, Observable, of } from 'rxjs';
import { catchError, map, shareReplay } from 'rxjs/operators';
import { OrdersApiService, ProductsApiService } from '../core/api';
import { CustomersOverviewService, CustomerSummary } from '../customers/services/customers-overview.service';

export interface ReportData {
  orders: any[];
  products: any[];
  customers: CustomerSummary[];
  customersFull: boolean;
  loadedAt: Date;
}

/**
 * Carrega uma vez as encomendas (com itens, produto, loja, entrega e pagamento), os produtos e os clientes.
 * Com o volume atual (~centenas de encomendas) os cálculos fazem-se no admin; quando crescer, passa a um endpoint no Nest.
 */
@Injectable({ providedIn: 'root' })
export class ReportDataService {
  private cache$?: Observable<ReportData>;

  constructor(private orders: OrdersApiService, private products: ProductsApiService, private customers: CustomersOverviewService) {}

  load(force = false): Observable<ReportData> {
    if (!this.cache$ || force) {
      this.cache$ = forkJoin({
        orders: this.orders.getOrders(),
        products: this.products.getProducts().pipe(catchError(() => of([]))),
        customers: this.customers.list().pipe(catchError(() => of({ data: [] as CustomerSummary[], full: false }))),
      }).pipe(
        map((r) => ({
          // Checkouts online nunca pagos (à espera ou expirados) não são vendas nem cancelamentos
          orders: [...(r.orders as any[])].filter((o) => !isUnpaidOnlineCheckout(o)).sort((a, b) => +new Date(a.created) - +new Date(b.created)),
          products: r.products as any[],
          customers: r.customers.data,
          customersFull: r.customers.full,
          loadedAt: new Date(),
        })),
        shareReplay(1),
      );
    }
    return this.cache$;
  }
}
