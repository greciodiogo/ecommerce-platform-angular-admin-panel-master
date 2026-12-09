import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { combineLatest, Subscription } from 'rxjs';
import { Shop } from 'src/app/core/api';
import { ProductsActions, selectProductsList, selectShopsList, ShopsActions } from '../../store';
import { CreateShopFormComponent } from '../create-shop-form/create-shop-form.component';

@Component({
  selector: 'app-shops-cards-page',
  templateUrl: './shops-cards-page.component.html',
  styleUrls: ['./shops-cards-page.component.scss'],
})
export class ShopsCardsPageComponent implements OnInit, OnDestroy {
  shops: Shop[] = [];
  filtered: Shop[] = [];
  search = '';
  loaded = false;
  /** Nº de produtos por loja (products.shopId); shop.products são outra coisa (shop_items). */
  private counts = new Map<number, number>();
  private sub?: Subscription;

  constructor(private dialog: MatDialog, private store: Store, private router: Router) {}

  ngOnInit(): void {
    this.sub = combineLatest([this.store.select(selectShopsList), this.store.select(selectProductsList)]).subscribe(([shops, products]) => {
      const counts = new Map<number, number>();
      (products || []).forEach((p: any) => {
        const id = p.shop?.id ?? p.shopId;
        if (id) counts.set(id, (counts.get(id) || 0) + 1);
      });
      this.counts = counts;
      this.shops = [...(shops || [])].sort((a, b) => (a.shopName || '').localeCompare(b.shopName || ''));
      this.applySearch();
      if (shops?.length) this.loaded = true;
    });
    this.store.dispatch(ShopsActions.loadShops());
    this.store.dispatch(ProductsActions.loadProducts({ filters: {} }));
    setTimeout(() => (this.loaded = true), 6000);
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  applySearch() {
    const q = this.search.trim().toLowerCase();
    this.filtered = !q
      ? this.shops
      : this.shops.filter((s) => [s.shopName, s.address, s.contactPhone, s.nif].filter(Boolean).join(' ').toLowerCase().includes(q));
  }

  productsCount(s: Shop): number {
    return this.counts.get(s.id) ?? 0;
  }

  initials(s: Shop): string {
    return (s.shopName || '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((x) => x[0]?.toUpperCase())
      .join('');
  }

  openCreateShopDialog(): void {
    this.dialog.open(CreateShopFormComponent, { width: '640px', maxWidth: '95vw', autoFocus: true });
  }

  viewShop(shop: Shop): void {
    this.router.navigate(['/catalog/shops', shop.id]);
  }
}
