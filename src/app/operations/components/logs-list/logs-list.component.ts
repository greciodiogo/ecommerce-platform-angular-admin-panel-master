import { AfterViewInit, Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Store } from '@ngrx/store';
import { Subscription } from 'rxjs';
import { OperationLog } from '../../model/operation-log.model';
import { actionInfo, entityLabel } from '../../shared-labels';
import { describeLog, LogDescription } from '../../log-describe';
import { OperationsActions } from '../../store/actions';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { selectLogsList } from '../../store/selectors/logs.selectors';

type Log = OperationLog & { userName?: string; groupCount?: number; groupFrom?: string };

/** Falhas de login seguidas do mesmo email (até 30 min; o IP móvel muda entre pedidos) contam como uma linha */
const GROUP_GAP_MS = 30 * 60 * 1000;
const GROUPABLE = ['login failed', 'login blocked'];

function groupLoginFailures(list: Log[]): Log[] {
  const sorted = [...list].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  const heads = new Map<string, Log>();
  const out: Log[] = [];
  for (const l of sorted) {
    if (l.entity !== 'auth' || !GROUPABLE.includes(l.action)) {
      out.push(l);
      continue;
    }
    const key = `${l.action}|${(l.details?.email || '').toLowerCase()}`;
    const head = heads.get(key);
    const t = new Date(l.timestamp).getTime();
    if (head && new Date(head.groupFrom || head.timestamp).getTime() - t <= GROUP_GAP_MS) {
      head.groupCount = (head.groupCount || 1) + 1;
      head.groupFrom = l.timestamp;
      continue;
    }
    // cópia: os objetos do store são imutáveis
    const copy: Log = { ...l, groupCount: 1, groupFrom: l.timestamp };
    heads.set(key, copy);
    out.push(copy);
  }
  return out;
}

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
  systemCount = 0;

  users: string[] = [];
  entities: string[] = [];
  filters = { user: '', action: '', entity: '', from: '', to: '', q: '', hideSystem: true };

  private sub?: Subscription;

  /** Estado do botão Desbloquear por email */
  unlockState: Record<string, 'busy' | 'done' | 'error'> = {};

  constructor(private store: Store, private http: HttpClient) {}

  ngOnInit() {
    this.dataSource.filterPredicate = (l, f) => {
      const p = JSON.parse(f) as typeof this.filters;
      if (p.hideSystem && this.desc(l).system) return false;
      if (p.user && this.userOf(l) !== p.user) return false;
      if (p.action && l.action !== p.action) return false;
      if (p.entity && l.entity !== p.entity) return false;
      const t = new Date(l.timestamp).getTime();
      if (p.from && t < new Date(p.from + 'T00:00:00').getTime()) return false;
      if (p.to && t > new Date(p.to + 'T23:59:59').getTime()) return false;
      if (!p.q) return true;
      return [this.desc(l).text, l.entityId, this.userOf(l), l.entity].filter(Boolean).join(' ').toLowerCase().includes(p.q.toLowerCase());
    };
    this.dataSource.sortingDataAccessor = (l, col) => {
      switch (col) {
        case 'timestamp': return new Date(l.timestamp).getTime();
        case 'user': return this.userOf(l).toLowerCase();
        default: return (l as any)[col] ?? '';
      }
    };
    this.sub = this.store.select(selectLogsList).subscribe((logs) => {
      const list = groupLoginFailures((logs || []) as Log[]);
      this.dataSource.data = list;
      this.applyFilters();
      this.systemCount = list.filter((l) => this.desc(l).system).length;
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
    this.filters = { user: '', action: '', entity: '', from: '', to: '', q: '', hideSystem: true };
    this.applyFilters();
  }

  toggle(l: Log, e?: Event) {
    e?.stopPropagation();
    this.expandedId = this.expandedId === l.id ? null : l.id;
  }

  userOf(l: Log): string {
    const name = (l.userName || '').trim();
    // tentativas de login com um email que não tem conta: a API devolve userId 0 / "Unknown"
    if (!l.userId || name === 'Unknown') return l.entity === 'auth' ? 'Sem conta' : name || `#${l.userId}`;
    return name || `#${l.userId}`;
  }

  /** Falhas de login com email: o suporte pode desbloquear antes dos 15 min */
  canUnlock(l: Log): boolean {
    return l.entity === 'auth' && !!l.details?.email && ['login failed', 'login locked', 'login blocked'].includes(l.action);
  }

  unlock(l: Log, e?: Event) {
    e?.stopPropagation();
    const email = String(l.details?.email || '');
    if (!email || this.unlockState[email] === 'busy') return;
    this.unlockState[email] = 'busy';
    const ip = l.details?.ip && /^[0-9a-f.:]+$/i.test(l.details.ip) ? l.details.ip : undefined;
    this.http.post(`${environment.apiUrl}/auth/unlock`, { email, ip }, { withCredentials: true }).subscribe({
      next: () => {
        this.unlockState[email] = 'done';
        this.store.dispatch(OperationsActions.loadLogs());
      },
      error: () => (this.unlockState[email] = 'error'),
    });
  }

  action(a: string) {
    return actionInfo(a);
  }

  entity(e: string) {
    return entityLabel(e);
  }

  /** Cache das frases (os objetos do store são imutáveis: não se pode escrever neles). */
  private descCache = new WeakMap<Log, LogDescription>();

  desc(l: Log): LogDescription {
    let d = this.descCache.get(l);
    if (!d) {
      d = describeLog(l);
      this.descCache.set(l, d);
    }
    return d;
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
