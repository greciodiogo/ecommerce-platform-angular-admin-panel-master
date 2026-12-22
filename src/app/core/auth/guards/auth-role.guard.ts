import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Observable, map, of, skipWhile, switchMap, take } from 'rxjs';
import { Store } from '@ngrx/store';
import { User } from '../../api';
import RoleEnum = User.RoleEnum;
import { selectAuthUserState } from '../store';
import { UserPermissionsService } from '../../permissions/user-permissions.service';
import { areaLink, canAccess, isDisabledUrl } from '../../permissions/nav-access';

/**
 * Perfil da rota + permissões (mesma regra do menu): quem não tem acesso volta ao início,
 * sem perceber que a página existe.
 */
@Injectable({
  providedIn: 'root',
})
export class AuthRoleGuard implements CanActivate {
  constructor(private store: Store, private router: Router, private userPermissions: UserPermissionsService) {}

  canActivate(route: ActivatedRouteSnapshot, state?: RouterStateSnapshot): Observable<boolean | UrlTree> {
    const roles: RoleEnum[] = route.data['roles'] || [];
    const url = state?.url || '/';
    return this.store.select(selectAuthUserState).pipe(
      skipWhile((s) => !s.checked),
      take(1),
      switchMap((s): Observable<boolean | UrlTree> => {
        if (roles.length === 0) return of(true);
        if (!s.user?.role) return of(false);
        const role = s.user.role as string;
        const superAdmin = !!(s.user as { superAdmin?: boolean }).superAdmin;
        const link = areaLink(url);
        // no início só vale o perfil (evita voltar ao início em ciclo)
        if (link === '/') return of(roles.includes(s.user.role));
        // o lojista que abre uma notificação de encomenda vai para as encomendas da sua loja
        const deny = this.router.parseUrl(role === 'sales' && url.startsWith('/sales/orders') ? '/loja/encomendas' : '/');
        if (isDisabledUrl(url)) return of(deny);
        return this.userPermissions.perms$.pipe(
          take(1),
          map((perms) => (canAccess(link, roles, role, superAdmin, perms) ? true : deny)),
        );
      }),
    );
  }
}
