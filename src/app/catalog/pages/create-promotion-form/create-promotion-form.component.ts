import { Component } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Actions, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { take } from 'rxjs';
import { PromotionFormValue } from '../../components/promotion-form/promotion-form.component';
import * as PromotionsActions from '../../store/actions/promotions.actions';

@Component({
  selector: 'app-create-promotion-form',
  templateUrl: './create-promotion-form.component.html',
  styleUrls: ['./create-promotion-form.component.scss'],
})
export class CreatePromotionFormComponent {
  busy = false;
  error = '';

  constructor(private store: Store, private router: Router, private actions$: Actions, private snackBar: MatSnackBar) {}

  save(data: PromotionFormValue) {
    this.busy = true;
    this.error = '';
    this.actions$.pipe(ofType(PromotionsActions.createPromotionSuccess, PromotionsActions.createPromotionFailure), take(1)).subscribe((a) => {
      this.busy = false;
      if (a.type === PromotionsActions.createPromotionSuccess.type) {
        this.snackBar.open('Promoção criada. Agora adiciona os produtos.', '', { duration: 3000 });
        // Vai para a promoção criada, para adicionar os produtos logo a seguir
        this.router.navigate(['/catalog/promotions', (a as any).promotion.id]);
      } else {
        this.error = 'Não foi possível criar a promoção. Confirma se o endereço (slug) já existe.';
      }
    });
    this.store.dispatch(PromotionsActions.createPromotion({ data: data as any }));
  }

  cancel() {
    this.router.navigate(['/catalog/promotions']);
  }
}
