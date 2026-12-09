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

/** Telefone angolano: 9 dígitos (móvel 9XX XXX XXX ou fixo 2XX XXX XXX). */
export const PHONE_PATTERN = /^[29]\d{8}$/;
/** NIF: até 13 caracteres, só letras e números (o NIF de pessoa singular inclui letras, ex.: BI). */
export const NIF_PATTERN = /^[0-9A-Za-z]{1,13}$/;

/** Traduz os erros de validação da API para mensagens claras. */
export function shopApiError(error: unknown): string {
  const msgs = (Array.isArray(error) ? error : [error]).map((m) => String(m ?? '').toLowerCase());
  const out: string[] = [];
  if (msgs.some((m) => m.includes('phone'))) out.push('o telefone não é válido');
  if (msgs.some((m) => m.includes('email') && (m.includes('exist') || m.includes('conflict') || m.includes('duplicate')))) out.push('já existe uma conta com este email');
  else if (msgs.some((m) => m.includes('email'))) out.push('o email não é válido');
  if (msgs.some((m) => m.includes('nif'))) out.push('o NIF não é válido');
  if (msgs.some((m) => m.includes('alvara'))) out.push('falta o alvará');
  if (msgs.some((m) => m.includes('shopname'))) out.push('o nome da loja não é válido');
  return out.length ? 'Não foi possível guardar: ' + out.join(', ') + '.' : 'Não foi possível guardar a loja. Revê os dados e tenta novamente.';
}

@Component({
  selector: 'app-create-shop-form',
  templateUrl: './create-shop-form.component.html',
  styleUrls: ['./create-shop-form.component.scss'],
})
export class CreateShopFormComponent {
  addForm = new FormGroup({
    shopName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(4), Validators.maxLength(60)] }),
    alvara: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(30)] }),
    nif: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(13), Validators.pattern(NIF_PATTERN)] }),
    /** Só os 9 dígitos; o prefixo +244 é fixo e junta-se ao gravar. */
    contactPhone: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(PHONE_PATTERN)] }),
    address: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(25)] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(8)] }),
    products: new FormControl<ShopItemDto[]>([], { nonNullable: true }),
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

  /** Só dígitos no telefone (aceita colar "923 456 789" ou "+244923456789"). */
  onPhoneInput(input: HTMLInputElement) {
    let d = input.value.replace(/\D/g, '');
    if (d.startsWith('244') && d.length > 9) d = d.slice(3);
    d = d.slice(0, 9);
    if (d !== input.value) input.value = d;
    this.addForm.controls.contactPhone.setValue(d);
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
        this.error = shopApiError((a as any).error);
      }
    });
    const v = this.addForm.getRawValue();
    this.store.dispatch(
      ShopsActions.addShop({
        data: { ...v, contactPhone: '+244' + v.contactPhone, address: v.address || undefined } as ShopCreateDto,
      }),
    );
  }
}
