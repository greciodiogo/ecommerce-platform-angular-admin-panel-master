import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { Observable, combineLatest, of } from 'rxjs';
import { catchError, distinctUntilChanged, map, shareReplay, switchMap } from 'rxjs/operators';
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
  readonly perms$: Observable<UserPermissions | null> = this.store.select(selectUser).pipe(
    map((u) => (u as { id?: number } | null)?.id ?? null),
    distinctUntilChanged(),
    switchMap((id) =>
      id
        ? this.http.get<{ mode: 'shadow' | 'enforce'; permissions: string[] }>(`${environment.apiUrl}/permissions/me`, { withCredentials: true }).pipe(
            map((r) => ({ mode: r.mode, keys: new Set(r.permissions) })),
            catchError(() => of(null)),
          )
        : of(null),
    ),
    shareReplay(1),
  );

  constructor(private http: HttpClient, private store: Store) {}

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
  static hasArea(p: UserPermissions, prefixes: string[]): boolean {
    for (const k of p.keys) if (prefixes.some((x) => k.startsWith(x + '.'))) return true;
    return false;
  }
}
