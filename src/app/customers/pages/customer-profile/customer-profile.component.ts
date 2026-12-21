import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Store } from '@ngrx/store';
import { selectUserRole } from 'src/app/core/auth/store';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { ConfirmDialogTextResult } from 'src/app/shared/components/confirm-dialog/confirm-dialog-data';
import { orderSource } from 'src/app/shared/ui/order-labels';
import { CustomerOverview, CustomersOverviewService } from '../../services/customers-overview.service';

@Component({
  selector: 'app-customer-profile',
  templateUrl: './customer-profile.component.html',
  styleUrls: ['./customer-profile.component.scss'],
})
export class CustomerProfileComponent implements OnInit {
  data: CustomerOverview | null = null;
  full = true;
  loading = true;
  error = '';
  editing = false;
  blocking = false;
  role$ = this.store.select(selectUserRole);

  constructor(
    private route: ActivatedRoute,
    private service: CustomersOverviewService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private store: Store,
  ) {}

  ngOnInit() {
    this.load();
  }

  load() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.loading = true;
    this.error = '';
    this.service.detail(id).subscribe({
      next: ({ data, full }) => {
        this.data = data;
        this.full = full;
        this.loading = false;
      },
      error: (e) => {
        this.loading = false;
        this.error = e?.status === 404 ? 'Cliente não encontrado.' : e?.status === 403 ? 'Sem permissão para ver este cliente.' : 'Não foi possível carregar o cliente.';
      },
    });
  }

  get name(): string {
    const u = this.data?.user;
    return [u?.firstName, u?.lastName].filter(Boolean).join(' ') || u?.email || 'Cliente';
  }

  get initials(): string {
    return this.name
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((x) => x[0]?.toUpperCase())
      .join('');
  }

  get mainPhone(): string | null {
    return this.data?.user.defaultPhone || this.data?.phones[0]?.phone || null;
  }

  /** Objeto no formato do formulário de edição (User da API gerada). */
  get editable(): any {
    const u = this.data?.user;
    return u ? { id: u.id, email: u.email, firstName: u.firstName, lastName: u.lastName, role: u.role } : null;
  }

  source(s: string | null) {
    return orderSource(s);
  }

  deviceLabel(t: string): string {
    const v = (t || '').toLowerCase();
    return v === 'ios' ? 'iPhone (app)' : v === 'android' ? 'Android (app)' : v === 'web' ? 'Browser' : t || 'Dispositivo';
  }

  deviceIcon(t: string): string {
    const v = (t || '').toLowerCase();
    return v === 'ios' ? 'phone_iphone' : v === 'android' ? 'android' : 'language';
  }

  /** Bloquear (com motivo) ou desbloquear a conta. */
  toggleBlock() {
    const u = this.data?.user;
    if (!u || this.blocking) return;
    if (u.isBlocked) {
      this.dialog
        .open(ConfirmDialogComponent, {
          data: {
            title: 'Desbloquear a conta?',
            message: `${this.name} volta a poder entrar no site, nas apps e no admin.`,
            confirmButton: 'Sim, desbloquear',
          },
        })
        .afterClosed()
        .subscribe((ok) => ok && this.saveBlock(u.id, false));
      return;
    }
    this.dialog
      .open(ConfirmDialogComponent, {
        data: {
          title: 'Bloquear a conta?',
          message: `${this.name} deixa de conseguir entrar no site, nas apps e no admin, e as sessões abertas terminam. As encomendas ficam como estão.`,
          textLabel: 'Motivo (só a equipa vê)',
          textPlaceholder: 'Ex.: fraude, encomendas falsas, pedido do cliente…',
          confirmButton: 'Sim, bloquear',
          danger: true,
        },
      })
      .afterClosed()
      .subscribe((r?: ConfirmDialogTextResult) => r && this.saveBlock(u.id, true, r.text));
  }

  private saveBlock(id: number, blocked: boolean, reason?: string) {
    this.blocking = true;
    this.service.setBlocked(id, blocked, reason).subscribe({
      next: () => {
        this.blocking = false;
        this.snackBar.open(blocked ? 'Conta bloqueada' : 'Conta desbloqueada', '', { duration: 3000 });
        this.load();
      },
      error: (e) => {
        this.blocking = false;
        const msg = Array.isArray(e?.error?.message) ? e.error.message[0] : e?.error?.message;
        this.snackBar.open(msg || 'Não foi possível alterar o bloqueio', '', { duration: 4000 });
      },
    });
  }

  onSaved() {
    this.editing = false;
    this.load();
  }
}
