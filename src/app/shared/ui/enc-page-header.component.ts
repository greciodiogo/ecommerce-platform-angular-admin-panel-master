import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/** Cabeçalho de página: pré-título, título, subtítulo opcional e ações à direita (ng-content). */
@Component({
  selector: 'enc-page-header',
  template: `
    <div class="enc-page-header">
      <div class="enc-page-header-text">
        <a *ngIf="backLink" class="enc-back" [routerLink]="backLink" [attr.aria-label]="'Voltar a ' + (pretitle || 'lista')">
          <mat-icon fontSet="material-icons-outlined">arrow_back</mat-icon>
        </a>
        <div>
          <div class="enc-label" *ngIf="pretitle">{{ pretitle }}</div>
          <h1 class="enc-page-title">{{ title }} <ng-content select="[encTitleExtra]"></ng-content></h1>
          <p class="enc-page-sub" *ngIf="subtitle">{{ subtitle }}</p>
        </div>
      </div>
      <div class="enc-page-actions"><ng-content></ng-content></div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EncPageHeaderComponent {
  @Input() pretitle = '';
  @Input() title = '';
  @Input() subtitle = '';
  @Input() backLink: string | any[] | null = null;
}
