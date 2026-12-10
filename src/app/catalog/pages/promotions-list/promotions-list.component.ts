import { AfterViewInit, Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { Subscription } from 'rxjs';
import { Promotion, PromotionsApiService } from 'src/app/core/api';
import { forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { PROMO_STATE, promoDaysLeft, promoProgress, promoState, PromoState } from '../../promo/promo-status';
import * as PromotionsActions from '../../store/actions/promotions.actions';
import { selectPromotionsList } from '../../store/selectors/promotions.selectors';

@Component({
  selector: 'app-promotions-list',
  templateUrl: './promotions-list.component.html',
  styleUrls: ['./promotions-list.component.scss'],
})
export class PromotionsListComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  dataSource = new MatTableDataSource<Promotion>();
  readonly columns = ['name', 'discount', 'period', 'products', 'status', 'actions'];
  readonly tabs: { value: '' | PromoState; label: string }[] = [
    { value: '', label: 'Todas' },
    { value: 'active', label: 'Ativas' },
    { value: 'scheduled', label: 'Agendadas' },
    { value: 'expired', label: 'Expiradas' },
    { value: 'inactive', label: 'Inativas' },
  ];
  tab: '' | PromoState = '';
  search = '';
  counts: Record<string, number> = {};
  /** Nº de produtos por promoção (a lista da API não traz os produtos). */
  productCounts: Record<number, number> = {};
  private countedIds = '';
  private sub?: Subscription;

  constructor(private store: Store, private router: Router, private promotionsApi: PromotionsApiService) {}

  ngOnInit() {
    this.dataSource.filterPredicate = (p, f) => {
      const { tab, q } = JSON.parse(f) as { tab: string; q: string };
      if (tab && promoState(p) !== tab) return false;
      return !q || [p.name, p.slug, p.description].filter(Boolean).join(' ').toLowerCase().includes(q);
    };
    this.dataSource.sortingDataAccessor = (p, col) => {
      switch (col) {
        case 'period': return new Date(p.startDate).getTime();
        case 'products': return this.count(p) ?? 0;
        case 'status': return promoState(p);
        case 'discount': return Number(p.discount);
        default: return ((p as any)[col] ?? '').toString().toLowerCase();
      }
    };
    this.sub = this.store.select(selectPromotionsList).subscribe((list) => {
      this.dataSource.data = list || [];
      const counts: Record<string, number> = { '': this.dataSource.data.length };
      this.dataSource.data.forEach((p) => (counts[promoState(p)] = (counts[promoState(p)] || 0) + 1));
      this.counts = counts;
      this.loadProductCounts(this.dataSource.data);
    });
    this.store.dispatch(PromotionsActions.loadPromotions());
  }

  ngAfterViewInit() {
    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  /** Um pedido por promoção (GET /promotions/:id/products), só quando a lista muda. */
  private loadProductCounts(list: Promotion[]) {
    const ids = list.map((p) => p.id).join(',');
    if (!list.length || ids === this.countedIds) return;
    this.countedIds = ids;
    forkJoin(
      list.map((p) =>
        this.promotionsApi.getPromotionProducts(p.id).pipe(
          map((r: any) => [p.id, Array.isArray(r) ? r.length : r?.data?.length ?? r?.products?.length ?? 0] as [number, number]),
          catchError(() => of([p.id, p.products?.length ?? 0] as [number, number])),
        ),
      ),
    ).subscribe((pairs) => (this.productCounts = Object.fromEntries(pairs)));
  }

  count(p: Promotion): number | null {
    return this.productCounts[p.id] ?? (p.products ? p.products.length : null);
  }

  refilter() {
    this.dataSource.filter = JSON.stringify({ tab: this.tab, q: this.search.trim().toLowerCase() });
    this.paginator?.firstPage();
  }

  setTab(t: '' | PromoState) {
    this.tab = t;
    this.refilter();
  }

  open(p: Promotion) {
    this.router.navigate(['/catalog/promotions', p.id]);
  }

  state(p: Promotion) {
    return PROMO_STATE[promoState(p)];
  }

  progress(p: Promotion) {
    return promoProgress(p);
  }

  daysLeft(p: Promotion) {
    return promoDaysLeft(p);
  }

  isActive(p: Promotion) {
    return promoState(p) === 'active';
  }
}
