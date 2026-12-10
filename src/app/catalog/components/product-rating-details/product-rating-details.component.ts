import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ProductRating } from '../../../core/api';
import { Store } from '@ngrx/store';
import { ProductRatingsActions } from '../../store';

@Component({
  selector: 'app-product-rating-details',
  templateUrl: './product-rating-details.component.html',
  styleUrls: ['./product-rating-details.component.scss'],
})
export class ProductRatingDetailsComponent {
  @Input() rating!: ProductRating;
  @Input() productId!: number;

  @Output() cancel = new EventEmitter<void>();

  constructor(private store: Store, private dialog: MatDialog) {}

  delete() {
    this.dialog
      .open(ConfirmDialogComponent, {
        data: { title: 'Eliminar avaliação', message: 'Eliminar esta avaliação do cliente? Esta ação não se pode desfazer.', confirmButton: 'Eliminar' },
      })
      .afterClosed()
      .subscribe((ok) => {
        if (ok) {
          this.store.dispatch(
            ProductRatingsActions.deleteProductRating({
              productId: this.productId,
              id: this.rating.id,
            }),
          );
        }
      });
  }
}
