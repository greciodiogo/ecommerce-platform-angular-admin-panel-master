import { EventEmitter, OnDestroy, Output } from '@angular/core';
import { Actions, ofType } from '@ngrx/effects';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subscription } from 'rxjs';
import { Component } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Store } from '@ngrx/store';
import { UsersActions } from '../../store';
import { RegisterDto } from '../../../core/api';
import RoleEnum = UserUpdateDto.RoleEnum;
import { UserUpdateDto } from './../../../core/api/model/user-update-dto';
@Component({
  selector: 'app-user-add-form',
  templateUrl: './user-add-form.component.html',
  styleUrls: ['./user-add-form.component.scss'],
})
export class UserAddFormComponent implements OnDestroy {
  /** Emitido quando a conta foi criada. */
  @Output() done = new EventEmitter<void>();
  showPassword = false;
  addForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8)],
    }),
    firstName: new FormControl('', {
      nonNullable: false,
      validators: [],
    }),
    lastName: new FormControl('', {
      nonNullable: false,
      validators: [],
    }),
    role: new FormControl<RoleEnum>('manager', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });
  /** A gravar: o botão fica desligado (evita contas em duplicado). */
  saving = false;

  /** Uma só subscrição para o resultado (antes era criada uma por clique). */
  private resultSub: Subscription = this.actions$
    .pipe(ofType(UsersActions.addUserSuccess, UsersActions.addUserFailure))
    .subscribe((action) => {
      if (!this.saving) return;
      this.saving = false;
      if (action.type === UsersActions.addUserSuccess.type) {
        this.snackBar.open('Utilizador criado', '', { duration: 2500 });
        this.addForm.reset({ email: '', password: '', firstName: '', lastName: '', role: 'manager' });
        this.done.emit();
        return;
      }
      const error = (action as { error?: string }).error || '';
      // só é "email já existe" quando a API o diz (ConflictError: "user with email=… already exists")
      if (/already exists/i.test(error)) {
        this.addForm.controls.email.setErrors({ conflict: true });
        this.addForm.controls.email.markAsTouched();
      } else {
        this.snackBar.open(error || 'Não foi possível criar o utilizador.', 'Fechar', { duration: 6000 });
      }
    });

  constructor(private store: Store, private actions$: Actions, private snackBar: MatSnackBar) {}

  ngOnDestroy() {
    this.resultSub.unsubscribe();
  }

  invalid(name: string): boolean {
    const c = this.addForm.get(name)!;
    return c.invalid && (c.touched || c.dirty);
  }

  add() {
    if (this.saving) return;
    if (this.addForm.invalid) {
      this.addForm.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.store.dispatch(
      UsersActions.addUser({
        data: this.addForm.getRawValue() as RegisterDto,
      }),
    );
  }
}
