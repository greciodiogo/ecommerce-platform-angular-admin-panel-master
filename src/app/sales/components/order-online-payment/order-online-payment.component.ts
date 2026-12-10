import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import {
  OnlinePaymentTransaction,
  OnlinePaymentsService,
  PROCESSOR_LABELS,
  REASON_LABELS,
  STATUS_LABELS,
} from '../../services/online-payments.service';

/** Tentativas de pagamento online (WiPay) de uma encomenda, no detalhe da encomenda */
@Component({
  selector: 'app-order-online-payment',
  template: `
    <section class="enc-card" *ngIf="loaded && transactions.length">
      <div class="enc-card-head"><h3>Pagamento online</h3></div>
      <div class="enc-card-body">
      <p *ngIf="needsReview" class="alert">
        Esta encomenda tem um pagamento que precisa de revisão.
        <a routerLink="/sales/online-payments">Ver em Pagamentos online</a>
      </p>
      <table class="tx">
        <thead>
          <tr><th>Data</th><th>Referência</th><th>Método</th><th class="num">Valor</th><th>Estado</th></tr>
        </thead>
        <tbody>
          <tr *ngFor="let t of transactions">
            <td>{{ t.created | date : 'd MMM, HH:mm' }}</td>
            <td><code>{{ t.referenceId }}</code></td>
            <td>{{ processor(t) }}</td>
            <td class="num">{{ t.amount | number : '1.2-2' }} Kz</td>
            <td>
              <strong>{{ statusLabels[t.status] || t.status }}</strong>
              <span *ngIf="t.statusReason" class="muted"> · {{ reason(t) }}</span>
              <span *ngIf="t.needsReview" class="muted"> · precisa de revisão</span>
            </td>
          </tr>
        </tbody>
      </table>
      </div>
    </section>
    <p *ngIf="error" class="muted">{{ error }}</p>
  `,
  styles: [
    `
      .tx { width: 100%; border-collapse: collapse; font-size: 14px; }
      .tx th, .tx td { text-align: left; padding: 8px; border-bottom: 1px solid var(--enc-border); }
      .tx th { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .05em; color: var(--enc-muted); }
      .tx .num { text-align: right; white-space: nowrap; }
      .muted { color: rgba(0, 0, 0, 0.6); }
      .alert { background: #fdecec; color: #a52222; padding: 10px 12px; border-radius: 6px; margin: 0 0 12px; }
      code { font-size: 12px; }
    `,
  ],
})
export class OrderOnlinePaymentComponent implements OnChanges {
  @Input() orderId: number | null = null;

  readonly statusLabels = STATUS_LABELS;
  transactions: OnlinePaymentTransaction[] = [];
  loaded = false;
  error = '';

  constructor(private payments: OnlinePaymentsService) {}

  get needsReview() {
    return this.transactions.some((t) => t.needsReview);
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['orderId'] && this.orderId) {
      this.loaded = false;
      this.error = '';
      this.payments.forOrder(this.orderId).subscribe({
        next: (rows) => {
          this.transactions = rows;
          this.loaded = true;
        },
        error: (err) => {
          // 401/403: utilizador sem acesso a pagamentos (ex.: vendas) — o bloco simplesmente não aparece
          this.loaded = true;
          this.transactions = [];
          if (err?.status && err.status >= 500) this.error = 'Não foi possível carregar o pagamento online.';
        },
      });
    }
  }

  processor(t: OnlinePaymentTransaction) {
    return t.processor ? PROCESSOR_LABELS[t.processor] || t.processor : '—';
  }

  reason(t: OnlinePaymentTransaction) {
    return t.statusReason ? REASON_LABELS[t.statusReason] || t.statusReason : '';
  }
}
