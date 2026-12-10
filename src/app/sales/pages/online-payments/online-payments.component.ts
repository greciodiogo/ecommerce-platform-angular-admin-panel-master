import { Component, OnDestroy, OnInit } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { Subject, Subscription, debounceTime } from 'rxjs';
import {
  OnlinePaymentStatus,
  OnlinePaymentTransaction,
  OnlinePaymentsService,
  PROCESSOR_LABELS,
  REASON_LABELS,
  STATUS_LABELS,
} from '../../services/online-payments.service';

@Component({
  selector: 'app-online-payments',
  templateUrl: './online-payments.component.html',
  styleUrls: ['./online-payments.component.scss'],
})
export class OnlinePaymentsComponent implements OnInit, OnDestroy {
  readonly columns = ['expand', 'created', 'order', 'reference', 'processor', 'amount', 'status', 'review'];
  readonly statuses = Object.entries(STATUS_LABELS) as [OnlinePaymentStatus, string][];
  readonly statusLabels = STATUS_LABELS;

  rows: OnlinePaymentTransaction[] = [];
  total = 0;
  page = 1;
  perPage = 25;
  status: OnlinePaymentStatus | '' = '';
  onlyReview = false;
  search = '';
  loading = false;
  error = '';

  expandedId: number | null = null;
  note = '';
  saving = false;
  saveError = '';

  private readonly search$ = new Subject<void>();
  private sub?: Subscription;

  constructor(private payments: OnlinePaymentsService) {}

  ngOnInit() {
    this.sub = this.search$.pipe(debounceTime(300)).subscribe(() => {
      this.page = 1;
      this.load();
    });
    this.load();
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  load() {
    this.loading = true;
    this.error = '';
    this.payments
      .list({
        status: this.status,
        needsReview: this.onlyReview ? true : undefined,
        search: this.search,
        page: this.page,
        perPage: this.perPage,
      })
      .subscribe({
        next: (res) => {
          this.rows = res.data;
          this.total = res.total;
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          this.error = err?.status === 403 || err?.status === 401
            ? 'Sem permissão: esta página é só para administradores e gestores.'
            : 'Não foi possível carregar os pagamentos. Tente novamente.';
        },
      });
  }

  onSearch() {
    this.search$.next();
  }

  onFilter() {
    this.page = 1;
    this.load();
  }

  onPage(event: PageEvent) {
    this.page = event.pageIndex + 1;
    this.perPage = event.pageSize;
    this.load();
  }

  toggle(row: OnlinePaymentTransaction) {
    this.expandedId = this.expandedId === row.id ? null : row.id;
    this.note = '';
    this.saveError = '';
  }

  resolve(row: OnlinePaymentTransaction) {
    if (this.note.trim().length < 3) {
      this.saveError = 'Escreva o que foi feito (ex.: reembolsado no portal WiPay em 06/12).';
      return;
    }
    this.saving = true;
    this.saveError = '';
    this.payments.resolve(row.id, this.note.trim()).subscribe({
      next: (updated) => {
        this.rows = this.rows.map((r) => (r.id === updated.id ? updated : r));
        this.saving = false;
        this.note = '';
        if (this.onlyReview) this.load();
      },
      error: () => {
        this.saving = false;
        this.saveError = 'Não foi possível guardar. Tente novamente.';
      },
    });
  }

  /** Variante visual do badge (design system). */
  tone(status: OnlinePaymentStatus): string {
    return { created: 'neutral', pending: 'pending', accepted: 'paid', rejected: 'cancelled', expired: 'done', error: 'cancelled' }[status] || 'neutral';
  }

  setStatus(s: OnlinePaymentStatus | '') {
    this.status = s;
    this.onFilter();
  }

  processor(row: OnlinePaymentTransaction) {
    return row.processor ? PROCESSOR_LABELS[row.processor] || row.processor : '—';
  }

  reason(row: OnlinePaymentTransaction) {
    return row.statusReason ? `${row.statusReason} · ${REASON_LABELS[row.statusReason] || 'Código desconhecido'}` : '';
  }
}
