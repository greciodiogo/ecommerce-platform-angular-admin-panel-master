import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { Observable, Subject, combineLatest, fromEvent, merge, of, timer } from 'rxjs';
import { MatSnackBar } from '@angular/material/snack-bar';
import { catchError, distinctUntilChanged, exhaustMap, map, shareReplay, switchMap, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { selectUser } from '../auth/store';

export interface UserPermissions {
  /** shadow: ainda manda o perfil fixo; enforce: mandam as permissões */
  mode: 'shadow' | 'enforce';
  keys: Set<string>;
}

/** Permissões efetivas de quem está autenticado (GET /permissions/me), para menus e botões. */
@Injectable({ providedIn: 'root' })
export class UserPermissionsService {
  private refresh$ = new Subject<void>();
  private last: UserPermissions | null = null;

  /**
   * Volta a ler as permissões a cada minuto, quando a janela volta a ter foco e quando alguém as muda aqui:
   * menus e botões acompanham as alterações do super admin/admin sem ser preciso sair e entrar.
   */
  readonly perms$: Observable<UserPermissions | null> = this.store.select(selectUser).pipe(
    map((u) => (u as { id?: number } | null)?.id ?? null),
    distinctUntilChanged(),
    switchMap((id) =>
      id
        ? merge(timer(0, 60000), fromEvent(window, 'focus'), this.refresh$).pipe(
            exhaustMap(() =>
              this.http.get<{ mode: 'shadow' | 'enforce'; permissions: string[] }>(`${environment.apiUrl}/permissions/me`, { withCredentials: true }).pipe(
                map((r): UserPermissions => ({ mode: r.mode, keys: new Set(r.permissions) })),
                catchError(() => of(this.last)),
              ),
            ),
            distinctUntilChanged((a, b) => signature(a) === signature(b)),
            tap((p) => {
              if (this.last && p && signature(this.last) !== signature(p)) {
                this.snack.open('As tuas permissões foram atualizadas', 'OK', { duration: 5000 });
              }
              this.last = p;
            }),
          )
        : of(null).pipe(tap(() => (this.last = null))),
    ),
    shareReplay(1),
  );

  /** Ler já (ex.: logo depois de guardar no ecrã de permissões) */
  refresh() {
    this.refresh$.next();
  }

  constructor(private http: HttpClient, private store: Store, private snack: MatSnackBar) {}

  /**
   * Pode usar uma ação (botão)? Com as permissões ligadas (enforce) manda a chave ("CashoutsAdmin.refund");
   * em modo sombra, ou para o super admin, continua a valer o perfil.
   */
  can$(key: string, roles: string[]): Observable<boolean> {
    return combineLatest([this.store.select(selectUser), this.perms$]).pipe(
      map(([u, p]) => {
        const user = u as { role?: string; superAdmin?: boolean } | null;
        const byRole = !!user?.role && roles.includes(user.role);
        if (user?.superAdmin) return byRole;
        if (p?.mode === 'enforce') return p.keys.has(key);
        return byRole;
      }),
      distinctUntilChanged(),
    );
  }

  /** true se tem pelo menos uma permissão de alguma das áreas (prefixos "Orders", "Products"…) */
  /** Tem esta permissão? (o super admin tem sempre tudo) — para funcionalidades que seguem só a grelha */
  hasKey$(key: string): Observable<boolean> {
    return combineLatest([this.store.select(selectUser), this.perms$]).pipe(
      map(([u, p]) => !!(u as { superAdmin?: boolean } | null)?.superAdmin || !!p?.keys.has(key)),
      distinctUntilChanged(),
    );
  }

  static hasArea(p: UserPermissions, prefixes: string[]): boolean {
    for (const k of p.keys) if (prefixes.some((x) => k.startsWith(x + '.'))) return true;
    return false;
  }
}

function signature(p: UserPermissions | null): string {
  return p ? p.mode + '|' + [...p.keys].sort().join(',') : '';
}
