import {
  AfterViewInit,
  Component,
  OnDestroy,
  OnInit,
  ViewChild,
  Inject,
} from '@angular/core';
import { Store } from '@ngrx/store';
import { OrdersActions, selectOrdersListWithItems, selectOrdersLoaded } from '../../store';
import { MatTableDataSource } from '@angular/material/table';
import { Order } from '../../../core/api';
import { firstValueFrom, Subscription } from 'rxjs';
import { MatSort } from '@angular/material/sort';
import { MatPaginator } from '@angular/material/paginator';
import { selectUserRole } from 'src/app/core/auth/store';
import { FormBuilder, FormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { NotificationsService } from 'src/app/services/notification.service';
import { claimedAge, isClaimed, needsAction, orderSource, orderStatus, pendingAge } from 'src/app/shared/ui/order-labels';
import { OrderClaimService } from '../../services/order-claim.service';
import { NewOrderAlertService } from '../../../core/alerts/new-order-alert.service';
import { selectUser } from 'src/app/core/auth/store';
import { ActivatedRoute } from '@angular/router';
import { CancelOrderDialogComponent, CancelOrderResult } from '../../components/cancel-order-dialog/cancel-order-dialog.component';

/** Separador da fila de trabalho */
const ACTION = '__action';

@Component({
  selector: 'app-orders-list',
  templateUrl: './orders-list.component.html',
  styleUrls: ['./orders-list.component.scss'],
})
export class OrdersListComponent implements OnInit, AfterViewInit, OnDestroy {
  orders$ = this.store.select(selectOrdersListWithItems);
  loaded$ = this.store.select(selectOrdersLoaded);
  dataSource = new MatTableDataSource<Order>();
  private subscription!: Subscription;
  private orderCreatedSubscription!: Subscription;
  private orderUpdatedSubscription!: Subscription;
  role$ = this.store.select(selectUserRole);
  filterForm: FormGroup;

  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  displayedColumns: string[] = ['expand', 'order_number', 'customer', 'items', 'total', 'source', 'status', 'created', 'actions'];

  /** Separadores de estado (filtro no cliente, sobre a lista carregada). */
  readonly statusTabs: { value: string; label: string }[] = [
    { value: '', label: 'Todas' },
    { value: ACTION, label: 'Precisam de ação' },
    { value: 'pending', label: 'Pendentes' },
    { value: 'open', label: 'Em aberto' },
    { value: 'delivered', label: 'Entregues' },
    { value: 'confirmed', label: 'Confirmadas' },
    { value: 'cancelled', label: 'Canceladas' },
  ];
  statusFilter = '';
  search = '';
  counts: Record<string, number> = {};
  expandedId: number | null = null;
  showFilters = false;

  constructor(private store: Store, private fb: FormBuilder,
    public router: Router,
    private route: ActivatedRoute,
    private dialog: MatDialog,
    private claims: OrderClaimService,
    private alerts: NewOrderAlertService,
    private notificationsService: NotificationsService) {
    this.filterForm = this.fb.group({
      orderNumber: [''],
      date: [''],
      shopName: [''],
      status: [''],
    });
  }

  ngOnInit() {
    this.store.dispatch(OrdersActions.loadOrders({ filters: {} }));

    this.dataSource.filterPredicate = (order, filter) => {
      const { status, q } = JSON.parse(filter) as { status: string; q: string };
      if (status === ACTION) {
        if (!needsAction(order)) return false;
      } else if (status && order.status !== status) return false;
      if (!q) return true;
      const hay = [order.order_number, order.fullName, order.contactPhone, order.contactEmail, order.user?.email]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    };
    this.dataSource.sortingDataAccessor = (order, column) => {
      switch (column) {
        case 'total': return this.getOrderTotal(order);
        case 'items': return order.items?.length ?? 0;
        case 'created': return new Date(order.created).getTime();
        case 'customer': return (order.fullName || '').toLowerCase();
        default: return (order as any)[column] ?? '';
      }
    };

    // Link do resumo diário / lembretes: abre a fila
    if (this.route.snapshot.queryParamMap.get('fila')) {
      setTimeout(() => this.setStatus(ACTION));
    }

    this.subscription = this.orders$.subscribe((orders) => {
      this.dataSource.data = orders;
      this.updateCounts();
    });

    // Subscribe to real-time order created events
    this.orderCreatedSubscription = this.notificationsService.orderCreated$.subscribe((order) => {
      if (order) {
        console.log('📦 New order received in list:', order);
        // Prepend the new order to the list
        const currentData = this.dataSource.data;
        this.dataSource.data = [order, ...currentData];
        this.updateCounts();
      }
    });

    // Subscribe to real-time order updated events
    this.orderUpdatedSubscription = this.notificationsService.orderUpdated$.subscribe((order) => {
      if (order) {
        console.log('📝 Order updated in list:', order);
        // Find and update the order in the list
        const currentData = this.dataSource.data;
        const index = currentData.findIndex(o => o.id === order.id);
        if (index !== -1) {
          currentData[index] = order;
          this.dataSource.data = [...currentData];
          this.updateCounts();
        }
      }
    });
  }

  setStatus(status: string) {
    this.statusFilter = status;
    this.refilter();
    // Fila: as mais antigas primeiro
    if (this.sort) {
      const dir = status === ACTION ? 'asc' : 'desc';
      if (this.sort.active !== 'created' || this.sort.direction !== dir) {
        this.sort.sort({ id: 'created', start: dir, disableClear: true });
      }
    }
  }

  age(order: Order) {
    return pendingAge(order);
  }

  me$ = this.store.select(selectUser);
  claimingId: number | null = null;
  claimError: Record<number, string> = {};

  isClaimed(order: Order) {
    return isClaimed(order);
  }

  claimedAge(order: Order) {
    return claimedAge(order);
  }

  /** Assumir (ou passar para mim, se já estiver com outra pessoa) */
  claim(order: Order, takeOver = false, event?: Event) {
    event?.stopPropagation();
    if (takeOver) {
      const ref = this.dialog.open(ConfirmDialogComponent, {
        data: {
          message: `A encomenda ${order.order_number || '#' + order.id} está com ${(order as any).claimedByName || 'outra pessoa'}. Passar para si?`,
          confirmText: 'Sim, passar para mim',
        },
      });
      ref.afterClosed().subscribe((ok) => ok && this.doClaim(order, true));
      return;
    }
    this.doClaim(order, false);
  }

  release(order: Order, event?: Event) {
    event?.stopPropagation();
    this.claims.release(order.id).subscribe({
      next: (o) => this.replace(o),
      error: (e) => (this.claimError[order.id] = [].concat(e?.error?.message || 'Não foi possível largar.').join(' ')),
    });
  }

  private doClaim(order: Order, takeOver: boolean) {
    this.claimingId = order.id;
    delete this.claimError[order.id];
    this.claims.claim(order.id, takeOver).subscribe({
      next: (o) => {
        this.claimingId = null;
        this.replace(o);
        this.alerts.refresh();
      },
      error: (e) => {
        this.claimingId = null;
        this.claimError[order.id] = [].concat(e?.error?.message || 'Não foi possível assumir.').join(' ');
        this.alerts.refresh();
      },
    });
  }

  private replace(o: any) {
    this.store.dispatch(OrdersActions.getOrderSuccess({ order: o }));
    const data = this.dataSource.data;
    const i = data.findIndex((x) => x.id === o.id);
    if (i !== -1) {
      data[i] = { ...data[i], ...o };
      this.dataSource.data = [...data];
      this.updateCounts();
    }
  }

  needsAction(order: Order) {
    return needsAction(order);
  }

  onSearch(value: string) {
    this.search = value;
    this.refilter();
  }

  private refilter() {
    this.dataSource.filter = JSON.stringify({ status: this.statusFilter, q: this.search.trim().toLowerCase() });
    this.expandedId = null;
    this.paginator?.firstPage();
  }

  private updateCounts() {
    const counts: Record<string, number> = { '': this.dataSource.data.length };
    this.dataSource.data.forEach((o) => {
      counts[o.status] = (counts[o.status] || 0) + 1;
      if (needsAction(o)) counts[ACTION] = (counts[ACTION] || 0) + 1;
    });
    this.counts = counts;
  }

  toggle(order: Order, event?: Event) {
    event?.stopPropagation();
    this.expandedId = this.expandedId === order.id ? null : order.id;
  }

  isExpanded = (_: number, order: Order) => this.expandedId === order.id;

  clearFilters() {
    this.filterForm.reset({ orderNumber: '', date: '', shopName: '', status: '' });
    this.applyFilters();
  }

  statusLabel(status: string) {
    return orderStatus(status).label;
  }

  source(order: Order) {
    return orderSource(order.source);
  }

  getOrderTotal(order: Order): number {
    return this.getOrderItemsTotal(order) + (order.delivery?.price || 0) + (order.payment?.method?.price || 0);
  }

  applyFilters() {
    const filters = { ...this.filterForm.value };

    if (filters.date instanceof Date) {
      const date = filters.date as Date;
      // Manually construct the date string in YYYY-MM-DD format to avoid timezone issues.
      const year = date.getFullYear();
      const month = (date.getMonth() + 1).toString().padStart(2, '0');
      const day = date.getDate().toString().padStart(2, '0');
      filters.date = `${year}-${month}-${day}`;
    }

    const cleanFilters = Object.fromEntries(
      Object.entries(filters).filter(([_, value]) => value)
    );

    this.store.dispatch(OrdersActions.loadOrders({ filters: cleanFilters }));
  }

  ngOnDestroy() {
    this.subscription?.unsubscribe();
    this.orderCreatedSubscription?.unsubscribe();
    this.orderUpdatedSubscription?.unsubscribe();
  }

  ngAfterViewInit() {
    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;
  }

  openOrder(order: Order, event?: Event) {
    event?.stopPropagation();
    this.router.navigate(['/sales/orders', order.id]);
  }

  updateOrderStatus(order: Order, newStatus: Order.StatusEnum, event?: Event) {
    event?.stopPropagation();
    if (newStatus === 'cancelled') {
      this.dialog
        .open<CancelOrderDialogComponent, any, CancelOrderResult>(CancelOrderDialogComponent, {
          data: { orderNumber: order.order_number || '#' + order.id },
          width: '520px',
        })
        .afterClosed()
        .subscribe((r) => {
          if (r) this.store.dispatch(OrdersActions.updateOrder({ orderId: order.id, data: { status: newStatus, ...r } as any }));
        });
      return;
    }
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        message: `Mudar a encomenda ${order.order_number || '#' + order.id} para "${orderStatus(newStatus).label}"?`,
        confirmText: 'Sim, mudar',
        cancelText: 'Cancelar',
      },
    });
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.store.dispatch(
          OrdersActions.updateOrder({
            orderId: order.id,
            data: {
              status: newStatus,
            },
          })
        );
      }
    });
  }

  getOrderItemsTotal(order: Order): number {
    return order.items.reduce((sum, item) => sum + (item.price * (item.quantity || 1)), 0);
  }
}

@Component({
  selector: 'app-confirm-dialog',
  template: `
    <h2 mat-dialog-title>Confirmar</h2>
    <mat-dialog-content>{{ data.message }}</mat-dialog-content>
    <mat-dialog-actions align="end">
      <button class="enc-btn" type="button" mat-dialog-close>{{ data.cancelText || 'Cancelar' }}</button>
      <button class="enc-btn enc-btn-primary" type="button" [mat-dialog-close]="true">{{ data.confirmText || 'Confirmar' }}</button>
    </mat-dialog-actions>
  `,
})
export class ConfirmDialogComponent {
  constructor(
    public dialogRef: MatDialogRef<ConfirmDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {}
}
