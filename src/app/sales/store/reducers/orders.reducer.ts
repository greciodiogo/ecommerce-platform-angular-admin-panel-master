import { createReducer, on } from '@ngrx/store';
import { Order } from '../../../core/api';
import { OrdersActions } from '../actions';

export const ordersFeatureKey = 'orders';

export interface State {
  list: Order[];
  /** Vendas (GET /orders/sales): lista própria, para não misturar com as encomendas. */
  sales: Order[];
  /** false enquanto o pedido da lista está em curso (evita mostrar dados antigos). */
  ordersLoaded: boolean;
  salesLoaded: boolean;
  selectedOrderId: number | null;
}

export const initialState: State = {
  list: [],
  sales: [],
  ordersLoaded: false,
  salesLoaded: false,
  selectedOrderId: null,
};

export const reducer = createReducer(
  initialState,
  on(OrdersActions.loadOrders, (state): State => ({ ...state, ordersLoaded: false })),
  on(
    OrdersActions.loadOrdersSuccess,
    (state, { orders }): State => ({
      ...state,
      list: orders,
      ordersLoaded: true,
    }),
  ),
  on(OrdersActions.loadOrdersFailure, (state): State => ({ ...state, ordersLoaded: true })),
  on(OrdersActions.loadSales, (state): State => ({ ...state, salesLoaded: false })),
  on(
    OrdersActions.loadSalesSuccess,
    (state, { orders }): State => ({
      ...state,
      sales: orders,
      salesLoaded: true,
    }),
  ),
  on(OrdersActions.loadSalesFailure, (state): State => ({ ...state, salesLoaded: true })),
  on(
    OrdersActions.selectOrder,
    (state, { orderId }): State => ({
      ...state,
      selectedOrderId: orderId,
    }),
  ),
  on(
    OrdersActions.getOrderSuccess,
    (state, { order }): State => ({
      ...state,
      list: state.list.map((o) => (o.id === order.id ? order : o)),
    }),
  ),
  on(
    OrdersActions.createOrderSuccess,
    (state, { order }): State => ({
      ...state,
      list: [...state.list, order],
    }),
  ),
  on(
    OrdersActions.updateOrderSuccess,
    (state, { orderId, order }): State => ({
      ...state,
      list: state.list.map((o) => (o.id === orderId ? order : o)),
    }),
  ),
);
