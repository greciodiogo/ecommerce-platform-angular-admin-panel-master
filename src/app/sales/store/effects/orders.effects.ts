import { Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { OrdersApiService } from '../../../core/api';
import { OrdersActions } from '../actions';
import { concatMap, exhaustMap, filter, map, switchMap, tap } from 'rxjs/operators';
import { catchError, of } from 'rxjs';
import { MatSnackBar } from '@angular/material/snack-bar';

/** Mensagem da API (a Nest pode mandar uma lista de mensagens de validação). */
function apiMessage(error: any, fallback: string): string {
  const m = error?.message;
  if (Array.isArray(m)) return m.join(', ');
  return typeof m === 'string' && m ? m : fallback;
}

@Injectable()
export class OrdersEffects {
  constructor(private actions$: Actions, private ordersApi: OrdersApiService, private snackBar: MatSnackBar) {}

  loadOrders$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(OrdersActions.loadOrders),
      // switchMap: se os filtros mudarem a meio do carregamento, vale o último pedido
      switchMap((action) =>
        this.ordersApi.getOrders(
          action.filters?.orderNumber,
          undefined,
          action.filters?.status,
          undefined,
          undefined,
          action.filters?.date,
          undefined,
          action.filters?.shopName
        ).pipe(
          map((orders) => OrdersActions.loadOrdersSuccess({ orders })),
          catchError(({ error }) =>
            of(OrdersActions.loadOrdersFailure({ error: error?.message })),
          ),
        ),
      ),
    );
  });


  loadSales$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(OrdersActions.loadSales),
      exhaustMap(() =>
        this.ordersApi.getSales().pipe(
          map((orders) => OrdersActions.loadSalesSuccess({ orders })),
          catchError(({ error }) =>
            of(OrdersActions.loadSalesFailure({ error: error?.message })),
          ),
        ),
      ),
    );
  });

  getOrder$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(OrdersActions.getOrder),
      exhaustMap(({ orderId }) =>
        this.ordersApi.getOrder(orderId).pipe(
          map((order) => OrdersActions.getOrderSuccess({ order })),
          catchError(({ error }) =>
            of(OrdersActions.getOrderFailure({ error: error?.message })),
          ),
        ),
      ),
    );
  });

  selectOrder$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(OrdersActions.selectOrderNumber),
      filter(({ orderId }) => orderId !== null),
      map(({ orderId }) => OrdersActions.getOrder({ orderId })),
    );
  });

  createOrder$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(OrdersActions.createOrder),
      exhaustMap(({ data }) =>
        this.ordersApi.createOrder(data).pipe(
          map((newOrder) =>
            OrdersActions.createOrderSuccess({ order: newOrder }),
          ),
          catchError(({ error }) =>
            of(OrdersActions.createOrderFailure({ error: error?.message })),
          ),
        ),
      ),
    );
  });

  updateOrder$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(OrdersActions.updateOrder),
      // concatMap: alterações seguidas (ex.: várias encomendas na lista) não se perdem
      concatMap(({ orderId, data }) =>
        this.ordersApi.updateOrder(orderId, data).pipe(
          map((updatedOrder) =>
            OrdersActions.updateOrderSuccess({ orderId, order: updatedOrder }),
          ),
          catchError(({ error }) =>
            of(OrdersActions.updateOrderFailure({ error: apiMessage(error, 'Não foi possível atualizar a encomenda.') })),
          ),
        ),
      ),
    );
  });

  /** Erro ao mudar a encomenda: mostra a mensagem da API (antes falhava em silêncio). */
  updateOrderFailure$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(OrdersActions.updateOrderFailure),
        tap(({ error }) => this.snackBar.open(error || 'Não foi possível atualizar a encomenda.', 'Fechar', { duration: 6000, panelClass: ['error-snackbar'] })),
      ),
    { dispatch: false },
  );
}
