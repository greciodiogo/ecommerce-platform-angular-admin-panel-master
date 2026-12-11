import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { genericStatus, orderStatus } from './order-labels';

/** Badge de estado do design system. kind="order" usa os estados de encomenda. */
@Component({
  selector: 'enc-status',
  template: `<span class="enc-status is-{{ info.tone }}">{{ info.label }}</span>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EncStatusComponent {
  @Input() status: string | null | undefined = '';
  @Input() kind: 'order' | 'generic' = 'generic';
  /** Estado do pagamento (order.payment.paymentStatus): distingue "Aguarda pagamento" */
  @Input() paymentStatus: string | null | undefined = null;

  get info() {
    return this.kind === 'order' ? orderStatus(this.status, this.paymentStatus) : genericStatus(this.status);
  }
}
