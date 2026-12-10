import { Component, Input } from '@angular/core';
import { Row } from './report-calc';

/** Lista com barra horizontal (uma só cor): rótulo, barra proporcional, valor e nº. */
@Component({
  selector: 'rep-bars',
  template: `
    <div class="rb" role="table" [attr.aria-label]="caption">
      <div class="rb-row" role="row" *ngFor="let r of rows | slice: 0:limit">
        <span class="rb-label" role="cell" [title]="r.label">{{ r.label }}</span>
        <span class="rb-track" aria-hidden="true"><span class="rb-fill" [style.width.%]="(r.share || 0) * 100"></span></span>
        <span class="rb-value" role="cell">{{ money ? (r.value | formatCurrency) : pct ? (r.value | percent: '1.0-0') : (r.value | number: '1.0-0') }}</span>
        <span class="rb-sub" role="cell" *ngIf="sub">{{ sub(r) }}</span>
      </div>
      <p class="rb-empty" *ngIf="!rows.length">Sem dados no período.</p>
      <p class="rb-more" *ngIf="rows.length > limit">+ {{ rows.length - limit }} {{ rows.length - limit === 1 ? 'outro' : 'outros' }} (no Excel)</p>
    </div>
  `,
  styles: [
    `
      .rb { display: flex; flex-direction: column; gap: 10px; }
      .rb-row { display: grid; grid-template-columns: minmax(90px, 160px) minmax(40px, 1fr) auto; column-gap: 12px; row-gap: 0; align-items: center; font-size: 13px; }
      .rb-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--enc-text); }
      .rb-track { height: 8px; border-radius: 4px; background: var(--enc-surface-2); overflow: hidden; }
      .rb-fill { display: block; height: 100%; border-radius: 0 4px 4px 0; background: var(--enc-chart); min-width: 2px; }
      .rb-value { font-variant-numeric: tabular-nums; font-weight: 600; text-align: right; color: var(--enc-text); }
      .rb-sub { grid-column: 2 / 4; font-size: 12px; color: var(--enc-muted); }
      .rb-empty, .rb-more { margin: 0; font-size: 13px; color: var(--enc-muted); }
    `,
  ],
})
export class RepBarsComponent {
  @Input() rows: Row[] = [];
  @Input() money = false;
  @Input() pct = false;
  @Input() limit = 8;
  @Input() caption = '';
  @Input() sub?: (r: Row) => string;
}
