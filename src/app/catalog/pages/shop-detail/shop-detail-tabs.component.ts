import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import { Product, Shop } from 'src/app/core/api';
import { ProductsActions, selectProductsByShop, selectShopDetails, ShopsActions } from '../../store';

@Component({
  selector: 'app-shop-detail-tabs',
  templateUrl: './shop-detail-tabs.component.html',
  styleUrls: ['./shop-detail-tabs.component.scss'],
})
export class ShopDetailTabsComponent implements OnInit {
  shopId: number | null = null;
  shop$: Observable<Shop | null>;
  products$: Observable<Product[]>;

  constructor(private route: ActivatedRoute, private store: Store) {
    const idParam = this.route.snapshot.paramMap.get('id');
    this.shopId = idParam ? +idParam : null;
    this.shop$ = this.store.select(selectShopDetails);
    this.products$ = this.store.select(selectProductsByShop(this.shopId ?? 0));
  }

  ngOnInit(): void {
    if (this.shopId !== null) {
      this.store.dispatch(ShopsActions.loadShopById({ id: this.shopId }));
      this.store.dispatch(ProductsActions.loadProductsByShopId({ shopId: this.shopId }));
    }
  }

  reloadProducts() {
    if (this.shopId !== null) this.store.dispatch(ProductsActions.loadProductsByShopId({ shopId: this.shopId }));
  }

  stats(products: Product[] | null) {
    const list = products || [];
    return {
      total: list.length,
      visible: list.filter((p) => p.visible).length,
      noStock: list.filter((p) => (p.stock ?? 0) <= 0).length,
      value: list.reduce((a, p) => a + (p.stock ?? 0) * (p.price ?? 0), 0),
    };
  }
}
