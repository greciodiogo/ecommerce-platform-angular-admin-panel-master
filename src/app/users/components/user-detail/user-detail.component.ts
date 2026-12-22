import { UserPermissionsService } from '../../../core/permissions/user-permissions.service';
import { Subscription, combineLatest } from 'rxjs';
import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { User, UserUpdateDto } from '../../../core/api';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { UsersActions } from '../../store';
import { Store } from '@ngrx/store';
import { Actions, ofType } from '@ngrx/effects';
import { take } from 'rxjs';
import RoleEnum = UserUpdateDto.RoleEnum;
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { selectUserRole } from 'src/app/core/auth/store';
import { CustomersOverviewService } from 'src/app/customers/services/customers-overview.service';
import { ConfirmDialogTextResult } from '../../../shared/components/confirm-dialog/confirm-dialog-data';

@Component({
  selector: 'app-user-detail',
  templateUrl: './user-detail.component.html',
  styleUrls: ['./user-detail.component.scss'],
})
export class UserDetailComponent implements OnInit {
  role$ = this.store.select(selectUserRole);
  
  @Input() user!: User;

  @Output() cancel = new EventEmitter<void>();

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
    private actions$: Actions,
    private snackBar: MatSnackBar,
    private dialog: MatDialog,
    private accounts: CustomersOverviewService,
    private userPermissions: UserPermissionsService,
  ) {}

  /** sem estas permissões o detalhe fica só de leitura (a API também recusa) */
  canEdit = false;
  canDelete = false;
  private permSub?: Subscription;

  blocking = false;

  get blocked(): boolean {
    return !!(this.user as any)?.isBlocked;
  }

  /** Bloquear (com motivo) ou desbloquear: sem acesso ao admin, site e apps; sessões abertas terminam. */
  toggleBlock() {
    if (this.blocking) return;
    const who = [this.user.firstName, this.user.lastName].filter(Boolean).join(' ') || this.user.email;
    const ref = this.blocked
      ? this.dialog.open(ConfirmDialogComponent, {
          data: { title: 'Desbloquear a conta?', message: `${who} volta a poder entrar.`, confirmButton: 'Sim, desbloquear' },
        })
      : this.dialog.open(ConfirmDialogComponent, {
          data: {
            title: 'Bloquear a conta?',
            message: `${who} deixa de conseguir entrar no admin, no site e nas apps, e as sessões abertas terminam.`,
            textLabel: 'Motivo (só a equipa vê)',
            confirmButton: 'Sim, bloquear',
            danger: true,
          },
        });
    ref.afterClosed().subscribe((r: boolean | ConfirmDialogTextResult | undefined) => {
      if (!r) return;
      const reason = typeof r === 'object' ? r.text : undefined;
      this.blocking = true;
      this.accounts.setBlocked(this.user.id, !this.blocked, reason).subscribe({
        next: () => {
          this.blocking = false;
          this.snackBar.open(this.blocked ? 'Conta desbloqueada' : 'Conta bloqueada', '', { duration: 3000 });
          this.store.dispatch(UsersActions.loadUsers());
        },
        error: (e) => {
          this.blocking = false;
          const msg = Array.isArray(e?.error?.message) ? e.error.message[0] : e?.error?.message;
          this.snackBar.open(msg || 'Não foi possível alterar o bloqueio', '', { duration: 4000 });
        },
      });
    });
  }

  ngOnInit() {
    this.permSub = combineLatest([this.userPermissions.hasKey$('Users.updateUser'), this.userPermissions.hasKey$('Users.deleteUser')]).subscribe(([e, d]) => {
      this.canEdit = e;
      this.canDelete = d;
      if (e) this.editForm.enable({ emitEvent: false });
      else this.editForm.disable({ emitEvent: false });
    });
    this.resetValues();
  }

  ngOnDestroy() {
    this.permSub?.unsubscribe();
  }

  resetValues() {
    this.editForm.setValue({
      email: this.user.email,
      firstName: this.user.firstName ?? null,
      lastName: this.user.lastName ?? null,
      role: this.user.role,
    });
  }

  save() {
    // a mensagem só aparece depois da resposta da API
    this.actions$.pipe(ofType(UsersActions.updateUserSuccess, UsersActions.updateUserFailure), take(1)).subscribe((a) => {
      if (a.type === UsersActions.updateUserSuccess.type) this.snackBar.open('Utilizador guardado', '', { duration: 2000 });
      else this.snackBar.open((a as { error?: string }).error || 'Não foi possível guardar o utilizador.', 'Fechar', { duration: 6000 });
    });
    this.store.dispatch(
      UsersActions.updateUser({
        id: this.user.id,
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
        title: 'Eliminar conta',
        message: `Eliminar a conta de ${this.user.email}? É apagada de vez. Para só tirar o acesso, usa o perfil "Conta desativada".`,
        confirmButton: 'Eliminar',
      },
    });
    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        this.actions$.pipe(ofType(UsersActions.deleteUserSuccess, UsersActions.deleteUserFailure), take(1)).subscribe((a) => {
          if (a.type === UsersActions.deleteUserSuccess.type) this.snackBar.open('Conta eliminada', '', { duration: 2000 });
          else this.snackBar.open((a as { error?: string }).error || 'Não foi possível eliminar a conta.', 'Fechar', { duration: 6000 });
        });
        this.store.dispatch(UsersActions.deleteUser({ id: this.user.id }));
      }
    });
  }
}
