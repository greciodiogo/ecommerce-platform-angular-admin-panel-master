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
import { NIF_PATTERN, PHONE_PATTERN, shopApiError } from '../create-shop-form/create-shop-form.component';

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
    shopName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(4), Validators.maxLength(60)] }),
    nif: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(13), Validators.pattern(NIF_PATTERN)] }),
    alvara: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(30)] }),
    /** Só os 9 dígitos; o prefixo +244 é fixo. */
    contactPhone: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(PHONE_PATTERN)] }),
    address: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(25)] }),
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

  onPhoneInput(input: HTMLInputElement) {
    let d = input.value.replace(/\D/g, '');
    if (d.startsWith('244') && d.length > 9) d = d.slice(3);
    d = d.slice(0, 9);
    if (d !== input.value) input.value = d;
    this.editForm.controls.contactPhone.setValue(d);
    this.editForm.controls.contactPhone.markAsDirty();
  }

  resetValues() {
    this.editForm.reset({
      shopName: this.shop.shopName ?? '',
      nif: this.shop.nif ?? '',
      alvara: this.shop.alvara ?? '',
      contactPhone: (this.shop.contactPhone ?? '').replace(/\D/g, '').replace(/^244(?=\d{9}$)/, ''),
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
      this.snackBar.open(ok ? 'Dados da loja guardados' : shopApiError((a as any).error), '', { duration: 4000 });
      if (ok) {
        this.editForm.markAsPristine();
        this.store.dispatch(ShopsActions.loadShopById({ id: this.shop.id }));
      }
    });
    const v = this.editForm.getRawValue();
    this.store.dispatch(ShopsActions.updateShop({ id: this.shop.id, data: { ...v, contactPhone: '+244' + v.contactPhone } }));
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
