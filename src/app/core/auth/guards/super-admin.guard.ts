import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Store } from '@ngrx/store';
import { Observable, map, of, skipWhile, switchMap, take } from 'rxjs';
import { selectAuthUserState } from '../store';
import { UserPermissionsService } from '../../permissions/user-permissions.service';
import { areaLink, lockedAreaGranted } from '../../permissions/nav-access';

/**
 * Páginas de funcionalidades bloqueadas: o super admin entra sempre; os outros só se o super admin
 * tiver tirado o cadeado e dado a permissão. Sem acesso voltam ao início, sem aviso.
 */
@Injectable({ providedIn: 'root' })
export class SuperAdminGuard implements CanActivate {
  constructor(private store: Store, private router: Router, private userPermissions: UserPermissionsService) {}

  canActivate(_route?: ActivatedRouteSnapshot, state?: RouterStateSnapshot): Observable<boolean | UrlTree> {
    const deny = this.router.parseUrl('/');
    return this.store.select(selectAuthUserState).pipe(
      skipWhile((s) => !s.checked),
      take(1),
      switchMap((s): Observable<boolean | UrlTree> => {
        if ((s.user as { superAdmin?: boolean } | null)?.superAdmin) return of(true);
        if (!s.user) return of(deny);
        const link = areaLink(state?.url || '/');
        return this.userPermissions.perms$.pipe(
          take(1),
          map((perms) => (lockedAreaGranted(link, perms) ? true : deny)),
        );
      }),
    );
  }
}
