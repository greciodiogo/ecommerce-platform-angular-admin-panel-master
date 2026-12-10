import { Actions, ofType } from '@ngrx/effects';
import { MatSnackBar } from '@angular/material/snack-bar';
import { take } from 'rxjs/operators';
import { FAQ_CATEGORIES } from '../../faq/faq-categories';
import { Component } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Store } from '@ngrx/store';
import { FaqsActions, selectCatalogLoading, selectFaqsList } from '../../store';
import { first } from 'rxjs';
import { Router } from '@angular/router';
import { selectUserRole } from 'src/app/core/auth/store';
@Component({
  selector: 'app-create-faq-form',
  templateUrl: './create-faq-form.component.html',
  styleUrls: ['./create-faq-form.component.scss'],
})
export class CreateFaqFormComponent {
  role$ = this.store.select(selectUserRole);
  
  readonly categories = FAQ_CATEGORIES;
  busy = false;
  error = '';

  addForm = new FormGroup({
    question: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    answer: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    question_en: new FormControl('', {
      nonNullable: true,
    }),
    answer_en: new FormControl('', {
      nonNullable: true,
    }),
    category: new FormControl('general', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    order: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(0)],
    }),
    visible: new FormControl('true', {
      nonNullable: true,
    }),
  });
  newFaqId$ = this.store.select(selectFaqsList);

  constructor(private store: Store, private router: Router, private actions$: Actions, private snackBar: MatSnackBar) {}

  invalid(name: string): boolean {
    const c = this.addForm.get(name)!;
    return c.invalid && (c.touched || c.dirty);
  }

  getCategoryIcon(category: string): string {
    const icons: { [key: string]: string } = {
      'general': 'info',
      'account': 'person',
      'orders': 'shopping_cart',
      'payments': 'payment',
      'delivery': 'local_shipping'
    };
    return icons[category] || 'help_outline';
  }

  async save() {
    if (this.addForm.invalid) {
      this.addForm.markAllAsTouched();
      return;
    }
    const formValue = this.addForm.getRawValue();
    this.busy = true;
    this.error = '';
    // Antes esperava pela lista de FAQs e navegava para "/catalog/faqs/[lista]" (endereço partido)
    this.actions$.pipe(ofType(FaqsActions.addFaqSuccess, FaqsActions.addFaqFailure), take(1)).subscribe((a: any) => {
      this.busy = false;
      if (a.type === FaqsActions.addFaqSuccess.type) {
        this.snackBar.open('Pergunta criada', '', { duration: 2500 });
        this.router.navigate(['/catalog/faqs']);
      } else {
        this.error = 'Não foi possível criar a pergunta. Tenta novamente.';
      }
    });
    this.store.dispatch(
      FaqsActions.addFaq({
        data: {
          question: formValue.question,
          answer: formValue.answer,
          question_en: formValue.question_en || null,
          answer_en: formValue.answer_en || null,
          category: formValue.category,
          order: formValue.order,
          is_active: formValue.visible === 'true',
        },
      }),
    );
  }
}
