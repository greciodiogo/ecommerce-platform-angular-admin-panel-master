import { AfterViewInit, Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Store } from '@ngrx/store';
import { Subscription } from 'rxjs';
import { OperationLog } from '../../model/operation-log.model';
import { actionInfo, entityLabel } from '../../shared-labels';
import { OperationsActions } from '../../store/actions';
import { selectLogsList } from '../../store/selectors/logs.selectors';

type Log = OperationLog & { userName?: string };

@Component({
  selector: 'app-logs-list',
  templateUrl: './logs-list.component.html',
  styleUrls: ['./logs-list.component.scss'],
})
export class LogsListComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  dataSource = new MatTableDataSource<Log>();
  readonly columns = ['expand', 'timestamp', 'user', 'action', 'entity', 'description'];
  expandedId: number | null = null;
  loading = true;

  users: string[] = [];
  entities: string[] = [];
  filters = { user: '', action: '', entity: '', from: '', to: '', q: '' };

  private sub?: Subscription;

  constructor(private store: Store) {}

  ngOnInit() {
    this.dataSource.filterPredicate = (l, f) => {
      const p = JSON.parse(f) as typeof this.filters;
      if (p.user && this.userOf(l) !== p.user) return false;
      if (p.action && l.action !== p.action) return false;
      if (p.entity && l.entity !== p.entity) return false;
      const t = new Date(l.timestamp).getTime();
      if (p.from && t < new Date(p.from + 'T00:00:00').getTime()) return false;
      if (p.to && t > new Date(p.to + 'T23:59:59').getTime()) return false;
      if (!p.q) return true;
      return [l.description, l.entityId, this.userOf(l), l.entity].filter(Boolean).join(' ').toLowerCase().includes(p.q.toLowerCase());
    };
    this.dataSource.sortingDataAccessor = (l, col) => {
      switch (col) {
        case 'timestamp': return new Date(l.timestamp).getTime();
        case 'user': return this.userOf(l).toLowerCase();
        default: return (l as any)[col] ?? '';
      }
    };
    this.sub = this.store.select(selectLogsList).subscribe((logs) => {
      const list = (logs || []) as Log[];
      this.dataSource.data = list;
      this.users = [...new Set(list.map((l) => this.userOf(l)))].sort();
      this.entities = [...new Set(list.map((l) => l.entity).filter(Boolean))].sort();
      if (list.length) this.loading = false;
    });
    this.store.dispatch(OperationsActions.loadLogs());
    setTimeout(() => (this.loading = false), 8000);
  }

  ngAfterViewInit() {
    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  applyFilters() {
    this.dataSource.filter = JSON.stringify(this.filters);
    this.expandedId = null;
    this.paginator?.firstPage();
  }

  clear() {
    this.filters = { user: '', action: '', entity: '', from: '', to: '', q: '' };
    this.applyFilters();
  }

  toggle(l: Log, e?: Event) {
    e?.stopPropagation();
    this.expandedId = this.expandedId === l.id ? null : l.id;
  }

  userOf(l: Log): string {
    return (l.userName || '').trim() || `#${l.userId}`;
  }

  action(a: string) {
    return actionInfo(a);
  }

  entity(e: string) {
    return entityLabel(e);
  }

  /** Campos alterados (body do pedido), sem os segredos já tapados pela API. */
  fields(l: Log): { k: string; v: string }[] {
    const body = l.details?.body;
    if (!body || typeof body !== 'object') return [];
    return Object.entries(body)
      .slice(0, 12)
      .map(([k, v]) => ({ k, v: typeof v === 'object' ? JSON.stringify(v) : String(v) }));
  }
}
