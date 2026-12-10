import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/** Estado vazio com ilustração (caixa), título, texto e ação opcional (ng-content). */
@Component({
  selector: 'enc-empty',
  template: `
    <div class="enc-empty">
      <svg width="96" height="80" viewBox="0 0 84 70" role="img" aria-hidden="true">
        <ellipse cx="42" cy="64" rx="32" ry="4" fill="#E4E7EC" />
        <path d="M14 26 42 14l28 12v30L42 66 14 56z" fill="#F4F6FA" stroke="#98A2B3" stroke-width="2" stroke-linejoin="round" />
        <path d="M14 26l28 12 28-12M42 38v28" stroke="#98A2B3" stroke-width="2" fill="none" />
        <circle cx="66" cy="12" r="4" fill="#E9B949" />
      </svg>
      <strong>{{ title }}</strong>
      <span *ngIf="text">{{ text }}</span>
      <ng-content></ng-content>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EncEmptyComponent {
  @Input() title = 'Sem resultados';
  @Input() text = '';
}
