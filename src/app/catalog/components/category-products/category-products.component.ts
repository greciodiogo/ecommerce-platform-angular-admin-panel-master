import { Component, Input, OnChanges, OnDestroy, SimpleChanges } from '@angular/core';
import { Actions, ofType } from '@ngrx/effects';
import { Subscription } from 'rxjs';
import { CategoriesApiService } from 'src/app/core/api';
import { MatDialog } from '@angular/material/dialog';
import { Store } from '@ngrx/store';
import { Category, Product } from 'src/app/core/api';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { CategoriesActions } from '../../store';

/** Produtos de uma categoria (usado em Tendências e no detalhe da categoria). */
@Component({
  selector: 'app-category-products',
  templateUrl: './category-products.component.html',
  styleUrls: ['./category-products.component.scss'],
})
export class CategoryProductsComponent implements OnChanges, OnDestroy {
  @Input() category: Category | null = null;
  search = '';
  /**
   * Lista própria, carregada direto da API. Antes dependia do store das categorias,
   * que a apagava quando a lista de categorias era recarregada (aparecia 0 ao acaso).
   */
  items: Product[] = [];
  loading = true;
  private loadedId: number | null = null;
  private sub: Subscription;

  constructor(private store: Store, private dialog: MatDialog, private api: CategoriesApiService, actions$: Actions) {
    // Mantém a lista em dia quando se adiciona ou tira um produto
    this.sub = actions$
      .pipe(ofType(CategoriesActions.addCategoryProductSuccess, CategoriesActions.deleteCategoryProductSuccess))
      .subscribe((a: any) => {
        if (a.categoryId !== this.loadedId) return;
        if (a.type === CategoriesActions.addCategoryProductSuccess.type) {
          if (!this.items.some((p) => p.id === a.product.id)) this.items = [...this.items, a.product];
        } else {
          this.items = this.items.filter((p) => p.id !== a.productId);
        }
      });
  }

  ngOnChanges(changes: SimpleChanges): void {
    const id = this.category?.id ?? null;
    if (changes['category'] && id && id !== this.loadedId) {
      this.loadedId = id;
      this.loading = true;
      this.api.getCategoryProducts(id).subscribe({
        next: (products) => {
          this.items = products || [];
          this.loading = false;
        },
        error: () => (this.loading = false),
      });
    }
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  get itemIds(): number[] {
    return this.items.map((p) => p.id);
  }

  get products(): Product[] {
    const list = this.items;
    const q = this.search.trim().toLowerCase();
    return q ? list.filter((p) => (p.name || '').toLowerCase().includes(q)) : list;
  }

  deleteProduct(p: Product) {
    if (!this.category) return;
    this.dialog
      .open(ConfirmDialogComponent, {
        data: { title: 'Tirar produto', message: `Tirar «${p.name}» de «${this.category.name}»? O produto não é apagado.`, confirmButton: 'Tirar' },
      })
      .afterClosed()
      .subscribe((ok) => {
        if (ok && this.category) {
          this.store.dispatch(CategoriesActions.deleteCategoryProduct({ categoryId: this.category.id, productId: p.id }));
        }
      });
  }
}
