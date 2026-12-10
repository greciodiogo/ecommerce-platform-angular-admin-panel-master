import { Promotion } from 'src/app/core/api';
import { PROMO_STATE, promoDaysLeft, promoProgress, promoState } from '../../promo/promo-status';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Store } from '@ngrx/store';
import * as PromotionsActions from '../../store/actions/promotions.actions';
import { selectSelectedPromotion } from '../../store/selectors/promotions.selectors';

@Component({
  selector: 'app-promotion',
  templateUrl: './promotion.component.html',
  styleUrls: ['./promotion.component.scss'],
})
export class PromotionComponent implements OnInit, OnDestroy {
  promotion$ = this.store.select(selectSelectedPromotion);

  constructor(private store: Store, private route: ActivatedRoute) {}

  ngOnInit() {
    const id = parseInt(this.route.snapshot.paramMap.get('id') ?? '0') || null;
    if (id) {
      this.store.dispatch(PromotionsActions.selectPromotion({ promotionId: id }));
      this.store.dispatch(PromotionsActions.getPromotion({ promotionId: id }));
    }
  }

  state(p: Promotion) {
    return PROMO_STATE[promoState(p)];
  }

  isActive(p: Promotion) {
    return promoState(p) === 'active';
  }

  progress(p: Promotion) {
    return promoProgress(p);
  }

  timeText(p: Promotion): string {
    const s = promoState(p);
    if (s === 'scheduled') {
      const d = Math.ceil((new Date(p.startDate).getTime() - Date.now()) / 86400000);
      return `começa daqui a ${d} ${d === 1 ? 'dia' : 'dias'}`;
    }
    if (s === 'active') {
      const d = promoDaysLeft(p);
      return `faltam ${d} ${d === 1 ? 'dia' : 'dias'}`;
    }
    if (s === 'expired') return 'terminou';
    return 'desligada manualmente';
  }

  ngOnDestroy() {
    this.store.dispatch(PromotionsActions.selectPromotion({ promotionId: null }));
  }
}
