import { Component, OnInit } from '@angular/core';
import { AppVersionService } from './app-version.service';

/** Faixa "há uma versão nova": não recarrega sozinho (pode haver um formulário a meio) */
@Component({
  selector: 'app-new-version-banner',
  template: `
    <div class="nvb" *ngIf="version.updateAvailable$ | async" role="status">
      <mat-icon fontSet="material-icons-outlined" aria-hidden="true">system_update_alt</mat-icon>
      <span><strong>Há uma nova versão do painel.</strong> Guarde o que estiver a fazer e atualize.</span>
      <button type="button" class="enc-btn enc-btn-primary" (click)="version.reload()">Atualizar</button>
    </div>
  `,
  styles: [
    `
      .nvb {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 24px;
        background: #e8f0fb;
        color: #1a3f73;
        border-bottom: 1px solid #c7d7fe;
        font-size: 14px;
      }
      .nvb span { flex: 1; }
      .nvb .enc-btn { padding: 4px 14px; }
    `,
  ],
})
export class NewVersionBannerComponent implements OnInit {
  constructor(public version: AppVersionService) {}

  ngOnInit() {
    this.version.start();
  }
}
