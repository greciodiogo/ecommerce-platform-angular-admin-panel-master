import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, map, shareReplay } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { BUILD_INFO } from '../../../environments/build-info';
import { APP_ENV } from '../env/app-env';

export interface VersionInfo {
  version: string;
  commit: string;
  builtAt?: string;
}

const CHECK_EVERY_MS = 5 * 60 * 1000;

export const versionLabel = (v?: VersionInfo | null) => (v ? `${v.version} · ${v.commit}` : '—');

/**
 * Versão do painel (gerada no build: data · commit) e da API.
 * De 5 em 5 minutos (e ao voltar ao separador) vê se saiu uma versão nova do painel.
 */
@Injectable({ providedIn: 'root' })
export class AppVersionService implements OnDestroy {
  readonly admin: VersionInfo = BUILD_INFO;
  readonly env = APP_ENV;
  /** true quando o servidor já tem uma versão do painel diferente da que está aberta */
  readonly updateAvailable$ = new BehaviorSubject<boolean>(false);
  readonly api$: Observable<VersionInfo | null> = this.http
    .get<VersionInfo>(`${environment.apiUrl}/version`)
    .pipe(catchError(() => of(null)), shareReplay(1));

  private timer?: ReturnType<typeof setInterval>;
  private readonly onVisible = () => document.visibilityState === 'visible' && this.check();

  constructor(private http: HttpClient, private zone: NgZone) {}

  /** Começa a verificar (só em builds reais: em desenvolvimento não há version.json) */
  start() {
    if (this.timer || this.admin.commit === 'local') return;
    this.zone.runOutsideAngular(() => {
      this.timer = setInterval(() => this.check(), CHECK_EVERY_MS);
      document.addEventListener('visibilitychange', this.onVisible);
    });
    this.check();
  }

  check() {
    fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((v: VersionInfo | null) => {
        if (v?.commit && v.commit !== this.admin.commit && !this.updateAvailable$.value) {
          this.zone.run(() => this.updateAvailable$.next(true));
        }
      })
      .catch(() => undefined);
  }

  reload() {
    location.reload();
  }

  /** Texto para colar numa mensagem ao suporte */
  supportText(api: VersionInfo | null): string {
    return `Painel ${versionLabel(this.admin)} | API ${versionLabel(api)} | ${this.env}`;
  }

  apiLabel$ = this.api$.pipe(map((v) => versionLabel(v)));

  ngOnDestroy() {
    if (this.timer) clearInterval(this.timer);
    document.removeEventListener('visibilitychange', this.onVisible);
  }
}
