import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { User, UserUpdateDto } from '../../../core/api';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { UsersActions } from '../../../users/store';
import { Store } from '@ngrx/store';
import RoleEnum = UserUpdateDto.RoleEnum;
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { selectUserRole } from 'src/app/core/auth/store';
import { Actions, ofType } from '@ngrx/effects';
import { Router } from '@angular/router';
import { take } from 'rxjs';

@Component({
  selector: 'app-customer-detail',
  templateUrl: './customer-detail.component.html',
  styleUrls: ['./customer-detail.component.scss'],
})
export class CustomerDetailComponent implements OnInit {
  role$ = this.store.select(selectUserRole);
  
  @Input() customer!: User;

  @Output() cancel = new EventEmitter<void>();
  /** Emitido quando a API confirma a gravação. */
  @Output() saved = new EventEmitter<void>();

  editForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    firstName: new FormControl('', {
      nonNullable: false,
      validators: [],
    }),
    lastName: new FormControl('', {
      nonNullable: false,
      validators: [],
    }),
    role: new FormControl<RoleEnum>('customer', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  constructor(
    private store: Store,
    private snackBar: MatSnackBar,
    private dialog: MatDialog,
    private actions$: Actions,
    private router: Router,
  ) {}

  ngOnInit() {
    this.resetValues();
  }

  resetValues() {
    this.editForm.setValue({
      email: this.customer.email,
      firstName: this.customer.firstName ?? null,
      lastName: this.customer.lastName ?? null,
      role: this.customer.role,
    });
  }

  save() {
    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }
    this.actions$.pipe(ofType(UsersActions.updateUserSuccess, UsersActions.updateUserFailure), take(1)).subscribe((a) => {
      const ok = a.type === UsersActions.updateUserSuccess.type;
      this.snackBar.open(ok ? 'Dados do cliente guardados' : 'Não foi possível guardar', '', { duration: 2500 });
      if (ok) this.saved.emit();
    });
    this.store.dispatch(
      UsersActions.updateUser({
        id: this.customer.id,
        data: {
          email: this.editForm.value.email,
          firstName: this.editForm.value.firstName ?? undefined,
          lastName: this.editForm.value.lastName ?? undefined,
          role: this.editForm.value.role,
        },
      }),
    );
  }

  delete() {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Eliminar conta do cliente',
        message: `Eliminar a conta de ${this.customer.email}? A conta é apagada de vez e não se pode recuperar.`,
        confirmButton: 'Eliminar conta',
      },
    });
    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        // só confirma (e sai da página) depois de a API apagar a conta
        this.actions$.pipe(ofType(UsersActions.deleteUserSuccess, UsersActions.deleteUserFailure), take(1)).subscribe((a) => {
          if (a.type === UsersActions.deleteUserSuccess.type) {
            this.snackBar.open('Conta eliminada', '', { duration: 2000 });
            this.router.navigate(['/customers']);
          } else {
            this.snackBar.open((a as { error?: string }).error || 'Não foi possível eliminar a conta.', 'Fechar', { duration: 6000 });
          }
        });
        this.store.dispatch(UsersActions.deleteUser({ id: this.customer.id }));
      }
    });
  }
}
