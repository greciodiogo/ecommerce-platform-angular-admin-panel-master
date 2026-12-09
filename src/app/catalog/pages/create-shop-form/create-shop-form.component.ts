import { Component, Optional } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Actions, ofType } from '@ngrx/effects';
import { take } from 'rxjs';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Store } from '@ngrx/store';
// import { UsersActions } from '../../store';
import { ShopCreateDto, ShopItemDto } from '../../../core/api';
// import { selectUsersError } from '../../store/selectors/status.selectors';
import { selectUsersError } from 'src/app/users/store/selectors/status.selectors';
import { ShopsActions } from '../../store';

@Component({
  selector: 'app-create-shop-form',
  templateUrl: './create-shop-form.component.html',
  styleUrls: ['./create-shop-form.component.scss'],
})
export class CreateShopFormComponent {
  addForm = new FormGroup({
    shopName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(4)],
    }),
    alvara: new FormControl('', {
      nonNullable: false,
      validators: [],
    }),
    nif: new FormControl('', {
      nonNullable: false,
      validators: [],
    }),
    contactPhone: new FormControl('', {
      nonNullable: false,
      validators: [],
    }),
    address: new FormControl('', {
      nonNullable: false,
      validators: [],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8)],
    }),
    products: new FormControl<ShopItemDto[]>([], {
      nonNullable: true,
    }),
  });

  showPassword = false;
  busy = false;
  error = '';

  constructor(
    private store: Store,
    private actions$: Actions,
    private snackBar: MatSnackBar,
    @Optional() private dialogRef?: MatDialogRef<CreateShopFormComponent>,
  ) {}

  invalid(name: string): boolean {
    const c = this.addForm.get(name)!;
    return c.invalid && (c.touched || c.dirty);
  }

  close() {
    this.dialogRef?.close();
  }

  async add() {
    if (this.addForm.invalid) {
      this.addForm.markAllAsTouched();
      return;
    }
    this.busy = true;
    this.error = '';
    this.actions$.pipe(ofType(ShopsActions.addShopSuccess, ShopsActions.addShopFailure), take(1)).subscribe((a) => {
      this.busy = false;
      if (a.type === ShopsActions.addShopSuccess.type) {
        this.snackBar.open('Loja criada', '', { duration: 2500 });
        this.dialogRef?.close(true);
      } else {
        this.error = 'Não foi possível criar a loja. Confirma se o email já está a ser usado.';
      }
    });
    this.store.dispatch(
      ShopsActions.addShop({
        data: this.addForm.getRawValue() as ShopCreateDto,
      }),
    );
  }
}
