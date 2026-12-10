import { Component, OnInit } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router } from '@angular/router';
import { Actions, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { take } from 'rxjs';
import { PromotionFormValue } from '../../components/promotion-form/promotion-form.component';
import * as PromotionsActions from '../../store/actions/promotions.actions';
import { selectSelectedPromotion } from '../../store/selectors/promotions.selectors';

@Component({
  selector: 'app-edit-promotion-form',
  templateUrl: './edit-promotion-form.component.html',
  styleUrls: ['./edit-promotion-form.component.scss'],
})
export class EditPromotionFormComponent implements OnInit {
  promotion$ = this.store.select(selectSelectedPromotion);
  promotionId: number | null = null;
  busy = false;
  error = '';

  constructor(
    private store: Store,
    private router: Router,
    private route: ActivatedRoute,
    private actions$: Actions,
    private snackBar: MatSnackBar,
  ) {}

  ngOnInit() {
    const id = parseInt(this.route.snapshot.paramMap.get('id') ?? '0') || null;
    if (id) {
      this.promotionId = id;
      this.store.dispatch(PromotionsActions.selectPromotion({ promotionId: id }));
      this.store.dispatch(PromotionsActions.getPromotion({ promotionId: id }));
    }
  }

  save(data: PromotionFormValue) {
    if (!this.promotionId) return;
    this.busy = true;
    this.error = '';
    this.actions$.pipe(ofType(PromotionsActions.updatePromotionSuccess, PromotionsActions.updatePromotionFailure), take(1)).subscribe((a) => {
      this.busy = false;
      if (a.type === PromotionsActions.updatePromotionSuccess.type) {
        this.snackBar.open('Promoção guardada', '', { duration: 2500 });
        this.router.navigate(['/catalog/promotions', this.promotionId]);
      } else {
        this.error = 'Não foi possível guardar. Confirma se o endereço (slug) já existe noutra promoção.';
      }
    });
    this.store.dispatch(PromotionsActions.updatePromotion({ promotionId: this.promotionId, data: data as any }));
  }

  cancel() {
    this.router.navigate(['/catalog/promotions', this.promotionId]);
  }
}
