import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import {
  CASHOUT_STATUS_LABELS,
  Cashout,
  CashoutsService,
  RefundInfo,
  cashoutErrorMessage,
} from '../../services/cashouts.service';
import { UserPermissionsService } from '../../../core/permissions/user-permissions.service';

/** Reembolso de um pagamento online confirmado, por levantamento WiPay para o IBAN do cliente */
@Component({
  selector: 'app-payment-refund',
  template: `
    <div class="rf" *ngIf="info">
      <div class="rf-head">
        <h4>Reembolso</h4>
        <span class="enc-cell-sub">
          Pago {{ num(info.paid) | formatCurrency }} · reembolsado {{ num(info.refunded) | formatCurrency }}
          <ng-container *ngIf="num(info.inProgress)"> · em curso {{ num(info.inProgress) | formatCurrency }}</ng-container>
          · disponível <strong>{{ num(info.refundable) | formatCurrency }}</strong>
        </span>
      </div>

      <table class="rf-tx" *ngIf="refunds.length">
        <tr *ngFor="let c of refunds">
          <td>{{ c.created | date: 'dd/MM, HH:mm' }}</td>
          <td><code>{{ c.referenceId }}</code></td>
          <td>{{ c.beneficiaryName }} · <code>{{ c.iban }}</code></td>
          <td class="num">{{ num(c.amount) | formatCurrency }}</td>
          <td><span class="enc-status" [ngClass]="c.status === 'accepted' ? 'is-paid' : c.status === 'requested' || c.status === 'unknown' ? 'is-pending' : 'is-cancelled'">{{ statusLabels[c.status] }}</span></td>
        </tr>
      </table>

      <ng-container *ngIf="canRefund$ | async">
      <div *ngIf="num(info.refundable) > 0">
        <div class="rf-grid">
          <div class="enc-field">
            <label>Valor</label>
            <div class="enc-input-group">
              <input class="enc-input" [(ngModel)]="amount" (ngModelChange)="confirming = false" inputmode="decimal" />
              <span class="enc-addon">Kz</span>
            </div>
          </div>
          <div class="enc-field">
            <label>IBAN do cliente</label>
            <input class="enc-input" [(ngModel)]="iban" (ngModelChange)="confirming = false" placeholder="AO06 …" />
          </div>
          <div class="enc-field">
            <label>Titular da conta</label>
            <input class="enc-input" [(ngModel)]="beneficiaryName" (ngModelChange)="confirming = false" maxlength="120" />
          </div>
          <div class="enc-field">
            <label>Motivo</label>
            <input class="enc-input" [(ngModel)]="note" maxlength="500" placeholder="Opcional" />
          </div>
        </div>
        <p class="rf-confirm" *ngIf="confirming">
          Confirmas o reembolso de <strong>{{ amountValue | formatCurrency }}</strong> para <strong>{{ beneficiaryName }}</strong> (<code>{{ iban }}</code>)? O dinheiro sai da
          carteira WiPay.
        </p>
        <div class="rf-actions">
          <button *ngIf="!confirming" type="button" class="enc-btn" (click)="askConfirm()">
            <mat-icon fontSet="material-icons-outlined">undo</mat-icon>Reembolsar
          </button>
          <ng-container *ngIf="confirming">
            <button type="button" class="enc-btn" [disabled]="sending" (click)="confirming = false">Cancelar</button>
            <button type="button" class="enc-btn enc-btn-danger" [disabled]="sending" (click)="send()">{{ sending ? 'A enviar…' : 'Confirmar reembolso' }}</button>
          </ng-container>
        </div>
      </div>
      </ng-container>
      <p *ngIf="message" class="rf-msg" [class.is-error]="isError">{{ message }}</p>
    </div>
  `,
  styles: [
    `
      .rf { margin-top: 16px; padding-top: 16px; border-top: 1px dashed var(--enc-border); max-width: 820px; }
      .rf-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; margin-bottom: 8px; }
      .rf-head h4 { margin: 0; font-size: 14px; }
      .rf-tx { width: 100%; border-collapse: collapse; font-size: 13px; margin: 4px 0 12px; }
      .rf-tx td { padding: 6px 8px; border-bottom: 1px solid #eef0f4; }
      .rf-tx .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
      .rf-grid { display: grid; grid-template-columns: 160px repeat(3, minmax(0, 1fr)); gap: 10px; }
      @media (max-width: 900px) { .rf-grid { grid-template-columns: 1fr 1fr; } }
      .rf-confirm { margin: 12px 0 0; padding: 10px 12px; border-radius: var(--enc-radius-sm); background: var(--enc-accent-soft); font-size: 14px; }
      .rf-actions { display: flex; gap: 8px; margin-top: 12px; }
      .rf-msg { margin: 10px 0 0; font-size: 13px; color: #1b6b3a; }
      .rf-msg.is-error { color: #a52222; }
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

  /** Reembolsar: permissão CashoutsAdmin.refund (enforce) ou perfil admin (modo sombra) */
  canRefund$ = this.userPermissions.can$('CashoutsAdmin.refund', ['admin']);

  constructor(private cashouts: CashoutsService, private userPermissions: UserPermissionsService) {}

  ngOnChanges(changes: SimpleChanges) {
    if (changes['paymentTransactionId'] && this.paymentTransactionId) this.load();
  }

  num(v: string | number | undefined | null): number {
    return Number(v || 0);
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
