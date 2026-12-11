import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { logout } from '../store/actions/auth.actions';

const ACTIVITY_KEY = 'enc:last-activity';
export const EXPIRED_KEY = 'enc:session-expired';
export const RETURN_URL_KEY = 'enc:return-url';
/** Aviso antes de expirar */
const WARN_MS = 2 * 60 * 1000;
/** Atividade gravada no máximo a cada 10 s (rato, teclado, toque) */
const ACTIVITY_THROTTLE_MS = 10_000;
const TICK_MS = 1_000;

export interface SessionWarning {
  /** idle: por inatividade (pode continuar); max: duração máxima (novo login obrigatório) */
  kind: 'idle' | 'max';
  secondsLeft: number;
  /** Hora a que a sessão termina (duração máxima) */
  endsAt: Date;
}

interface SessionInfo {
  idleTimeoutMs: number | null;
  expiresAt: string | null;
}

/**
 * Expiração da sessão do admin: 30 min sem atividade ou 12 h desde o login.
 * A atividade é partilhada entre separadores (localStorage); 2 min antes avisa,
 * no fim termina a sessão e o login devolve o utilizador à página onde estava.
 */
@Injectable({ providedIn: 'root' })
export class SessionTimeoutService implements OnDestroy {
  readonly warning$ = new BehaviorSubject<SessionWarning | null>(null);

  private idleMs = 30 * 60 * 1000;
  private expiresAt: number | null = null;
  private timer?: ReturnType<typeof setInterval>;
  private lastWrite = 0;
  private running = false;
  private readonly onActivity = () => this.markActivity();
  private readonly events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'wheel'];

  constructor(private http: HttpClient, private store: Store, private router: Router, private zone: NgZone) {}

  /** Depois do login (ou da verificação ao abrir o admin) */
  async start() {
    if (this.running) return;
    this.running = true;
    this.markActivity(true);
    await this.refresh();
    this.zone.runOutsideAngular(() => {
      this.events.forEach((e) => window.addEventListener(e, this.onActivity, { passive: true }));
      this.timer = setInterval(() => this.tick(), TICK_MS);
    });
  }

  stop() {
    this.running = false;
    this.events.forEach((e) => window.removeEventListener(e, this.onActivity));
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    this.zone.run(() => this.warning$.next(null));
  }

  ngOnDestroy() {
    this.stop();
  }

  /** "Continuar sessão": conta como atividade e renova a sessão no servidor */
  async keepAlive() {
    this.markActivity(true);
    await this.refresh();
    this.zone.run(() => this.warning$.next(null));
  }

  /** Terminar já (botão no aviso) */
  endNow() {
    this.expire(null);
  }

  private async refresh() {
    try {
      const info = await firstValueFrom(
        this.http.get<SessionInfo>(`${environment.apiUrl}/auth/session`, { withCredentials: true }),
      );
      if (info?.idleTimeoutMs) this.idleMs = info.idleTimeoutMs;
      this.expiresAt = info?.expiresAt ? new Date(info.expiresAt).getTime() : null;
    } catch {
      /* 401 é tratado pelo interceptor; outros erros: mantém os prazos que já tinha */
    }
  }

  private markActivity(force = false) {
    const now = Date.now();
    if (!force && now - this.lastWrite < ACTIVITY_THROTTLE_MS) return;
    this.lastWrite = now;
    try {
      localStorage.setItem(ACTIVITY_KEY, String(now));
    } catch {
      /* sem localStorage */
    }
    // Atividade real fecha o aviso de inatividade
    if (this.warning$.value?.kind === 'idle') this.zone.run(() => this.warning$.next(null));
  }

  private lastActivity(): number {
    const v = Number(localStorage.getItem(ACTIVITY_KEY) || 0);
    return v || this.lastWrite || Date.now();
  }

  private tick() {
    const now = Date.now();
    const idleDeadline = this.lastActivity() + this.idleMs;
    const maxDeadline = this.expiresAt ?? Number.POSITIVE_INFINITY;
    const kind: 'idle' | 'max' = maxDeadline <= idleDeadline ? 'max' : 'idle';
    const deadline = Math.min(idleDeadline, maxDeadline);
    const left = deadline - now;

    if (left <= 0) {
      this.expire(kind);
      return;
    }
    if (left <= WARN_MS) {
      const w: SessionWarning = { kind, secondsLeft: Math.ceil(left / 1000), endsAt: new Date(deadline) };
      this.zone.run(() => this.warning$.next(w));
    } else if (this.warning$.value) {
      this.zone.run(() => this.warning$.next(null));
    }
  }

  /** Termina a sessão; reason null = o próprio utilizador escolheu sair */
  expire(reason: 'idle' | 'max' | 'server' | null) {
    if (!this.running) return;
    this.stop();
    try {
      if (reason) sessionStorage.setItem(EXPIRED_KEY, reason);
      const url = this.router.url;
      if (reason && url && !url.startsWith('/login')) sessionStorage.setItem(RETURN_URL_KEY, url);
    } catch {
      /* sem sessionStorage */
    }
    this.zone.run(() => this.store.dispatch(logout()));
  }
}
