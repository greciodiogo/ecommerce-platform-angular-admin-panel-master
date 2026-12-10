import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import {
  CASHOUT_STATUS_LABELS,
  Cashout,
  CashoutsService,
  RefundInfo,
  cashoutErrorMessage,
} from '../../services/cashouts.service';

/** Reembolso de um pagamento online confirmado, por levantamento WiPay para o IBAN do cliente */
@Component({
  selector: 'app-payment-refund',
  template: `
    <div class="refund" *ngIf="info">
      <h4>Reembolso</h4>
      <p class="muted">
        Pago {{ info.paid | number : '1.2-2' }} Kz · reembolsado {{ info.refunded | number : '1.2-2' }} Kz
        <span *ngIf="+info.inProgress"> · em curso {{ info.inProgress | number : '1.2-2' }} Kz</span>
        · disponível <strong>{{ info.refundable | number : '1.2-2' }} Kz</strong>
      </p>

      <table class="tx" *ngIf="refunds.length">
        <tr *ngFor="let c of refunds">
          <td>{{ c.created | date : 'd MMM, HH:mm' }}</td>
          <td><code>{{ c.referenceId }}</code></td>
          <td>{{ c.beneficiaryName }} · <code>{{ c.iban }}</code></td>
          <td class="num">{{ c.amount | number : '1.2-2' }} Kz</td>
          <td><strong>{{ statusLabels[c.status] }}</strong></td>
        </tr>
      </table>

      <div *ngIf="+info.refundable > 0" [appAuthRole]="['admin']">
        <div class="fields">
          <mat-form-field appearance="outline">
            <mat-label>Valor (Kz)</mat-label>
            <input matInput [(ngModel)]="amount" (ngModelChange)="confirming = false" inputmode="decimal" />
          </mat-form-field>
          <mat-form-field appearance="outline" class="wide">
            <mat-label>IBAN do cliente</mat-label>
            <input matInput [(ngModel)]="iban" (ngModelChange)="confirming = false" placeholder="AO06 …" />
          </mat-form-field>
          <mat-form-field appearance="outline" class="wide">
            <mat-label>Titular da conta</mat-label>
            <input matInput [(ngModel)]="beneficiaryName" (ngModelChange)="confirming = false" maxlength="120" />
          </mat-form-field>
          <mat-form-field appearance="outline" class="wide">
            <mat-label>Motivo (opcional)</mat-label>
            <input matInput [(ngModel)]="note" maxlength="500" />
          </mat-form-field>
        </div>
        <p class="confirm" *ngIf="confirming">
          Confirma o reembolso de <strong>{{ amountValue | number : '1.2-2' }} Kz</strong> para
          <strong>{{ beneficiaryName }}</strong> (<code>{{ iban }}</code>)? O dinheiro sai da carteira WiPay.
        </p>
        <button *ngIf="!confirming" mat-stroked-button color="primary" type="button" (click)="askConfirm()">Reembolsar</button>
        <ng-container *ngIf="confirming">
          <button mat-flat-button color="warn" type="button" [disabled]="sending" (click)="send()">
            {{ sending ? 'A enviar…' : 'Confirmar reembolso' }}
          </button>
          <button mat-button type="button" [disabled]="sending" (click)="confirming = false">Cancelar</button>
        </ng-container>
      </div>
      <p *ngIf="message" [class.error]="isError">{{ message }}</p>
    </div>
  `,
  styles: [
    `
      .refund { margin-top: 12px; max-width: 720px; }
      h4 { margin: 0 0 4px; }
      .fields { display: flex; flex-wrap: wrap; gap: 8px; }
      .fields mat-form-field { flex: 1 1 140px; }
      .fields .wide { flex: 2 1 240px; }
      .tx { width: 100%; border-collapse: collapse; font-size: 13px; margin: 4px 0 12px; }
      .tx td { padding: 4px 6px; border-bottom: 1px solid rgba(0, 0, 0, 0.12); }
      .tx .num { text-align: right; white-space: nowrap; }
      .confirm { background: #fff4e0; padding: 8px 12px; border-radius: 4px; }
      .muted { color: rgba(0, 0, 0, 0.6); }
      .error { color: #c0392b; }
      code { font-size: 12px; }
    `,
  ],
})
export class PaymentRefundComponent implements OnChanges {
  @Input() paymentTransactionId!: number;
  @Input() orderId?: number;
  @Output() refunded = new EventEmitter<Cashout>();

  readonly statusLabels = CASHOUT_STATUS_LABELS;
  info?: RefundInfo;
  refunds: Cashout[] = [];
  amount = '';
  iban = '';
  beneficiaryName = '';
  note = '';
  confirming = false;
  sending = false;
  message = '';
  isError = false;

  constructor(private cashouts: CashoutsService) {}

  ngOnChanges(changes: SimpleChanges) {
    if (changes['paymentTransactionId'] && this.paymentTransactionId) this.load();
  }

  get amountValue(): number {
    return Number(String(this.amount || '').replace(',', '.'));
  }

  load() {
    this.cashouts.refundInfo(this.paymentTransactionId).subscribe({
      next: (info) => {
        this.info = info;
        if (!this.amount) this.amount = info.refundable;
        this.cashouts.forOrder(info.orderId).subscribe((rows) => {
          this.refunds = rows.filter((c) => c.paymentTransactionId === this.paymentTransactionId);
        });
      },
      error: () => (this.info = undefined),
    });
  }

  askConfirm() {
    this.message = '';
    const v = this.amountValue;
    if (!v || v <= 0 || !/^\d+([.,]\d{1,2})?$/.test(String(this.amount).trim())) return this.fail('Indique um valor maior que zero.');
    if (this.info && v > Number(this.info.refundable) + 0.0001) return this.fail('Valor acima do que ainda se pode reembolsar.');
    if (!/^AO06\d{21}$/i.test(this.iban.replace(/[\s-]+/g, ''))) return this.fail('IBAN inválido: AO06 seguido de 21 dígitos.');
    if (this.beneficiaryName.trim().length < 3) return this.fail('Indique o titular da conta.');
    this.confirming = true;
  }

  send() {
    this.sending = true;
    this.cashouts
      .refund({
        paymentTransactionId: this.paymentTransactionId,
        amount: this.amountValue.toFixed(2),
        iban: this.iban,
        beneficiaryName: this.beneficiaryName.trim(),
        note: this.note.trim() || undefined,
      })
      .subscribe({
        next: (c) => {
          this.sending = false;
          this.confirming = false;
          this.isError = c.status === 'error' || c.status === 'unknown';
          this.message = `${c.referenceId}: ${c.statusMessage}${c.requestError ? ' (' + c.requestError + ')' : ''}`;
          if (!this.isError) {
            this.amount = '';
            this.refunded.emit(c);
          }
          this.load();
        },
        error: (err) => {
          this.sending = false;
          this.confirming = false;
          this.fail(cashoutErrorMessage(err));
        },
      });
  }

  private fail(text: string) {
    this.isError = true;
    this.message = text;
  }
}
