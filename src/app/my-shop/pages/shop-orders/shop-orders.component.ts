import { Component, OnInit } from '@angular/core';
import { orderStatus } from '../../../shared/ui/order-labels';
import { MyShopService, ShopOrder } from '../../my-shop.service';

type Tab = 'to_prepare' | 'delivered' | 'all';

/** A. Encomendas com produtos da loja: o que separar, sem dados do cliente */
@Component({
  selector: 'app-shop-orders',
  templateUrl: './shop-orders.component.html',
  styleUrls: ['./shop-orders.component.scss'],
})
export class ShopOrdersComponent implements OnInit {
  tab: Tab = 'to_prepare';
  orders: ShopOrder[] = [];
  loading = false;
  error = '';
  expanded = new Set<number>();

  constructor(private api: MyShopService) {}

  ngOnInit() {
    this.load();
  }

  setTab(t: Tab) {
    this.tab = t;
    this.load();
  }

  load() {
    this.loading = true;
    this.error = '';
    const status = this.tab === 'all' ? undefined : this.tab;
    this.api.orders({ status }).subscribe({
      next: (list) => {
        this.orders = list;
        this.loading = false;
        // a preparar: abre logo o detalhe (é o que interessa ver)
        this.expanded = new Set(this.tab === 'to_prepare' ? list.map((o) => o.id) : []);
      },
      error: (e) => {
        this.orders = [];
        this.loading = false;
        this.error = e?.status === 404 ? 'A sua conta ainda não está associada a uma loja.' : 'Não foi possível carregar as encomendas.';
      },
    });
  }

  toggle(o: ShopOrder) {
    this.expanded.has(o.id) ? this.expanded.delete(o.id) : this.expanded.add(o.id);
  }

  status(s: string) {
    return orderStatus(s);
  }

  get totalUnits() {
    return this.orders.reduce((a, o) => a + o.units, 0);
  }
}
