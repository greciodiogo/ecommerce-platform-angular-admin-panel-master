import { Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import * as AuthActions from '../actions/auth.actions';
import * as LoginActions from '../actions/login.actions';
import { exhaustMap, map, switchMap, tap } from 'rxjs/operators';
import { AuthApiService, UsersApiService } from '../../../api';
import { catchError, of } from 'rxjs';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { FcmService } from '../../../../services/fcm.service';
import { CoreAuthService, CORE_ROLES } from '../../core/core-auth.service';

@Injectable()
export class AuthEffects {
  constructor(
    private actions$: Actions,
    private authApi: AuthApiService,
    private usersApi: UsersApiService,
    private router: Router,
    private fcmService: FcmService,
    private coreAuth: CoreAuthService,
    private store: Store,
  ) {}

  loginCheck$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AuthActions.loginCheck),
      exhaustMap(() =>
        this.usersApi.getCurrentUser().pipe(
          map((user) => AuthActions.loginCheckSuccess({ user })),
          catchError(() => of(AuthActions.logout())),
        ),
      ),
    );
  });

  loginCheckSuccess$ = createEffect(
    () => {
      return this.actions$.pipe(
        ofType(AuthActions.loginCheckSuccess),
        tap(({ user }) => {
          // Sessões antigas sem token do Core: pedir login de novo (uma vez)
          if (CORE_ROLES.includes(user.role) && !this.coreAuth.token) {
            this.store.dispatch(AuthActions.logout());
            return;
          }
          // Register pending FCM token after successful login check
          this.fcmService.registerPendingToken();
          
          if (this.router.url === '/login') {
            this.router.navigate(['/']);
          }
        }),
      );
    },
    { dispatch: false },
  );

  login$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(LoginActions.login),
      map((action) => action.data),
      exhaustMap((data) =>
        this.authApi.login(data).pipe(
          // Login também no Core (JWT) para as rotas do portal-api; não bloqueia o login
          switchMap((user) =>
            (CORE_ROLES.includes(user.role)
              ? this.coreAuth.login(data.email, data.password)
              : of(false)
            ).pipe(map(() => AuthActions.loginSuccess({ user }))),
          ),
          catchError(({ error }) =>
            of(AuthActions.loginFailure({ error: error.message })),
          ),
        ),
      ),
    );
  });

  loginSuccess$ = createEffect(
    () => {
      return this.actions$.pipe(
        ofType(AuthActions.loginSuccess),
        tap(() => {
          // Register pending FCM token after successful login
          this.fcmService.registerPendingToken();
          
          this.router.navigate(['/']);
        }),
      );
    },
    { dispatch: false },
  );

  logout$ = createEffect(
    () => {
      return this.actions$.pipe(
        ofType(AuthActions.logout),
        tap(() => {
          this.coreAuth.clear();
          this.router.navigate(['/login']);
        }),
        exhaustMap(() =>
          this.authApi.logout().pipe(catchError(() => of(null))),
        ),
      );
    },
    { dispatch: false },
  );
}
