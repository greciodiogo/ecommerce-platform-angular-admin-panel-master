import { Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { AuthApiService, UsersApiService } from '../../../core/api';
import { UsersActions } from '../actions';
import { concatMap, exhaustMap, map, mergeMap } from 'rxjs/operators';
import { catchError, of } from 'rxjs';

/** Mensagem da API (a Nest pode mandar uma lista de mensagens de validação). */
function apiMessage(error: any): string {
  const m = error?.message;
  return Array.isArray(m) ? m.join(', ') : m;
}

@Injectable()
export class UsersEffects {
  constructor(
    private actions$: Actions,
    private usersApi: UsersApiService,
    private authApi: AuthApiService,
  ) {}

  loadUsers$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(UsersActions.loadUsers),
      exhaustMap(() =>
        this.usersApi.getUsers('exclude-customers').pipe(
          map((users) => UsersActions.loadUsersSuccess({ users })),
          catchError(({ error }) =>
            of(UsersActions.loadUsersFailure({ error: apiMessage(error) })),
          ),
        ),
      ),
    );
  });

    loadCustomers$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(UsersActions.loadCustomers),
      exhaustMap(() =>
        this.usersApi.getUsers('customers').pipe(
          map((users) => UsersActions.loadCustomersSuccess({ users })),
          catchError(({ error }) =>
            of(UsersActions.loadCustomersFailure({ error: apiMessage(error) })),
          ),
        ),
      ),
    );
  });

  addUser$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(UsersActions.addUser),
      concatMap(({ data }) =>
        this.authApi.register(data).pipe(
          map((user) => UsersActions.addUserSuccess({ user })),
          catchError(({ error }) =>
            of(UsersActions.addUserFailure({ error: apiMessage(error) })),
          ),
        ),
      ),
    );
  });

  updateUser$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(UsersActions.updateUser),
      concatMap(({ id, data }) =>
        this.usersApi.updateUser(id, data).pipe(
          map((user) => UsersActions.updateUserSuccess({ id, user })),
          catchError(({ error }) =>
            of(UsersActions.updateUserFailure({ error: apiMessage(error) })),
          ),
        ),
      ),
    );
  });

  deleteUser$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(UsersActions.deleteUser),
      mergeMap(({ id }) =>
        this.usersApi.deleteUser(id).pipe(
          map(() => UsersActions.deleteUserSuccess({ id })),
          catchError(({ error }) =>
            of(UsersActions.deleteUserFailure({ error: apiMessage(error) })),
          ),
        ),
      ),
    );
  });
}
