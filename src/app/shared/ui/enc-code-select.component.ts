import { Component, forwardRef, Input } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { countries } from 'countries-list';
import { getEmojiFlag } from 'countries-list';

interface Opt {
  code: string;
  label: string;
}

const ptRegion = new Intl.DisplayNames(['pt-PT'], { type: 'region' });
const ptCurrency = new Intl.DisplayNames(['pt-PT'], { type: 'currency' });
const safe = (fn: () => string | undefined, fb: string) => {
  try {
    return fn() || fb;
  } catch {
    return fb;
  }
};

/** Listas calculadas uma vez (o seletor antigo criava ~250 opções Material a cada abertura). */
const COUNTRY_OPTS: Opt[] = Object.entries(countries)
  .map(([code, c]) => ({ code, label: `${getEmojiFlag(code as any)} ${safe(() => ptRegion.of(code), c.name)}` }))
  .sort((a, b) => a.label.slice(3).localeCompare(b.label.slice(3), 'pt'));
const CURRENCY_OPTS: Opt[] = [...new Set(Object.values(countries).flatMap((c) => c.currency.split(',')).filter(Boolean))]
  .sort()
  .map((code) => ({ code, label: `${code} · ${safe(() => ptCurrency.of(code), code)}` }));

/**
 * Seletor leve de país/moeda (um ou vários), no estilo do novo layout.
 * type: country | countriesList | currencyCode | currenciesList
 */
@Component({
  selector: 'enc-code-select',
  template: `
    <div class="ecs">
      <div class="ecs-chips" *ngIf="multiple && list.length">
        <span class="ecs-chip" *ngFor="let c of list">
          {{ labelOf(c) }}
          <button type="button" (click)="remove(c)" [disabled]="disabled" [attr.aria-label]="'Remover ' + labelOf(c)">×</button>
        </span>
      </div>
      <select class="enc-input" [id]="inputId" [disabled]="disabled" (change)="pick($any($event.target))" [attr.aria-label]="ariaLabel">
        <option value="" [selected]="multiple || !value">{{ multiple ? '+ Adicionar…' : 'Escolher…' }}</option>
        <option *ngFor="let o of available; trackBy: trackOpt" [value]="o.code" [selected]="!multiple && o.code === value">{{ o.label }}</option>
      </select>
    </div>
  `,
  styles: [
    `
      .ecs { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
      .ecs-chips { display: flex; flex-wrap: wrap; gap: 6px; }
      .ecs-chip { display: inline-flex; align-items: center; gap: 4px; padding: 3px 4px 3px 10px; border-radius: 999px;
        background: var(--enc-surface-2); border: 1px solid var(--enc-border); font-size: 13px; }
      .ecs-chip button { border: 0; background: transparent; cursor: pointer; font-size: 16px; line-height: 1; width: 22px; height: 22px;
        border-radius: 50%; color: var(--enc-muted); }
      .ecs-chip button:hover { background: var(--enc-border); color: var(--enc-text); }
      select { width: 100%; }
    `,
  ],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => EncCodeSelectComponent), multi: true }],
})
export class EncCodeSelectComponent implements ControlValueAccessor {
  @Input() type: string = 'country';
  @Input() inputId?: string;
  @Input() ariaLabel?: string;

  value: string | string[] = '';
  disabled = false;
  private onChange = (_: any) => {};
  private onTouched = () => {};

  get multiple() {
    return this.type.endsWith('List');
  }

  get options(): Opt[] {
    return this.type.startsWith('curr') ? CURRENCY_OPTS : COUNTRY_OPTS;
  }

  get list(): string[] {
    if (Array.isArray(this.value)) return this.value;
    return this.value ? String(this.value).split(',').filter(Boolean) : [];
  }

  /** Nas listas, esconde o que já foi escolhido. */
  get available(): Opt[] {
    if (!this.multiple) return this.options;
    const chosen = new Set(this.list);
    return this.options.filter((o) => !chosen.has(o.code));
  }

  trackOpt = (_: number, o: Opt) => o.code;

  labelOf(code: string) {
    return this.options.find((o) => o.code === code)?.label ?? code;
  }

  pick(el: HTMLSelectElement) {
    const code = el.value;
    if (!code) return;
    if (this.multiple) {
      this.value = [...this.list, code];
      el.value = '';
    } else {
      this.value = code;
    }
    this.onChange(this.value);
    this.onTouched();
  }

  remove(code: string) {
    this.value = this.list.filter((c) => c !== code);
    this.onChange(this.value);
    this.onTouched();
  }

  writeValue(v: any) {
    this.value = v ?? (this.multiple ? [] : '');
  }
  registerOnChange(fn: any) {
    this.onChange = fn;
  }
  registerOnTouched(fn: any) {
    this.onTouched = fn;
  }
  setDisabledState(d: boolean) {
    this.disabled = d;
  }
}
