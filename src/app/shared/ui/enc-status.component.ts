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

  get info() {
    return this.kind === 'order' ? orderStatus(this.status) : genericStatus(this.status);
  }
}
