import { Component, Input, OnInit } from '@angular/core';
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
export class CategoryProductsComponent implements OnInit {
  @Input() category: Category | null = null;
  search = '';

  constructor(private store: Store, private dialog: MatDialog) {}

  ngOnInit(): void {
    if (this.category) {
      this.store.dispatch(CategoriesActions.getCategoryProducts({ id: this.category.id }));
    }
  }

  get products(): Product[] {
    const list = this.category?.products ?? [];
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
