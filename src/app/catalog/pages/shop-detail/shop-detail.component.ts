import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Actions, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { take } from 'rxjs';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { Shop } from '../../../core/api';
import { ShopsActions } from '../../store';

/** Formulário "Dados da loja" (editar e eliminar). */
@Component({
  selector: 'app-shop-detail',
  templateUrl: './shop-detail.component.html',
  styleUrls: ['./shop-detail.component.scss'],
})
export class ShopDetailComponent implements OnChanges {
  @Input() shop!: Shop;
  @Output() cancel = new EventEmitter<void>();

  editForm = new FormGroup({
    shopName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(4)] }),
    nif: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    alvara: new FormControl('', { nonNullable: true }),
    contactPhone: new FormControl('', { nonNullable: true }),
    address: new FormControl('', { nonNullable: true }),
  });

  constructor(
    private store: Store,
    private snackBar: MatSnackBar,
    private dialog: MatDialog,
    private actions$: Actions,
    private router: Router,
  ) {}

  ngOnChanges() {
    if (this.shop) this.resetValues();
  }

  invalid(name: string): boolean {
    const c = this.editForm.get(name)!;
    return c.invalid && (c.touched || c.dirty);
  }

  resetValues() {
    this.editForm.reset({
      shopName: this.shop.shopName ?? '',
      nif: this.shop.nif ?? '',
      alvara: this.shop.alvara ?? '',
      contactPhone: this.shop.contactPhone ?? '',
      address: this.shop.address ?? '',
    });
  }

  save() {
    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }
    this.actions$.pipe(ofType(ShopsActions.updateShopSuccess, ShopsActions.updateShopFailure), take(1)).subscribe((a) => {
      const ok = a.type === ShopsActions.updateShopSuccess.type;
      this.snackBar.open(ok ? 'Dados da loja guardados' : 'Não foi possível guardar', '', { duration: 2500 });
      if (ok) {
        this.editForm.markAsPristine();
        this.store.dispatch(ShopsActions.loadShopById({ id: this.shop.id }));
      }
    });
    const v = this.editForm.getRawValue();
    this.store.dispatch(ShopsActions.updateShop({ id: this.shop.id, data: v }));
  }

  delete() {
    this.dialog
      .open(ConfirmDialogComponent, {
        data: {
          title: 'Eliminar loja',
          message: `Eliminar a loja «${this.shop.shopName}»? Os produtos ficam sem loja e as vendas de balcão registadas nesta loja são apagadas. Se a loja tiver encomendas, a eliminação é recusada. Não se pode desfazer.`,
          confirmButton: 'Eliminar loja',
        },
      })
      .afterClosed()
      .subscribe((ok) => {
        if (ok) {
          this.actions$.pipe(ofType(ShopsActions.deleteShopSuccess, ShopsActions.deleteShopFailure), take(1)).subscribe((a) => {
            if (a.type === ShopsActions.deleteShopSuccess.type) {
              this.snackBar.open('Loja eliminada', '', { duration: 2000 });
              this.router.navigate(['/catalog/shops']);
            } else {
              this.snackBar.open('Não foi possível eliminar a loja (por exemplo, se tiver encomendas associadas).', '', { duration: 4000 });
            }
          });
          this.store.dispatch(ShopsActions.deleteShop({ id: this.shop.id }));
        }
      });
  }
}
