import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnInit, Output, ViewChild } from '@angular/core';
import { CategoryOption, CategorizationService, CategorySuggestion, plain, shortPath } from './categorization.service';

/** Escolha de categorias com pesquisa pelo caminho completo e sugestões num clique. */
@Component({
  selector: 'app-category-picker',
  template: `
    <div class="cp">
      <div class="cp-chips" *ngIf="selectedOptions.length">
        <span class="cp-chip" *ngFor="let c of selectedOptions" [title]="c.path">
          {{ short(c.path) }}
          <button type="button" (click)="toggle(c.id)" [attr.aria-label]="'Retirar ' + c.path"><mat-icon>close</mat-icon></button>
        </span>
      </div>

      <div class="cp-sugs" *ngIf="pendingSuggestions.length">
        <span class="enc-label">Sugestões</span>
        <button type="button" class="cp-sug" *ngFor="let s of pendingSuggestions" (click)="toggle(s.categoryId)" [title]="s.path">
          <mat-icon fontSet="material-icons-outlined">add</mat-icon>{{ short(s.path) }}
        </button>
      </div>

      <label class="enc-search cp-search">
        <mat-icon fontSet="material-icons-outlined" aria-hidden="true">search</mat-icon>
        <input type="search" placeholder="Procurar categoria (ex.: cozinha, bebidas)" aria-label="Procurar categoria" [(ngModel)]="query" #q />
      </label>

      <div class="cp-list" role="listbox" aria-multiselectable="true" aria-label="Categorias">
        <label class="cp-opt" *ngFor="let c of filtered; trackBy: trackId" [class.is-on]="isSelected(c.id)">
          <input type="checkbox" [checked]="isSelected(c.id)" (change)="toggle(c.id)" />
          <span class="cp-path">
            <span class="cp-parent" *ngIf="parentOf(c.path)">{{ parentOf(c.path) }} › </span><strong>{{ c.name }}</strong>
          </span>
        </label>
        <p class="cp-empty" *ngIf="loaded && !filtered.length">Nenhuma categoria com "{{ query }}".</p>
        <p class="cp-empty" *ngIf="!loaded">A carregar categorias…</p>
      </div>
    </div>
  `,
  styles: [
    `
      .cp { display: flex; flex-direction: column; gap: 10px; }
      .cp-chips, .cp-sugs { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
      .cp-chip {
        display: inline-flex; align-items: center; gap: 4px; padding: 3px 4px 3px 10px; border-radius: 999px;
        background: var(--enc-chart, #1f2937); color: #fff; font-size: 13px; font-weight: 600;
      }
      .cp-chip button { border: 0; background: transparent; color: inherit; cursor: pointer; display: flex; padding: 0; }
      .cp-chip mat-icon { font-size: 16px; width: 16px; height: 16px; }
      .cp-sug {
        display: inline-flex; align-items: center; gap: 2px; padding: 3px 10px 3px 6px; border-radius: 999px; cursor: pointer;
        border: 1px dashed var(--enc-border-strong); background: var(--enc-surface); color: var(--enc-text); font-size: 13px;
      }
      .cp-sug:hover { border-style: solid; }
      .cp-sug mat-icon { font-size: 16px; width: 16px; height: 16px; }
      .cp-search { width: 100%; flex: none; height: auto; }
      .cp-list { height: 300px; overflow: auto; border: 1px solid var(--enc-border); border-radius: var(--enc-radius-sm); }
      .cp-opt { display: flex; align-items: center; gap: 10px; padding: 8px 12px; cursor: pointer; font-size: 14px; border-bottom: 1px solid var(--enc-border); }
      .cp-opt:last-child { border-bottom: 0; }
      .cp-opt:hover { background: var(--enc-surface-2); }
      .cp-opt.is-on { background: var(--enc-surface-2); }
      .cp-parent { color: var(--enc-text-2); }
      .cp-empty { margin: 0; padding: 12px; color: var(--enc-text-2); font-size: 13px; }
    `,
  ],
})
export class CategoryPickerComponent implements OnInit, AfterViewInit {
  @Input() selected: number[] = [];
  /** pôr o cursor na pesquisa ao abrir (diálogo) */
  @Input() autofocus = false;
  @ViewChild('q') q?: ElementRef<HTMLInputElement>;
  @Input() suggestions: CategorySuggestion[] = [];
  @Output() selectedChange = new EventEmitter<number[]>();

  options: CategoryOption[] = [];
  loaded = false;
  query = '';

  constructor(private api: CategorizationService) {}

  ngOnInit() {
    this.api.categories().subscribe((cats) => {
      this.options = cats.filter((c) => !c.curated);
      this.loaded = true;
    });
  }

  ngAfterViewInit() {
    if (this.autofocus) setTimeout(() => this.q?.nativeElement.focus());
  }

  get filtered(): CategoryOption[] {
    const q = plain(this.query.trim());
    return q ? this.options.filter((c) => plain(c.path).includes(q)) : this.options;
  }

  get selectedOptions(): CategoryOption[] {
    return this.selected.map((id) => this.options.find((c) => c.id === id)).filter((c): c is CategoryOption => !!c);
  }

  get pendingSuggestions(): CategorySuggestion[] {
    return (this.suggestions || []).filter((s) => !this.selected.includes(s.categoryId));
  }

  isSelected(id: number) {
    return this.selected.includes(id);
  }

  toggle(id: number) {
    this.selected = this.isSelected(id) ? this.selected.filter((x) => x !== id) : [...this.selected, id];
    this.selectedChange.emit(this.selected);
  }

  short(path: string) {
    return shortPath(path);
  }

  parentOf(path: string) {
    const parts = path.split(' › ');
    return parts.slice(0, -1).join(' › ');
  }

  trackId = (_: number, c: CategoryOption) => c.id;
}
