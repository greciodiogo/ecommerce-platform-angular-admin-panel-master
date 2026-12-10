import { Component, Input, OnChanges, OnDestroy, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Store } from '@ngrx/store';
import { Subscription } from 'rxjs';
import { Product, Promotion } from 'src/app/core/api';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { ProductsActions, selectProductsList } from '../../store';
import * as PromotionsActions from '../../store/actions/promotions.actions';

/** Produtos da promoção: preços com desconto, adicionar (pesquisa) e tirar. */
@Component({
  selector: 'app-promotion-products',
  templateUrl: './promotion-products.component.html',
  styleUrls: ['./promotion-products.component.scss'],
})
export class PromotionProductsComponent implements OnInit, OnChanges, OnDestroy {
  @Input() promotion: Promotion | null = null;

  all: Product[] = [];
  query = '';
  filter = '';
  selected: Product[] = [];
  adding = false;
  private sub?: Subscription;

  constructor(private store: Store, private dialog: MatDialog, private snackBar: MatSnackBar) {}

  ngOnInit() {
    this.sub = this.store.select(selectProductsList).subscribe((p) => (this.all = p || []));
    if (!this.all.length) this.store.dispatch(ProductsActions.loadProducts({ filters: {} }));
  }

  ngOnChanges() {}

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  get products(): Product[] {
    const list = this.promotion?.products ?? [];
    const q = this.filter.trim().toLowerCase();
    return q ? list.filter((p) => [p.name, String(p.id), p.shop?.shopName].filter(Boolean).join(' ').toLowerCase().includes(q)) : list;
  }

  get matches(): Product[] {
    const q = this.query.trim().toLowerCase();
    if (q.length < 2) return [];
    const inPromo = new Set((this.promotion?.products ?? []).map((p) => p.id));
    const chosen = new Set(this.selected.map((p) => p.id));
    return this.all
      .filter((p) => !inPromo.has(p.id) && !chosen.has(p.id))
      .filter((p) => [p.name, String(p.id), p.shop?.shopName].filter(Boolean).join(' ').toLowerCase().includes(q))
      .slice(0, 8);
  }

  promoPrice(p: Product): number {
    const d = Number(this.promotion?.discount ?? 0) / 100;
    return Math.round(p.price * (1 - d));
  }

  saving(p: Product): number {
    return p.price - this.promoPrice(p);
  }

  pick(p: Product) {
    this.selected = [...this.selected, p];
    this.query = '';
  }

  unpick(p: Product) {
    this.selected = this.selected.filter((x) => x.id !== p.id);
  }

  /** Adiciona um a um (como antes), para não haver pedidos em corrida no servidor. */
  addSelected() {
    if (!this.promotion || !this.selected.length) return;
    const ids = this.selected.map((p) => p.id);
    const promotionId = this.promotion.id;
    this.adding = true;
    ids.forEach((productId, i) =>
      setTimeout(() => {
        this.store.dispatch(PromotionsActions.addPromotionProduct({ promotionId, productId }));
        if (i === ids.length - 1) {
          this.adding = false;
          this.snackBar.open(`${ids.length} produto(s) adicionado(s) à promoção`, '', { duration: 2500 });
        }
      }, i * 500),
    );
    this.selected = [];
  }

  remove(p: Product) {
    if (!this.promotion) return;
    this.dialog
      .open(ConfirmDialogComponent, {
        data: { title: 'Tirar da promoção', message: `Tirar «${p.name}» da promoção? O produto volta ao preço normal.`, confirmButton: 'Tirar' },
      })
      .afterClosed()
      .subscribe((ok) => {
        if (ok && this.promotion) {
          this.store.dispatch(PromotionsActions.removePromotionProduct({ promotionId: this.promotion.id, productId: p.id }));
        }
      });
  }
}
