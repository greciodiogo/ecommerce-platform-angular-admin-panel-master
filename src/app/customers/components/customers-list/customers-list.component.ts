import { AfterViewInit, Component, OnInit, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Router } from '@angular/router';
import { CustomerSummary, CustomersOverviewService } from '../../services/customers-overview.service';

type Tab = '' | 'buyers' | 'nobuy' | 'new';

@Component({
  selector: 'app-customers-list',
  templateUrl: './customers-list.component.html',
  styleUrls: ['./customers-list.component.scss'],
})
export class CustomersListComponent implements OnInit, AfterViewInit {
  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  dataSource = new MatTableDataSource<CustomerSummary>();
  readonly columns = ['expand', 'name', 'phone', 'city', 'registered', 'ordersCount', 'totalSpent', 'lastOrderAt'];
  readonly tabs: { value: Tab; label: string }[] = [
    { value: '', label: 'Todos' },
    { value: 'buyers', label: 'Com encomendas' },
    { value: 'nobuy', label: 'Sem encomendas' },
    { value: 'new', label: 'Novos (30 dias)' },
  ];
  tab: Tab = '';
  search = '';
  counts: Record<string, number> = {};
  expandedId: number | null = null;
  loading = true;
  full = true;
  error = '';
  totals = { customers: 0, buyers: 0, spent: 0 };

  constructor(private service: CustomersOverviewService, private router: Router) {}

  ngOnInit() {
    this.dataSource.filterPredicate = (c, f) => {
      const { tab, q } = JSON.parse(f) as { tab: Tab; q: string };
      if (tab === 'buyers' && !c.ordersCount) return false;
      if (tab === 'nobuy' && c.ordersCount) return false;
      if (tab === 'new' && !this.isNew(c)) return false;
      if (!q) return true;
      return [c.email, c.firstName, c.lastName, this.phone(c), this.city(c)].filter(Boolean).join(' ').toLowerCase().includes(q);
    };
    this.dataSource.sortingDataAccessor = (c, col) => {
      switch (col) {
        case 'name': return this.name(c).toLowerCase();
        case 'phone': return this.phone(c) || '';
        case 'city': return (this.city(c) || '').toLowerCase();
        case 'registered': return new Date(c.registered).getTime();
        case 'lastOrderAt': return c.lastOrderAt ? new Date(c.lastOrderAt).getTime() : 0;
        default: return (c as any)[col] ?? 0;
      }
    };
    this.load();
  }

  ngAfterViewInit() {
    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;
  }

  load() {
    this.loading = true;
    this.error = '';
    this.service.list().subscribe({
      next: ({ data, full }) => {
        this.full = full;
        this.dataSource.data = data;
        const buyers = data.filter((c) => c.ordersCount > 0);
        this.counts = { '': data.length, buyers: buyers.length, nobuy: data.length - buyers.length, new: data.filter((c) => this.isNew(c)).length };
        this.totals = { customers: data.length, buyers: buyers.length, spent: data.reduce((a, c) => a + (c.totalSpent || 0), 0) };
        this.loading = false;
      },
      error: (e) => {
        this.loading = false;
        this.error = e?.status === 403 ? 'Sem permissão para ver os clientes.' : 'Não foi possível carregar os clientes. Tenta novamente.';
      },
    });
  }

  setTab(t: Tab) {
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

  toggle(c: CustomerSummary, e?: Event) {
    e?.stopPropagation();
    this.expandedId = this.expandedId === c.id ? null : c.id;
  }

  open(c: CustomerSummary, e?: Event) {
    e?.stopPropagation();
    this.router.navigate(['/customers', c.id]);
  }

  name(c: CustomerSummary): string {
    return [c.firstName, c.lastName].filter(Boolean).join(' ') || 'Sem nome';
  }

  initials(c: CustomerSummary): string {
    const n = this.name(c) === 'Sem nome' ? c.email : this.name(c);
    return n
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((x) => x[0]?.toUpperCase())
      .join('');
  }

  phone(c: CustomerSummary): string | null {
    return c.defaultPhone || c.lastOrderPhone;
  }

  city(c: CustomerSummary): string | null {
    return c.defaultCity || c.lastOrderCity;
  }

  isNew(c: CustomerSummary): boolean {
    return Date.now() - new Date(c.registered).getTime() < 30 * 24 * 3600 * 1000;
  }

  /** Exporta os clientes filtrados para CSV (abre no Excel). */
  exportCsv() {
    const rows = this.dataSource.filteredData;
    const head = ['Email', 'Primeiro nome', 'Último nome', 'Telefone', 'Cidade', 'Morada', 'Registo', 'Encomendas', 'Total gasto (Kz)', 'Última encomenda'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = rows.map((c) =>
      [
        c.email,
        c.firstName,
        c.lastName,
        this.phone(c),
        this.city(c),
        c.defaultAddress,
        c.registered?.slice(0, 10),
        c.ordersCount,
        (c.totalSpent || 0).toFixed(2).replace('.', ','),
        c.lastOrderAt?.slice(0, 10),
      ]
        .map(esc)
        .join(';'),
    );
    const blob = new Blob(['﻿' + [head.map(esc).join(';'), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `clientes-encontrar-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
}
