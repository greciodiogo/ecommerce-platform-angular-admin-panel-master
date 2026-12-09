import { AfterViewInit, Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Store } from '@ngrx/store';
import { HttpClient } from '@angular/common/http';
import { Subscription, combineLatest } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { selectShopsList, ShopsActions } from '../../../catalog/store';
import { OperationLogsApiService, User } from '../../../core/api';
import { UsersActions } from '../../store';
import { selectUsersList } from '../../store/selectors/accounts.selectors';

type TeamMember = User & { shopName?: string | null; lastLogin?: string | null };

@Component({
  selector: 'app-users-list',
  templateUrl: './users-list.component.html',
  styleUrls: ['./users-list.component.scss'],
})
export class UsersListComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  dataSource = new MatTableDataSource<TeamMember>();
  readonly columns = ['expand', 'name', 'role', 'shop', 'lastLogin', 'registered'];
  readonly tabs = [
    { value: '', label: 'Todos' },
    { value: 'admin', label: 'Admin' },
    { value: 'manager', label: 'Manager' },
    { value: 'sales', label: 'Sales' },
    { value: 'disabled', label: 'Desativados' },
  ];
  tab = '';
  search = '';
  counts: Record<string, number> = {};
  expandedId: number | null = null;
  showAdd = false;
  private lastLogins: Record<number, string> = {};
  private sub?: Subscription;

  /** Loja e último login vindos de GET /users/team/overview (quando a API já o tem). */
  private teamInfo: Record<number, { shopName: string | null; lastLogin: string | null }> = {};

  constructor(private store: Store, private logsApi: OperationLogsApiService, private http: HttpClient) {}

  ngOnInit() {
    this.store.dispatch(UsersActions.loadUsers());
    this.store.dispatch(ShopsActions.loadShops());
    this.loadTeamInfo();

    this.dataSource.filterPredicate = (u, f) => {
      const { tab, q } = JSON.parse(f) as { tab: string; q: string };
      if (tab && u.role !== tab) return false;
      if (!q) return true;
      return [u.email, u.firstName, u.lastName, u.shopName].filter(Boolean).join(' ').toLowerCase().includes(q);
    };
    this.dataSource.sortingDataAccessor = (u, col) => {
      switch (col) {
        case 'name': return this.name(u).toLowerCase();
        case 'shop': return (u.shopName || '').toLowerCase();
        case 'lastLogin': return u.lastLogin ? new Date(u.lastLogin).getTime() : 0;
        case 'registered': return new Date(u.registered).getTime();
        default: return (u as any)[col] ?? '';
      }
    };

    this.sub = combineLatest([this.store.select(selectUsersList), this.store.select(selectShopsList)]).subscribe(([users, shops]) => {
      const shopByUser = new Map<number, string>();
      (shops || []).forEach((s: any) => s.user?.id && shopByUser.set(s.user.id, s.shopName));
      const team = (users || []).filter((u) => u.role !== 'customer');
      this.dataSource.data = team.map((u) => this.withInfo(u, shopByUser.get(u.id) ?? null));
      const counts: Record<string, number> = { '': team.length };
      team.forEach((u) => (counts[u.role] = (counts[u.role] || 0) + 1));
      this.counts = counts;
    });
  }

  ngAfterViewInit() {
    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  private withInfo(u: User, shopFallback: string | null = null): TeamMember {
    const info = this.teamInfo[u.id];
    return { ...u, shopName: info?.shopName ?? shopFallback, lastLogin: info?.lastLogin ?? this.lastLogins[u.id] ?? null };
  }

  private loadTeamInfo() {
    this.http.get<any[]>(`${environment.apiUrl}/users/team/overview`, { withCredentials: true }).subscribe({
      next: (rows) => {
        const map: Record<number, { shopName: string | null; lastLogin: string | null }> = {};
        rows.forEach((r) => (map[r.id] = { shopName: r.shopName ?? null, lastLogin: r.lastLogin ?? null }));
        this.teamInfo = map;
        this.dataSource.data = this.dataSource.data.map((u) => this.withInfo(u, u.shopName ?? null));
      },
      // API antiga (sem o endpoint): usa o registo de sessões para o último acesso
      error: () => this.loadLastLogins(),
    });
  }

  /** Último login de cada utilizador, a partir do registo de sessões (só admin tem acesso). */
  private loadLastLogins() {
    this.logsApi.getUserSessions().subscribe({
      next: (logs: any[]) => {
        const last: Record<number, string> = {};
        (logs || [])
          .filter((l) => l.action === 'logged in' || l.action === 'log in')
          .forEach((l) => {
            if (!last[l.userId] || new Date(l.timestamp) > new Date(last[l.userId])) last[l.userId] = l.timestamp;
          });
        this.lastLogins = last;
        this.dataSource.data = this.dataSource.data.map((u) => this.withInfo(u, u.shopName ?? null));
      },
      error: () => undefined,
    });
  }

  setTab(t: string) {
    this.tab = t;
    this.refilter();
  }

  onSearch(q: string) {
    this.search = q;
    this.refilter();
  }

  private refilter() {
    this.dataSource.filter = JSON.stringify({ tab: this.tab, q: this.search.trim().toLowerCase() });
    this.expandedId = null;
    this.paginator?.firstPage();
  }

  toggle(u: TeamMember, e?: Event) {
    e?.stopPropagation();
    this.expandedId = this.expandedId === u.id ? null : u.id;
  }

  name(u: User): string {
    return [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email;
  }

  initials(u: User): string {
    return this.name(u)
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((x) => x[0]?.toUpperCase())
      .join('');
  }
}
