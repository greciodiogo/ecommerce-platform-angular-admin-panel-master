import {
  AfterViewInit,
  Component,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { Store } from '@ngrx/store';
import { ReturnsActions, selectReturnsListWithItems } from '../../store';
import { MatTableDataSource } from '@angular/material/table';
import { Return } from '../../../core/api';
import { MatSort } from '@angular/material/sort';
import { firstValueFrom, Subscription } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { ReturnAddDialogComponent } from '../../components/return-add-dialog/return-add-dialog.component';
import { MatPaginator } from '@angular/material/paginator';
import { selectUserRole } from 'src/app/core/auth/store';

@Component({
  selector: 'app-returns-list',
  templateUrl: './returns-list.component.html',
  styleUrls: ['./returns-list.component.scss'],
})
export class ReturnsListComponent implements OnInit, OnDestroy, AfterViewInit {
  returns$ = this.store.select(selectReturnsListWithItems);
  dataSource = new MatTableDataSource<Return>();
  expandedReturn: Return | null = null;
  readonly columns = ['expand', 'id', 'created', 'order', 'itemsCount', 'itemsTotal', 'status'];
  readonly statusInfo: Record<string, { label: string; tone: string }> = {
    open: { label: 'Aberta', tone: 'pending' },
    accepted: { label: 'Aceite', tone: 'shipping' },
    rejected: { label: 'Rejeitada', tone: 'cancelled' },
    cancelled: { label: 'Cancelada', tone: 'done' },
    completed: { label: 'Concluída', tone: 'paid' },
  };
  role$ = this.store.select(selectUserRole);

  private subscription!: Subscription;

  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  constructor(private store: Store, private dialog: MatDialog) {}

  ngOnInit() {
    this.store.dispatch(ReturnsActions.loadReturns());
    this.dataSource.data = [];
  }

  ngOnDestroy() {
    this.subscription?.unsubscribe();
  }

  async ngAfterViewInit() {
    this.dataSource.data = await firstValueFrom(this.returns$);
    this.subscription = this.returns$.subscribe((returns) => {
      this.dataSource.data = returns;
    });
    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;
  }

  addReturn() {
    this.dialog.open(ReturnAddDialogComponent, {
      data: {
        orderId: null,
      },
      width: '360px',
    });
  }
}
