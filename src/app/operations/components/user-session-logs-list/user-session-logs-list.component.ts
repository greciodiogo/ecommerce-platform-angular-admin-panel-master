import { AfterViewInit, Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Store } from '@ngrx/store';
import { Subscription } from 'rxjs';
import { actionInfo } from '../../shared-labels';
import { loadUserSessionLogs } from '../../store/actions/user-session-logs.actions';
import { selectUserSessionLogsList } from '../../store/selectors/user-session-logs.selectors';

interface SessionLog {
  id: number;
  userId: number;
  userName?: string;
  action: string;
  timestamp: string;
  details?: any;
}

@Component({
  selector: 'app-user-session-logs-list',
  templateUrl: './user-session-logs-list.component.html',
  styleUrls: ['./user-session-logs-list.component.scss'],
})
export class UserSessionLogsListComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  dataSource = new MatTableDataSource<SessionLog>();
  readonly columns = ['timestamp', 'user', 'action', 'role'];
  users: string[] = [];
  filters = { user: '', action: '', q: '' };
  loading = true;
  private sub?: Subscription;

  constructor(private store: Store) {}

  ngOnInit() {
    this.dataSource.filterPredicate = (l, f) => {
      const p = JSON.parse(f) as typeof this.filters;
      if (p.user && this.userOf(l) !== p.user) return false;
      if (p.action && this.action(l.action).label !== p.action) return false;
      if (!p.q) return true;
      return [this.userOf(l), this.email(l)].join(' ').toLowerCase().includes(p.q.toLowerCase());
    };
    this.dataSource.sortingDataAccessor = (l, col) =>
      col === 'timestamp' ? new Date(l.timestamp).getTime() : col === 'user' ? this.userOf(l).toLowerCase() : (l as any)[col] ?? '';
    this.sub = this.store.select(selectUserSessionLogsList).subscribe((logs: any[]) => {
      const list = (logs || []) as SessionLog[];
      this.dataSource.data = list;
      this.users = [...new Set(list.map((l) => this.userOf(l)))].sort();
      if (list.length) this.loading = false;
    });
    this.store.dispatch(loadUserSessionLogs());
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
    this.paginator?.firstPage();
  }

  userOf(l: SessionLog): string {
    return (l.userName || '').trim() || this.email(l) || `#${l.userId}`;
  }

  email(l: SessionLog): string {
    return l.details?.result?.email || l.details?.body?.email || '';
  }

  role(l: SessionLog): string {
    return l.details?.result?.role || '';
  }

  action(a: string) {
    return actionInfo(a);
  }
}
