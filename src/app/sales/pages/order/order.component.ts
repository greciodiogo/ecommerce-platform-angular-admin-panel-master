import { cancellationReasonLabel, claimedAge, isClaimed, needsAction, pendingAge } from '../../../shared/ui/order-labels';
import { OrderClaimService } from '../../services/order-claim.service';
import { NewOrderAlertService } from '../../../core/alerts/new-order-alert.service';
import { selectUser } from 'src/app/core/auth/store';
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

  me$ = this.store.select(selectUser);
  claiming = false;
  claimError = '';

  constructor(
    private store: Store,
    private route: ActivatedRoute,
    private dialog: MatDialog,
    private router: Router,
    private claims: OrderClaimService,
    private alerts: NewOrderAlertService,
  ) {}

  isClaimed(order: Order) {
    return isClaimed(order);
  }

  claimedAge(order: Order) {
    return claimedAge(order);
  }

  claim(order: Order, takeOver = false) {
    const run = () => {
      this.claiming = true;
      this.claimError = '';
      this.claims.claim(order.id, takeOver).subscribe({
        next: (o) => {
          this.claiming = false;
          this.store.dispatch(OrdersActions.getOrderSuccess({ order: o }));
          this.alerts.refresh();
        },
        error: (e) => {
          this.claiming = false;
          this.claimError = [].concat(e?.error?.message || 'Não foi possível assumir.').join(' ');
        },
      });
    };
    if (!takeOver) return run();
    this.dialog
      .open(ConfirmDialogComponent, {
        data: { message: `Esta encomenda está com ${(order as any).claimedByName || 'outra pessoa'}. Passar para si?`, confirmText: 'Sim, passar para mim' },
      })
      .afterClosed()
      .subscribe((ok) => ok && run());
  }

  release(order: Order) {
    this.claims.release(order.id).subscribe({
      next: (o) => {
        this.store.dispatch(OrdersActions.getOrderSuccess({ order: o }));
        this.alerts.refresh();
      },
      error: (e) => (this.claimError = [].concat(e?.error?.message || 'Não foi possível largar.').join(' ')),
    });
  }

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
