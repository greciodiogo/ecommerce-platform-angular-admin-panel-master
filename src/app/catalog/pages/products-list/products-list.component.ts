import { MissingPhotosDialogComponent } from '../../components/missing-photos-dialog/missing-photos-dialog.component';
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
import { MatSnackBar } from '@angular/material/snack-bar';
import { CategorizationService, CategorySuggestion, shortPath } from '../../categorization/categorization.service';
import { AssignCategoryDialogComponent, AssignCategoryDialogData } from '../../categorization/assign-category-dialog.component';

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
  private readonly categorizeColumns = ['select', 'expand', 'name', 'suggestion', 'stock', 'actions'];
  private baseColumns: string[] = ['expand', 'name', 'purchasePrice', 'stock', 'visible', 'actions'];
  /** No separador "Sem categoria" aparecem a seleção e a sugestão de categoria */
  get displayedColumns(): string[] {
    return this.categorizing ? this.categorizeColumns : this.baseColumns;
  }
  set displayedColumns(v: string[]) {
    this.baseColumns = v;
  }

  get categorizing(): boolean {
    return this.tab === 'uncategorized' && (this.role === 'admin' || this.role === 'manager');
  }

  /** sugestões por produto (API: palavras do nome + produtos já categorizados) */
  suggestions: Record<number, CategorySuggestion[]> = {};
  private suggestionsLoaded = false;
  selection = new Set<number>();
  assigning = false;

  readonly tabs: { value: string; label: string }[] = [
    { value: '', label: 'Todos' },
    { value: 'visible', label: 'Visíveis' },
    { value: 'hidden', label: 'Ocultos' },
    { value: 'nostock', label: 'Sem stock' },
    { value: 'pending', label: 'Por aprovar' },
    { value: 'uncategorized', label: 'Sem categoria' },
    { value: 'nophotos', label: 'Sem fotos' },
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
    private categorization: CategorizationService,
    private snack: MatSnackBar,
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
      if (tab === 'nophotos' && (p as any).photos?.length) return false;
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
      const counts: Record<string, number> = { '': products.length, visible: 0, hidden: 0, nostock: 0, pending: 0, uncategorized: 0, nophotos: 0 };
      products.forEach((p) => {
        counts[p.visible ? 'visible' : 'hidden']++;
        if ((p.stock ?? 0) <= 0) counts['nostock']++;
        if (((p as any).approvalStatus ?? 'approved') !== 'approved') counts['pending']++;
        if (this.uncategorized.has(p.id)) counts['uncategorized']++;
        if (!(p as any).photos?.length) counts['nophotos']++;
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
    this.selection.clear();
    this.refilter();
    if (this.categorizing) this.loadSuggestions();
  }

  // ---- Categorizar (separador "Sem categoria") ----

  private loadSuggestions(force = false) {
    if (this.suggestionsLoaded && !force) return;
    this.suggestionsLoaded = true;
    this.categorization.suggestions().subscribe({
      next: (s) => (this.suggestions = s || {}),
      error: () => (this.suggestionsLoaded = false),
    });
  }

  topSuggestion(p: Product): CategorySuggestion | null {
    return this.suggestions[p.id]?.[0] ?? null;
  }

  short(path: string) {
    return shortPath(path);
  }

  get filteredIds(): number[] {
    return this.dataSource.filteredData.map((p) => p.id);
  }

  get allSelected(): boolean {
    const ids = this.filteredIds;
    return ids.length > 0 && ids.every((id) => this.selection.has(id));
  }

  get someSelected(): boolean {
    return this.selection.size > 0 && !this.allSelected;
  }

  toggleAll(on: boolean) {
    this.selection = on ? new Set(this.filteredIds) : new Set();
  }

  toggleSelect(p: Product, event?: Event) {
    event?.stopPropagation();
    this.selection.has(p.id) ? this.selection.delete(p.id) : this.selection.add(p.id);
    this.selection = new Set(this.selection);
  }

  /** selecionados que têm sugestão */
  get selectedWithSuggestion(): number[] {
    return Array.from(this.selection).filter((id) => this.suggestions[id]?.length);
  }

  acceptSuggestion(p: Product, event?: Event) {
    event?.stopPropagation();
    const s = this.topSuggestion(p);
    if (s) this.assign([p.id], [s.categoryId], `«${p.name}» em ${shortPath(s.path)}`);
  }

  /** aceita a 1.ª sugestão de cada selecionado (agrupado por categoria) */
  acceptSelectedSuggestions() {
    const groups = new Map<number, number[]>();
    for (const id of this.selectedWithSuggestion) {
      const cid = this.suggestions[id][0].categoryId;
      groups.set(cid, [...(groups.get(cid) || []), id]);
    }
    const all = Array.from(groups.entries());
    let done = 0;
    this.assigning = true;
    const next = () => {
      if (!all.length) {
        this.assigning = false;
        this.afterAssigned([], `${done} ${done === 1 ? 'produto categorizado' : 'produtos categorizados'} com a sugestão`);
        return;
      }
      const [cid, ids] = all.shift()!;
      this.categorization.assign(ids, [cid]).subscribe({
        next: () => {
          done += ids.length;
          this.markCategorized(ids);
          next();
        },
        error: () => {
          this.assigning = false;
          this.snack.open('Algumas sugestões não foram gravadas. Tenta de novo.', '', { duration: 4000 });
        },
      });
    };
    next();
  }

  /** Modal para carregar as fotos que faltam (sem foto ou foto partida), produto a produto */
  openMissingPhotos() {
    this.dialog
      .open(MissingPhotosDialogComponent, { width: '920px', maxWidth: '96vw', autoFocus: false })
      .afterClosed()
      .subscribe((changed?: boolean) => {
        if (changed) this.store.dispatch(ProductsActions.loadProducts({ filters: {} }));
      });
  }

  /** abre o seletor para um produto ou para os selecionados */
  openAssign(p?: Product, event?: Event) {
    event?.stopPropagation();
    const ids = p ? [p.id] : Array.from(this.selection);
    if (!ids.length) return;
    const byId = new Map(this.dataSource.data.map((x) => [x.id, x]));
    const data: AssignCategoryDialogData = {
      names: ids.map((id) => byId.get(id)?.name || '#' + id),
      suggestions: p ? this.suggestions[p.id] : this.commonSuggestions(ids),
    };
    this.dialog
      .open(AssignCategoryDialogComponent, { width: '560px', maxWidth: '96vw', data, autoFocus: false })
      .afterClosed()
      .subscribe((categoryIds?: number[]) => {
        if (categoryIds?.length) {
          this.assign(ids, categoryIds, ids.length === 1 ? `«${data.names[0]}» categorizado` : `${ids.length} produtos categorizados`);
        }
      });
  }

  /** sugestões que aparecem em vários dos selecionados (para o diálogo em massa) */
  private commonSuggestions(ids: number[]): CategorySuggestion[] {
    const count = new Map<number, { s: CategorySuggestion; n: number }>();
    for (const id of ids) {
      for (const s of this.suggestions[id] || []) {
        const c = count.get(s.categoryId);
        count.set(s.categoryId, { s, n: (c?.n || 0) + 1 });
      }
    }
    return Array.from(count.values())
      .sort((a, b) => b.n - a.n)
      .slice(0, 4)
      .map((x) => x.s);
  }

  private assign(productIds: number[], categoryIds: number[], message: string) {
    this.assigning = true;
    this.categorization.assign(productIds, categoryIds).subscribe({
      next: () => {
        this.assigning = false;
        this.markCategorized(productIds);
        this.afterAssigned(productIds, message);
      },
      error: () => {
        this.assigning = false;
        this.snack.open('Não foi possível atribuir a categoria.', '', { duration: 4000 });
      },
    });
  }

  private markCategorized(ids: number[]) {
    for (const id of ids) {
      this.uncategorized.delete(id);
      this.selection.delete(id);
    }
    this.selection = new Set(this.selection);
  }

  private afterAssigned(_ids: number[], message: string) {
    const data = this.dataSource.data;
    this.counts = { ...this.counts, uncategorized: data.filter((p) => this.uncategorized.has(p.id)).length };
    // volta a aplicar o filtro sem saltar para a 1.ª página
    this.dataSource.filter = JSON.stringify({ tab: this.tab, q: this.search.trim().toLowerCase(), t: Date.now() });
    this.snack.open(message, '', { duration: 3000 });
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
