import { Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';
import { Store } from '@ngrx/store';
import { Observable, map, skipWhile, take } from 'rxjs';
import { selectAuthUserState } from '../store';

/** Páginas só do super admin: os outros voltam ao início, sem aviso. */
@Injectable({ providedIn: 'root' })
export class SuperAdminGuard implements CanActivate {
  constructor(private store: Store, private router: Router) {}

  canActivate(): Observable<boolean | UrlTree> {
    return this.store.select(selectAuthUserState).pipe(
      skipWhile((state) => !state.checked),
      take(1),
      map((state) => ((state.user as { superAdmin?: boolean } | null)?.superAdmin ? true : this.router.parseUrl('/'))),
    );
  }
}
