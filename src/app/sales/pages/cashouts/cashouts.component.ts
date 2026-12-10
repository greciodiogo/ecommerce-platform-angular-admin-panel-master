import { Component, OnDestroy, OnInit } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { Subject, Subscription, debounceTime } from 'rxjs';
import {
  CASHOUT_KIND_LABELS,
  CASHOUT_STATUS_LABELS,
  Cashout,
  CashoutKind,
  CashoutStatus,
  CashoutSummary,
  CashoutsService,
  cashoutErrorMessage,
} from '../../services/cashouts.service';

/** Levantamentos WiPay: da carteira Pay4All para o IBAN da empresa, e histórico de reembolsos */
@Component({
  selector: 'app-cashouts',
  templateUrl: './cashouts.component.html',
  styleUrls: ['./cashouts.component.scss'],
})
export class CashoutsComponent implements OnInit, OnDestroy {
  readonly columns = ['expand', 'created', 'kind', 'reference', 'beneficiary', 'amount', 'status'];
  readonly statuses = Object.entries(CASHOUT_STATUS_LABELS) as [CashoutStatus, string][];
  readonly kinds = Object.entries(CASHOUT_KIND_LABELS) as [CashoutKind, string][];
  readonly statusLabels = CASHOUT_STATUS_LABELS;
  readonly kindLabels = CASHOUT_KIND_LABELS;

  summary?: CashoutSummary;
  rows: Cashout[] = [];
  total = 0;
  page = 1;
  perPage = 25;
  kind: CashoutKind | '' = '';
  status: CashoutStatus | '' = '';
  search = '';
  loading = false;
  error = '';

  // Novo levantamento (confirmação em 2 passos)
  amount = '';
  note = '';
  confirming = false;
  sending = false;
  sendError = '';
  lastResult?: Cashout;

  // Resolver "sem resposta"
  expandedId: number | null = null;
  resolveStatus: 'accepted' | 'rejected' | 'failed' = 'accepted';
  resolveNote = '';
  resolveError = '';
  resolving = false;

  private readonly search$ = new Subject<void>();
  private sub?: Subscription;

  constructor(private cashouts: CashoutsService) {}

  ngOnInit() {
    this.sub = this.search$.pipe(debounceTime(300)).subscribe(() => {
      this.page = 1;
      this.load();
    });
    this.loadSummary();
    this.load();
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  loadSummary() {
    this.cashouts.summary().subscribe({
      next: (s) => (this.summary = s),
      error: (err) => (this.error = cashoutErrorMessage(err)),
    });
  }

  load() {
    this.loading = true;
    this.cashouts
      .list({ kind: this.kind, status: this.status, search: this.search, page: this.page, perPage: this.perPage })
      .subscribe({
        next: (res) => {
          this.rows = res.data;
          this.total = res.total;
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          this.error = cashoutErrorMessage(err);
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

  get amountValue(): number {
    return Number(String(this.amount || '').replace(',', '.'));
  }

  askConfirm() {
    this.sendError = '';
    this.lastResult = undefined;
    const v = this.amountValue;
    if (!v || v <= 0 || !/^\d+([.,]\d{1,2})?$/.test(String(this.amount).trim())) {
      this.sendError = 'Indica um valor maior que zero, com até 2 casas decimais.';
      return;
    }
    if (this.summary && v > Number(this.summary.remainingToday)) {
      this.sendError = `Acima do que resta do limite de hoje (${Number(this.summary.remainingToday).toLocaleString('pt-PT')} Kz).`;
      return;
    }
    this.confirming = true;
  }

  send() {
    this.sending = true;
    this.sendError = '';
    this.cashouts.withdraw(this.amountValue.toFixed(2), this.note.trim() || undefined).subscribe({
      next: (c) => {
        this.sending = false;
        this.confirming = false;
        this.lastResult = c;
        if (c.status !== 'error') {
          this.amount = '';
          this.note = '';
        }
        this.loadSummary();
        this.onFilter();
      },
      error: (err) => {
        this.sending = false;
        this.confirming = false;
        this.sendError = cashoutErrorMessage(err);
      },
    });
  }

  /** Tom do badge de estado no design system. */
  tone(status: CashoutStatus): string {
    return status === 'accepted' ? 'paid' : status === 'requested' || status === 'unknown' ? 'pending' : 'cancelled';
  }

  num(v: string | number | undefined | null): number {
    return Number(v || 0);
  }

  setKind(k: CashoutKind | '') {
    this.kind = k;
    this.onFilter();
  }

  setStatus(s: CashoutStatus | '') {
    this.status = s;
    this.onFilter();
  }

  toggle(row: Cashout) {
    this.expandedId = this.expandedId === row.id ? null : row.id;
    this.resolveNote = '';
    this.resolveError = '';
  }

  resolve(row: Cashout) {
    if (this.resolveNote.trim().length < 3) {
      this.resolveError = 'Escreve o que viste no portal WiPay.';
      return;
    }
    this.resolving = true;
    this.cashouts.resolve(row.id, this.resolveStatus, this.resolveNote.trim()).subscribe({
      next: (updated) => {
        this.resolving = false;
        this.rows = this.rows.map((r) => (r.id === updated.id ? updated : r));
        this.loadSummary();
      },
      error: (err) => {
        this.resolving = false;
        this.resolveError = cashoutErrorMessage(err);
      },
    });
  }
}
