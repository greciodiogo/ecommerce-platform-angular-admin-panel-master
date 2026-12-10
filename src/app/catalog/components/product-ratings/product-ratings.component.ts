import {
  AfterViewInit,
  Component,
  Input,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { Product, ProductRating } from '../../../core/api';
import { Store } from '@ngrx/store';
import { ProductRatingsActions, selectProductRatings } from '../../store';
import { MatTableDataSource } from '@angular/material/table';
import { MatSort } from '@angular/material/sort';
import { firstValueFrom, Subscription } from 'rxjs';
import { MatPaginator } from '@angular/material/paginator';

@Component({
  selector: 'app-product-ratings',
  templateUrl: './product-ratings.component.html',
  styleUrls: ['./product-ratings.component.scss'],
})
export class ProductRatingsComponent
  implements OnInit, OnDestroy, AfterViewInit
{
  @Input() product: Product | null = null;
  ratings$ = this.store.select(selectProductRatings(this.product?.id ?? -1));
  dataSource = new MatTableDataSource<ProductRating>();
  subscription!: Subscription;

  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  expandedRating: ProductRating | null = null;
  readonly columns = ['expand', 'created', 'user', 'rating', 'comment'];
  total = 0;
  average = 0;
  distribution: { stars: number; count: number; pct: number }[] = [];

  private summarize(ratings: ProductRating[]) {
    this.total = ratings.length;
    this.average = this.total ? ratings.reduce((a, r) => a + (r.rating || 0), 0) / this.total : 0;
    this.distribution = [5, 4, 3, 2, 1].map((stars) => {
      const count = ratings.filter((r) => Math.round(r.rating) === stars).length;
      return { stars, count, pct: this.total ? (count / this.total) * 100 : 0 };
    });
  }

  constructor(private store: Store) {}

  ngOnInit() {
    if (!this.product) {
      return;
    }
    this.ratings$ = this.store.select(selectProductRatings(this.product.id));
    this.store.dispatch(
      ProductRatingsActions.loadProductRatings({ productId: this.product.id }),
    );
    this.dataSource.data = [];
  }

  ngOnDestroy() {
    this.subscription?.unsubscribe();
  }

  async ngAfterViewInit() {
    this.dataSource.data = await firstValueFrom(this.ratings$);
    this.summarize(this.dataSource.data);
    this.subscription = this.ratings$.subscribe((ratings) => {
      this.dataSource.data = ratings;
      this.summarize(ratings);
    });
    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;
  }
}
