import { ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';

/**
 * Dropzone do design system: arrastar ficheiros ou escolher no explorador.
 * Emite (files) com os ficheiros aceites (filtra pelo tipo de `accept` e pelo tamanho máximo).
 */
@Component({
  selector: 'enc-dropzone',
  template: `
    <div
      class="enc-dropzone"
      [class.is-over]="over"
      (dragover)="onDragOver($event)"
      (dragleave)="over = false"
      (drop)="onDrop($event)"
    >
      <mat-icon fontSet="material-icons-outlined" aria-hidden="true">cloud_upload</mat-icon>
      <strong>{{ title }}</strong>
      <span>
        ou
        <button type="button" class="enc-link-btn" (click)="input.click()">escolhe ficheiros</button>
        <ng-container *ngIf="hint"> · {{ hint }}</ng-container>
      </span>
      <span class="enc-dropzone-error" *ngIf="error" role="alert">{{ error }}</span>
      <input #input type="file" [accept]="accept" [multiple]="multiple" hidden (change)="onPick(input)" />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Default,
})
export class EncDropzoneComponent {
  @Input() title = 'Arrasta os ficheiros para aqui';
  @Input() hint = '';
  @Input() accept = 'image/*';
  @Input() multiple = true;
  /** Tamanho máximo por ficheiro, em MB (0 = sem limite). */
  @Input() maxSizeMb = 0;
  @Output() files = new EventEmitter<File[]>();
  @ViewChild('input') inputRef!: ElementRef<HTMLInputElement>;

  over = false;
  error = '';

  onDragOver(e: DragEvent) {
    e.preventDefault();
    this.over = true;
  }

  onDrop(e: DragEvent) {
    e.preventDefault();
    this.over = false;
    this.emit(Array.from(e.dataTransfer?.files ?? []));
  }

  onPick(input: HTMLInputElement) {
    this.emit(Array.from(input.files ?? []));
    input.value = '';
  }

  private emit(list: File[]) {
    const okType = (f: File) => {
      if (!this.accept || this.accept === '*') return true;
      return this.accept.split(',').some((a) => {
        const t = a.trim();
        return t.endsWith('/*') ? f.type.startsWith(t.slice(0, -1)) : f.type === t || f.name.toLowerCase().endsWith(t);
      });
    };
    const okSize = (f: File) => !this.maxSizeMb || f.size <= this.maxSizeMb * 1024 * 1024;
    const accepted = list.filter((f) => okType(f) && okSize(f));
    const rejected = list.length - accepted.length;
    this.error = rejected ? `${rejected} ficheiro(s) ignorado(s): tipo ou tamanho não permitido.` : '';
    if (accepted.length) {
      this.files.emit(this.multiple ? accepted : accepted.slice(0, 1));
    }
  }
}
