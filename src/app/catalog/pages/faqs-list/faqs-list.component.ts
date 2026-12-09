import { Component, OnDestroy, OnInit } from '@angular/core';
import { Store } from '@ngrx/store';
import { Subscription } from 'rxjs';
import { Faq } from 'src/app/core/api';
import { FAQ_CATEGORIES, faqCategory } from '../../faq/faq-categories';
import { FaqsActions, selectFaqsList } from '../../store';

@Component({
  selector: 'app-faqs-list',
  templateUrl: './faqs-list.component.html',
  styleUrls: ['./faqs-list.component.scss'],
})
export class FaqsListComponent implements OnInit, OnDestroy {
  readonly categories = FAQ_CATEGORIES;
  faqs: Faq[] = [];
  tab = '';
  search = '';
  openId: number | null = null;
  loaded = false;
  private sub?: Subscription;

  constructor(private store: Store) {}

  ngOnInit() {
    this.sub = this.store.select(selectFaqsList).subscribe((f) => {
      this.faqs = f || [];
      if (f?.length) this.loaded = true;
    });
    this.store.dispatch(FaqsActions.loadFaqs());
    setTimeout(() => (this.loaded = true), 6000);
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  count(cat: string): number {
    return cat ? this.faqs.filter((f) => faqCategory(f.category).value === cat).length : this.faqs.length;
  }

  /** Grupos por categoria, já filtrados e ordenados pela "ordem". */
  get groups() {
    const q = this.search.trim().toLowerCase();
    return FAQ_CATEGORIES.filter((c) => !this.tab || c.value === this.tab)
      .map((c) => ({
        ...c,
        items: this.faqs
          .filter((f) => faqCategory(f.category).value === c.value)
          .filter((f) => !q || [f.question, f.answer, f.question_en, f.answer_en].filter(Boolean).join(' ').toLowerCase().includes(q))
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
      }))
      .filter((g) => g.items.length);
  }

  active(f: Faq): boolean {
    return f.is_active !== false;
  }

  toggle(f: Faq) {
    this.openId = this.openId === f.id ? null : f.id;
  }
}
