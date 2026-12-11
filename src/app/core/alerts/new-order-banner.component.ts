import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { Subscription } from 'rxjs';
import { selectUserRole } from '../auth/store';
import { NewOrderAlertService } from './new-order-alert.service';

const PROMPT_DISMISSED = 'enc:alerts-prompt-dismissed';

/** Faixa no topo de todas as páginas: encomendas novas por ver + pedido para ativar alertas do computador */
@Component({
  selector: 'app-new-order-banner',
  template: `
    <ng-container *ngIf="enabled">
      <div class="nob" *ngIf="(alerts.unseen$ | async) as list" [class.is-on]="list.length" role="alert" aria-live="assertive">
        <ng-container *ngIf="list.length">
          <span class="nob-bell" aria-hidden="true"><mat-icon fontSet="material-icons-outlined">notifications_active</mat-icon></span>
          <div class="nob-text">
            <strong>{{ list.length === 1 ? 'Nova encomenda' : list.length + ' novas encomendas' }} à espera</strong>
            <span>{{ summary(list) }}</span>
          </div>
          <div class="nob-actions">
            <button type="button" class="nob-icon" (click)="alerts.toggleSound()" [attr.aria-label]="(alerts.soundOn$ | async) ? 'Desligar som' : 'Ligar som'" [title]="(alerts.soundOn$ | async) ? 'Som ligado (toca a cada minuto até ver)' : 'Som desligado'">
              <mat-icon fontSet="material-icons-outlined">{{ (alerts.soundOn$ | async) ? 'volume_up' : 'volume_off' }}</mat-icon>
            </button>
            <button type="button" class="enc-btn enc-btn-sm" (click)="alerts.acknowledgeAll()">Dispensar</button>
            <button type="button" class="enc-btn enc-btn-sm enc-btn-primary" (click)="open(list)">Ver {{ list.length === 1 ? 'encomenda' : 'encomendas' }}</button>
          </div>
        </ng-container>
      </div>

      <div class="nob-prompt" *ngIf="showPrompt && (alerts.permission$ | async) === 'default'" role="note">
        <mat-icon fontSet="material-icons-outlined" aria-hidden="true">desktop_windows</mat-icon>
        <span>Ative os <strong>alertas no computador</strong> para saber de encomendas novas mesmo com o painel noutra janela.</span>
        <button type="button" class="enc-btn enc-btn-sm enc-btn-primary" (click)="alerts.enableSystemAlerts(); alerts.test()">Ativar alertas</button>
        <button type="button" class="nob-icon" aria-label="Agora não" (click)="dismissPrompt()"><mat-icon fontSet="material-icons-outlined">close</mat-icon></button>
      </div>
    </ng-container>
  `,
  styles: [
    `
      .nob { display: none; }
      .nob.is-on {
        display: flex; align-items: center; gap: 12px; padding: 10px 24px;
        background: #fff4d6; border-bottom: 1px solid #f3cf72; color: #4a3200;
        animation: nob-pulse 1.6s ease-in-out infinite;
      }
      @keyframes nob-pulse { 0%, 100% { background: #fff4d6; } 50% { background: #ffe39a; } }
      @media (prefers-reduced-motion: reduce) { .nob.is-on { animation: none; } }
      .nob-bell { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 17px; background: #e8aa1d; color: #1f1600; flex: none; }
      .nob-text { display: flex; flex-direction: column; min-width: 0; flex: 1; }
      .nob-text strong { font-size: 14px; }
      .nob-text span { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .nob-actions { display: flex; align-items: center; gap: 8px; flex: none; }
      .nob-icon { border: 0; background: transparent; cursor: pointer; color: inherit; display: grid; place-items: center; padding: 4px; border-radius: 6px; }
      .nob-icon:hover { background: rgba(0, 0, 0, 0.06); }
      .nob-prompt { display: flex; align-items: center; gap: 10px; padding: 8px 24px; background: #eef4ff; border-bottom: 1px solid #c7d7fe; color: #1d3f8a; font-size: 13px; }
      .nob-prompt span { flex: 1; }
      @media (max-width: 700px) { .nob.is-on { flex-wrap: wrap; padding: 10px 14px; } .nob-actions { width: 100%; justify-content: flex-end; } }
    `,
  ],
})
export class NewOrderBannerComponent implements OnInit, OnDestroy {
  enabled = false;
  showPrompt = localStorage.getItem(PROMPT_DISMISSED) !== '1';
  private sub?: Subscription;

  constructor(public alerts: NewOrderAlertService, private store: Store, private router: Router) {}

  ngOnInit() {
    // Só a equipa que gere encomendas (admin e manager)
    this.sub = this.store.select(selectUserRole).subscribe((role) => {
      this.enabled = role === 'admin' || role === 'manager';
      if (this.enabled) this.alerts.start();
      else this.alerts.stop();
    });
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  summary(list: { number: string; name?: string }[]) {
    return list
      .slice(0, 3)
      .map((o) => (o.name ? `${o.number} (${o.name})` : o.number))
      .join(', ') + (list.length > 3 ? ` e mais ${list.length - 3}` : '');
  }

  open(list: { id: number }[]) {
    if (list.length === 1) this.router.navigate(['/sales/orders', list[0].id]);
    else this.router.navigate(['/sales/orders'], { queryParams: { fila: 1 } });
    this.alerts.acknowledgeAll();
  }

  dismissPrompt() {
    localStorage.setItem(PROMPT_DISMISSED, '1');
    this.showPrompt = false;
  }
}
