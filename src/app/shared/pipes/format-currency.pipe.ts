import { Pipe, PipeTransform } from '@angular/core';
import { selectSettingByName } from '../../settings/store';
import { Store } from '@ngrx/store';

@Pipe({
  name: 'formatCurrency',
})
export class FormatCurrencyPipe implements PipeTransform {
  /** Formato angolano: "1 480,00 Kz" (antes "AOA 1,480.00"). */
  formatter = new Intl.NumberFormat('pt-AO', {
    style: 'currency',
    currency: 'AOA',
  });

  constructor(private store: Store) {
    // eslint-disable-next-line @ngrx/no-store-subscription
    this.store.select(selectSettingByName('Currency')).subscribe((currency) => {
      if (!currency) return;
      this.formatter = new Intl.NumberFormat('pt-AO', {
        style: 'currency',
        currency,
      });
    });
  }

  transform(value: number, symbolOnly: boolean = false) {
    if (symbolOnly) {
      return this.formatter.formatToParts(0).find((p) => p.type === 'currency')
        ?.value;
    } else {
      return this.formatter.format(value);
    }
  }
}
