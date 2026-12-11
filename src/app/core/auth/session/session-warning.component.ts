import { Component } from '@angular/core';
import { SessionTimeoutService } from './session-timeout.service';

/** Aviso "A sua sessão vai terminar" (2 min antes) */
@Component({
  selector: 'app-session-warning',
  template: `
    <div class="sw-backdrop" *ngIf="session.warning$ | async as w">
      <div class="sw-card" role="alertdialog" aria-modal="true" aria-labelledby="sw-title" aria-describedby="sw-text">
        <span class="sw-icon"><mat-icon fontSet="material-icons-outlined" aria-hidden="true">timer</mat-icon></span>
        <h2 id="sw-title">{{ w.kind === 'idle' ? 'Ainda está aí?' : 'A sessão vai terminar' }}</h2>
        <p id="sw-text" *ngIf="w.kind === 'idle'">
          Por segurança, a sessão termina por inatividade dentro de <strong>{{ format(w.secondsLeft) }}</strong>.
        </p>
        <p id="sw-text" *ngIf="w.kind === 'max'">
          A sessão atingiu a duração máxima e termina às <strong>{{ w.endsAt | date: 'HH:mm' }}</strong>
          ({{ format(w.secondsLeft) }}). Guarde o que estiver a fazer; depois entre de novo e volta a esta página.
        </p>
        <div class="sw-actions">
          <button type="button" class="enc-btn" (click)="session.endNow()">Terminar sessão</button>
          <button type="button" class="enc-btn enc-btn-primary" *ngIf="w.kind === 'idle'" (click)="session.keepAlive()" cdkFocusInitial>
            Continuar sessão
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .sw-backdrop { position: fixed; inset: 0; z-index: 2000; background: rgba(16, 24, 40, 0.45); display: grid; place-items: center; padding: 16px; }
      .sw-card { width: 100%; max-width: 420px; background: #fff; border-radius: 14px; padding: 24px; box-shadow: 0 20px 48px rgba(16, 24, 40, 0.25); text-align: center; }
      .sw-icon { display: inline-grid; place-items: center; width: 48px; height: 48px; border-radius: 24px; background: #fff4d6; color: #b7791f; margin-bottom: 8px; }
      h2 { margin: 4px 0 8px; font-size: 18px; }
      p { margin: 0 0 18px; color: #475467; font-size: 14px; line-height: 1.5; }
      .sw-actions { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
    `,
  ],
})
export class SessionWarningComponent {
  constructor(public session: SessionTimeoutService) {}

  format(s: number) {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m ? `${m}:${String(r).padStart(2, '0')} min` : `${r} s`;
  }
}
