import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Store } from '@ngrx/store';
import { Subscription } from 'rxjs';
import { Category, Product } from 'src/app/core/api';
import { CategoriesActions, ProductsActions, selectProductsList } from '../../store';

/** Escolher produtos (pesquisa com fotos) e adicioná-los a uma categoria. */
@Component({
  selector: 'app-categories-products-add-form',
  templateUrl: './categories-products-add-form.component.html',
  styleUrls: ['./categories-products-add-form.component.scss'],
})
export class CategoriesProductsAddFormComponent implements OnInit, OnDestroy {
  @Input() category: Category | null = null;
  /** IDs já na categoria (para não sugerir repetidos). */
  @Input() existingIds: number[] = [];

  all: Product[] = [];
  query = '';
  selected: Product[] = [];
  private sub?: Subscription;

  constructor(private store: Store, private snackBar: MatSnackBar) {}

  ngOnInit() {
    this.sub = this.store.select(selectProductsList).subscribe((p) => (this.all = p || []));
    if (!this.all.length) this.store.dispatch(ProductsActions.loadProducts({ filters: {} }));
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  /** Até 8 sugestões que ainda não estão na categoria nem escolhidas. */
  get matches(): Product[] {
    const q = this.query.trim().toLowerCase();
    if (q.length < 2) return [];
    const inCat = new Set([...(this.category?.products ?? []).map((p) => p.id), ...this.existingIds]);
    const chosen = new Set(this.selected.map((p) => p.id));
    return this.all
      .filter((p) => !inCat.has(p.id) && !chosen.has(p.id))
      .filter((p) => [p.name, String(p.id), p.shop?.shopName].filter(Boolean).join(' ').toLowerCase().includes(q))
      .slice(0, 8);
  }

  pick(p: Product) {
    this.selected = [...this.selected, p];
    this.query = '';
  }

  unpick(p: Product) {
    this.selected = this.selected.filter((x) => x.id !== p.id);
  }

  add() {
    if (!this.category || !this.selected.length) return;
    for (const p of this.selected) {
      this.store.dispatch(CategoriesActions.addCategoryProduct({ categoryId: this.category.id, productId: p.id }));
    }
    this.snackBar.open(`${this.selected.length} produto(s) adicionado(s)`, '', { duration: 2500 });
    this.selected = [];
  }
}
