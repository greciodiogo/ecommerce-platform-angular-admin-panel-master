import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute } from '@angular/router';
import { ProductApprovalService } from '../../approval/product-approval.service';
import { ProductApprovalDialogComponent } from '../../approval/product-approval-dialog.component';
import {
  AfterViewInit,
  Component,
  OnDestroy,
  OnInit,
  ViewChild,
  Input,
  OnChanges,
  SimpleChanges,
} from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { Subscription } from 'rxjs';
import { Product } from 'src/app/core/api';
import { selectUserRole } from 'src/app/core/auth/store';
import { FnService } from 'src/app/services/fn.helper.service';
import { ProductsActions, selectProductsList } from '../../store';

@Component({
  selector: 'app-products-list',
  templateUrl: './products-list.component.html',
  styleUrls: ['./products-list.component.scss'],
})
export class ProductsListComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  @Input() shopName?: string;
  /** Quando embutida numa loja: mostra só os produtos desta loja (evita ver os da loja anterior enquanto carrega). */
  @Input() shopId?: number | null;
  @Input() isHide?: boolean = false;

  products$ = this.store.select(selectProductsList);
  role$ = this.store.select(selectUserRole);

  dataSource = new MatTableDataSource<Product>();
  private subscription!: Subscription;

  filterForm: FormGroup;
  displayedColumns: string[] = ['expand', 'name', 'purchasePrice', 'stock', 'visible', 'actions'];

  readonly tabs: { value: string; label: string }[] = [
    { value: '', label: 'Todos' },
    { value: 'visible', label: 'Visíveis' },
    { value: 'hidden', label: 'Ocultos' },
    { value: 'nostock', label: 'Sem stock' },
    { value: 'pending', label: 'Por aprovar' },
    { value: 'uncategorized', label: 'Sem categoria' },
  ];
  /** Produtos fora de qualquer categoria (vem da API: a lista não traz as categorias) */
  private uncategorized = new Set<number>();
  tab = '';
  search = '';
  counts: Record<string, number> = {};
  expandedId: number | null = null;
  showFilters = false;
  role: string | null = null;

  constructor(
    public configService: FnService,
    private store: Store,
    public router: Router,
    private fb: FormBuilder,
    public approval: ProductApprovalService,
    private dialog: MatDialog,
    private route: ActivatedRoute,
    private http: HttpClient,
  ) {
    this.filterForm = this.fb.group({
      id: [''],
      name: [''],
      shopName: [''],
      withVisible: [null],
    });
  }

  /** Estado mostrado na tabela: a aprovação tem prioridade sobre visível/oculto. */
  statusOf(p: any): string {
    const a = p.approvalStatus ?? 'approved';
    if (a === 'pending') return 'awaiting_approval';
    if (a === 'rejected') return 'rejected';
    return p.visible ? 'visible' : 'hidden';
  }

  openApproval() {
    this.dialog
      .open(ProductApprovalDialogComponent, { width: '880px', maxWidth: '96vw', autoFocus: false, panelClass: 'enc-dialog-flush' })
      .afterClosed()
      .subscribe((changed) => {
        if (changed) this.store.dispatch(ProductsActions.loadProducts({ filters: {} }));
        this.approval.refreshCount();
      });
  }

  ngOnInit() {
    if (this.shopName) {
      this.filterForm.patchValue({ shopName: this.shopName });
      this.applyFilters();
    } else {
      this.store.dispatch(ProductsActions.loadProducts({ filters: {} }));
    }

    this.dataSource.filterPredicate = (p, filter) => {
      const { tab, q } = JSON.parse(filter) as { tab: string; q: string };
      if (tab === 'visible' && !p.visible) return false;
      if (tab === 'hidden' && p.visible) return false;
      if (tab === 'nostock' && (p.stock ?? 0) > 0) return false;
      if (tab === 'pending' && ((p as any).approvalStatus ?? 'approved') === 'approved') return false;
      if (tab === 'uncategorized' && !this.uncategorized.has(p.id)) return false;
      if (!q) return true;
      return [String(p.id), p.name, p.name_en, p.shop?.shopName].filter(Boolean).join(' ').toLowerCase().includes(q);
    };
    this.dataSource.sortingDataAccessor = (p, col) => {
      switch (col) {
        case 'name': return (p.name || '').toLowerCase();
        case 'shop': return (p.shop?.shopName || '').toLowerCase();
        case 'visible': return p.visible ? 1 : 0;
        default: return (p as any)[col] ?? '';
      }
    };

    this.subscription = this.products$.subscribe((all) => {
      const products = this.shopId ? all.filter((p: any) => (p.shop?.id ?? p.shopId) === this.shopId) : all;
      this.dataSource.data = products;
      const counts: Record<string, number> = { '': products.length, visible: 0, hidden: 0, nostock: 0, pending: 0, uncategorized: 0 };
      products.forEach((p) => {
        counts[p.visible ? 'visible' : 'hidden']++;
        if ((p.stock ?? 0) <= 0) counts['nostock']++;
        if (((p as any).approvalStatus ?? 'approved') !== 'approved') counts['pending']++;
        if (this.uncategorized.has(p.id)) counts['uncategorized']++;
      });
      this.counts = counts;
      this.refreshUncategorized();
    });

    this.role$.subscribe((role) => {
      this.role = role;
      this.refreshUncategorized();
      if ((role === 'admin' || role === 'manager') && !this.shopName) {
        this.approval.refreshCount();
        if (this.route.snapshot.queryParamMap.get('aprovar') === '1') setTimeout(() => this.openApproval());
      }
      this.displayedColumns =
        role === 'admin' || role === 'manager'
          ? ['expand', 'name', 'shop', 'purchasePrice', 'price', 'stock', 'visible', 'actions']
          : ['expand', 'name', 'purchasePrice', 'stock', 'visible', 'actions'];
    });
  }

  ngAfterViewInit() {
    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;
  }

  ngOnDestroy() {
    this.subscription?.unsubscribe();
  }

  applyFilters() {
    const filters = { ...this.filterForm.value };

    const cleanFilters = Object.fromEntries(
      Object.entries(filters).filter(([_, value]) => value !== null && value !== ''),
    );

    this.store.dispatch(ProductsActions.loadProducts({ filters: cleanFilters }));
  }

  /** Separadores visíveis: "Sem categoria" só para quem gere as categorias */
  get visibleTabs() {
    return this.tabs.filter((t) => t.value !== 'uncategorized' || this.role === 'admin' || this.role === 'manager');
  }

  private uncategorizedLoading = false;
  private refreshUncategorized() {
    if (this.uncategorizedLoading || !(this.role === 'admin' || this.role === 'manager')) return;
    this.uncategorizedLoading = true;
    this.http.get<number[]>(`${environment.apiUrl}/products/uncategorized-ids`, { withCredentials: true }).subscribe({
      next: (ids) => {
        this.uncategorized = new Set(ids || []);
        const data = this.dataSource.data;
        this.counts = { ...this.counts, uncategorized: data.filter((p) => this.uncategorized.has(p.id)).length };
        this.uncategorizedLoading = false;
        if (this.tab === 'uncategorized') this.refilter();
      },
      error: () => (this.uncategorizedLoading = false),
    });
  }

  setTab(tab: string) {
    this.tab = tab;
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

  toggle(product: Product, event?: Event) {
    event?.stopPropagation();
    this.expandedId = this.expandedId === product.id ? null : product.id;
  }

  clearFilters() {
    this.filterForm.reset({ id: '', name: '', shopName: this.shopName || '', withVisible: null });
    this.applyFilters();
  }

  margin(p: Product): number | null {
    if (!p.price || !p.purchasePrice) return null;
    return ((p.price - p.purchasePrice) / p.price) * 100;
  }

  unitLabel(unit: string): string {
    const map: Record<string, string> = { unidade: 'Unidade', kg: 'kg', g: 'g', mg: 'mg', litro: 'Litro', ml: 'ml', pacote: 'Pacote', caixa: 'Caixa', duzia: 'Dúzia', metro: 'Metro', cm: 'cm' };
    return map[unit] || unit || 'Unidade';
  }

  onRowClick(product: Product, event?: Event) {
    event?.stopPropagation();
    this.router.navigate(['/catalog/products', product.id]);
  }
}
