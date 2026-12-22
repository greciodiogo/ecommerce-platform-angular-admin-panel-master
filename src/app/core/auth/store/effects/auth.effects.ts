import { Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import * as AuthActions from '../actions/auth.actions';
import * as LoginActions from '../actions/login.actions';
import { exhaustMap, map, switchMap, tap } from 'rxjs/operators';
import { AuthApiService, UsersApiService } from '../../../api';
import { catchError, from, of } from 'rxjs';
import { Router } from '@angular/router';
import { FcmService } from '../../../../services/fcm.service';
import { CoreAuthService, CORE_ROLES } from '../../core/core-auth.service';
import { RETURN_URL_KEY, SessionTimeoutService } from '../../session/session-timeout.service';

@Injectable()
export class AuthEffects {
  constructor(
    private actions$: Actions,
    private authApi: AuthApiService,
    private usersApi: UsersApiService,
    private router: Router,
    private fcmService: FcmService,
    private coreAuth: CoreAuthService,
    private sessionTimeout: SessionTimeoutService,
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
        tap(() => {
          // Sem token do Core não forçamos logout aqui: o interceptor pede login só ao gravar no Core
          // Register pending FCM token after successful login check
          this.fcmService.registerPendingToken();
          void this.sessionTimeout.start();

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
          void this.sessionTimeout.start();

          // Sessão expirada a meio do trabalho: volta à página onde estava
          let returnUrl = '/';
          try {
            returnUrl = sessionStorage.getItem(RETURN_URL_KEY) || '/';
            sessionStorage.removeItem(RETURN_URL_KEY);
          } catch {
            /* sem sessionStorage */
          }
          this.router.navigateByUrl(returnUrl.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/');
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
          this.sessionTimeout.stop();
          this.coreAuth.clear();
          this.router.navigate(['/login']);
        }),
        // primeiro tira o token de notificações deste browser (ainda com a sessão aberta), depois termina a sessão
        exhaustMap(() =>
          from(this.fcmService.unregisterCurrentToken()).pipe(
            catchError(() => of(null)),
            switchMap(() => this.authApi.logout().pipe(catchError(() => of(null)))),
          ),
        ),
      );
    },
    { dispatch: false },
  );
}
