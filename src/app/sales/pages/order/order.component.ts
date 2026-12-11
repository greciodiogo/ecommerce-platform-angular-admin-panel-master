import { cancellationReasonLabel, needsAction, pendingAge } from '../../../shared/ui/order-labels';
import { CancelOrderDialogComponent, CancelOrderResult } from '../../components/cancel-order-dialog/cancel-order-dialog.component';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { Order } from 'src/app/core/api';
import { orderStatus } from 'src/app/shared/ui/order-labels';
import { ReturnAddDialogComponent } from '../../components/return-add-dialog/return-add-dialog.component';
import { OrdersActions, selectSelectedOrder } from '../../store';
import { ConfirmDialogComponent } from '../orders-list/orders-list.component';

@Component({
  selector: 'app-order',
  templateUrl: './order.component.html',
  styleUrls: ['./order.component.scss'],
})
export class OrderComponent implements OnInit, OnDestroy {
  order$ = this.store.select(selectSelectedOrder);

  constructor(private store: Store, private route: ActivatedRoute, private dialog: MatDialog, private router: Router) {}

  ngOnInit() {
    this.store.dispatch(
      OrdersActions.selectOrder({
        orderId: parseInt(this.route.snapshot.paramMap.get('id') ?? '0') || null,
      }),
    );
  }

  ngOnDestroy() {
    this.store.dispatch(OrdersActions.selectOrder({ orderId: null }));
  }

  itemsTotal(order: Order): number {
    return (order.items || []).reduce((sum, i) => sum + i.price * (i.quantity || 1), 0);
  }

  orderTotal(order: Order): number {
    return this.itemsTotal(order) + (order.delivery?.price || 0) + (order.payment?.method?.price || 0);
  }

  reasonLabel(v: string) {
    return cancellationReasonLabel(v);
  }

  needsAction(order: Order) {
    return needsAction(order);
  }

  age(order: Order) {
    return pendingAge(order);
  }

  updateStatus(order: Order, status: Order.StatusEnum) {
    if (status === 'cancelled') {
      this.dialog
        .open<CancelOrderDialogComponent, any, CancelOrderResult>(CancelOrderDialogComponent, {
          data: { orderNumber: order.order_number || '#' + order.id },
          width: '520px',
        })
        .afterClosed()
        .subscribe((r) => {
          if (r) this.store.dispatch(OrdersActions.updateOrder({ orderId: order.id, data: { status, ...r } as any }));
        });
      return;
    }
    this.dialog
      .open(ConfirmDialogComponent, {
        data: {
          message: `Mudar a encomenda ${order.order_number || '#' + order.id} para "${orderStatus(status).label}"?`,
          confirmText: 'Sim, mudar',
          cancelText: 'Cancelar',
        },
      })
      .afterClosed()
      .subscribe((ok) => {
        if (ok) {
          this.store.dispatch(OrdersActions.updateOrder({ orderId: order.id, data: { status } }));
        }
      });
  }

  addReturn(order: Order) {
    this.dialog
      .open(ReturnAddDialogComponent, { data: { orderId: order.id }, width: '360px' })
      .afterClosed()
      .subscribe(async (result) => {
        if (result) {
          await this.router.navigate(['/sales/returns']);
        }
      });
  }
}
