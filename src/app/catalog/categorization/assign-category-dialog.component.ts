import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { CategorySuggestion } from './categorization.service';

export interface AssignCategoryDialogData {
  /** nomes dos produtos (para o título) */
  names: string[];
  suggestions?: CategorySuggestion[];
}

/** Escolher categorias para um ou vários produtos; devolve os IDs escolhidos. */
@Component({
  selector: 'app-assign-category-dialog',
  template: `
    <h2 mat-dialog-title>Atribuir categoria</h2>
    <div mat-dialog-content>
      <p class="acd-sub">
        <ng-container *ngIf="data.names.length === 1">{{ data.names[0] }}</ng-container>
        <ng-container *ngIf="data.names.length > 1">{{ data.names.length }} produtos selecionados</ng-container>
      </p>
      <app-category-picker [(selected)]="selected" [autofocus]="true" [suggestions]="data.suggestions || []"></app-category-picker>
    </div>
    <div mat-dialog-actions align="end">
      <button type="button" class="enc-btn" mat-dialog-close>Cancelar</button>
      <button type="button" class="enc-btn enc-btn-primary" [disabled]="!selected.length" (click)="ref.close(selected)">
        Atribuir{{ selected.length > 1 ? ' ' + selected.length + ' categorias' : '' }}
      </button>
    </div>
  `,
  styles: [`.acd-sub { margin: 0 0 12px; color: var(--enc-text-2); font-size: 14px; }`],
})
export class AssignCategoryDialogComponent {
  selected: number[] = [];

  constructor(public ref: MatDialogRef<AssignCategoryDialogComponent, number[]>, @Inject(MAT_DIALOG_DATA) public data: AssignCategoryDialogData) {}
}
