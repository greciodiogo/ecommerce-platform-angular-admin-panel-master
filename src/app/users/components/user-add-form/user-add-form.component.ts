import { EventEmitter, Output } from '@angular/core';
import { Actions, ofType } from '@ngrx/effects';
import { MatSnackBar } from '@angular/material/snack-bar';
import { take } from 'rxjs';
import { Component } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Store } from '@ngrx/store';
import { UsersActions } from '../../store';
import { RegisterDto } from '../../../core/api';
import RoleEnum = UserUpdateDto.RoleEnum;
import { selectUsersError } from '../../store/selectors/status.selectors';
import { UserUpdateDto } from './../../../core/api/model/user-update-dto';
@Component({
  selector: 'app-user-add-form',
  templateUrl: './user-add-form.component.html',
  styleUrls: ['./user-add-form.component.scss'],
})
export class UserAddFormComponent {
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
  error$ = this.store.select(selectUsersError);
  errorSubscription = this.error$.subscribe((error) => {
    if (!error) return;
    this.addForm.controls.email.setErrors({ conflict: true });
  });

  constructor(private store: Store, private actions$: Actions, private snackBar: MatSnackBar) {}

  invalid(name: string): boolean {
    const c = this.addForm.get(name)!;
    return c.invalid && (c.touched || c.dirty);
  }

  async add() {
    if (this.addForm.invalid) {
      this.addForm.markAllAsTouched();
      return;
    }
    this.actions$.pipe(ofType(UsersActions.addUserSuccess), take(1)).subscribe(() => {
      this.snackBar.open('Utilizador criado', '', { duration: 2500 });
      this.addForm.reset({ email: '', password: '', firstName: '', lastName: '', role: 'manager' });
      this.done.emit();
    });
    this.store.dispatch(
      UsersActions.addUser({
        data: this.addForm.getRawValue() as RegisterDto,
      }),
    );
  }
}
