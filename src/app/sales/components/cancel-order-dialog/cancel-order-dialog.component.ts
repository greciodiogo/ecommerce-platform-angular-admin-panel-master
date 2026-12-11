import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { CANCELLATION_REASONS } from '../../../shared/ui/order-labels';

export interface CancelOrderResult {
  cancellationReason: string;
  cancellationNote?: string;
}

/** Cancelar encomenda com motivo obrigatório (para saber porque se cancela) */
@Component({
  selector: 'app-cancel-order-dialog',
  template: `
    <h2 mat-dialog-title>Cancelar a encomenda {{ data.orderNumber }}</h2>
    <mat-dialog-content>
      <p class="co-hint">Escolha o motivo. Ajuda a perceber porque se cancelam encomendas e o que melhorar.</p>
      <div class="co-reasons" role="radiogroup" aria-label="Motivo do cancelamento">
        <label *ngFor="let r of reasons" class="co-reason" [class.is-on]="reason === r.value">
          <input type="radio" name="reason" [value]="r.value" [(ngModel)]="reason" />
          <span>{{ r.label }}</span>
        </label>
      </div>
      <div class="enc-field co-note">
        <label for="co-note">Nota{{ reason === 'other' ? ' (obrigatória)' : '' }}</label>
        <textarea id="co-note" class="enc-input" rows="2" maxlength="500" [(ngModel)]="note" placeholder="Opcional: detalhe para a equipa"></textarea>
      </div>
      <p class="co-error" *ngIf="tried && !valid" role="alert">{{ reason ? 'Escreva a nota.' : 'Escolha um motivo.' }}</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button class="enc-btn" type="button" mat-dialog-close>Voltar</button>
      <button class="enc-btn enc-btn-danger" type="button" (click)="confirm()">Cancelar encomenda</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .co-hint { margin: 0 0 12px; color: #475467; font-size: 13px; }
      .co-reasons { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
      .co-reason { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border: 1px solid #e4e7ec; border-radius: 8px; font-size: 13px; cursor: pointer; }
      .co-reason.is-on { border-color: #e8aa1d; background: #fffaf0; }
      .co-reason input { margin: 0; }
      .co-note { margin-top: 12px; }
      .co-note textarea { width: 100%; resize: vertical; }
      .co-error { color: #a52222; font-size: 13px; margin: 8px 0 0; }
      @media (max-width: 480px) { .co-reasons { grid-template-columns: 1fr; } }
    `,
  ],
})
export class CancelOrderDialogComponent {
  readonly reasons = CANCELLATION_REASONS.filter((r) => !r.system);
  reason = '';
  note = '';
  tried = false;

  constructor(
    private ref: MatDialogRef<CancelOrderDialogComponent, CancelOrderResult>,
    @Inject(MAT_DIALOG_DATA) public data: { orderNumber: string },
  ) {}

  get valid() {
    return !!this.reason && (this.reason !== 'other' || !!this.note.trim());
  }

  confirm() {
    this.tried = true;
    if (!this.valid) return;
    this.ref.close({ cancellationReason: this.reason, cancellationNote: this.note.trim() || undefined });
  }
}
