import { Component, Input, OnChanges } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CategorizationService } from './categorization.service';

/** Separador "Categorias" da ficha do produto (admin e manager). */
@Component({
  selector: 'app-product-categories',
  template: `
    <section class="enc-card pc">
      <div class="enc-card-head"><h3>Categorias</h3></div>
      <div class="enc-card-body">
        <p class="pc-hint">O produto aparece no website e nas apps em todas as categorias escolhidas.</p>
        <app-category-picker *ngIf="loaded" [(selected)]="selected" (selectedChange)="dirty = true"></app-category-picker>
        <p class="pc-hint" *ngIf="!loaded">A carregar…</p>
        <div class="pc-actions">
          <span class="pc-warn" *ngIf="loaded && !selected.length">Sem categoria: o produto não aparece em nenhuma lista de categorias.</span>
          <button type="button" class="enc-btn" [disabled]="!dirty || saving" (click)="load()">Descartar</button>
          <button type="button" class="enc-btn enc-btn-primary" [disabled]="!dirty || saving" (click)="save()">Guardar</button>
        </div>
      </div>
    </section>
  `,
  styles: [
    `
      .pc { margin-top: 4px; }
      .pc-hint { margin: 0 0 12px; color: var(--enc-text-2); font-size: 13px; }
      .pc-actions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; margin-top: 16px; flex-wrap: wrap; }
      .pc-warn { margin-right: auto; color: var(--enc-warning-text, #8a5a00); font-size: 13px; }
    `,
  ],
})
export class ProductCategoriesComponent implements OnChanges {
  @Input() productId!: number;
  selected: number[] = [];
  loaded = false;
  dirty = false;
  saving = false;

  constructor(private api: CategorizationService, private snack: MatSnackBar) {}

  ngOnChanges() {
    if (this.productId) this.load();
  }

  load() {
    this.loaded = false;
    this.api.productCategories(this.productId).subscribe({
      next: (cats) => {
        this.selected = cats.map((c) => c.id);
        this.loaded = true;
        this.dirty = false;
      },
      error: () => this.snack.open('Não foi possível ler as categorias do produto.', '', { duration: 4000 }),
    });
  }

  save() {
    this.saving = true;
    this.api.setProductCategories(this.productId, this.selected).subscribe({
      next: (cats) => {
        this.saving = false;
        this.dirty = false;
        this.selected = cats.map((c) => c.id);
        this.snack.open('Categorias guardadas', '', { duration: 2500 });
      },
      error: () => {
        this.saving = false;
        this.snack.open('Não foi possível guardar as categorias.', '', { duration: 4000 });
      },
    });
  }
}
