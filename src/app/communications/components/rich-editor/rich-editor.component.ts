import { Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { Observable } from 'rxjs';

/** Editor simples para o corpo do email (negrito, itálico, listas, ligações e, opcionalmente, imagens) */
@Component({
  selector: 'app-rich-editor',
  template: `
    <div class="re-toolbar" role="toolbar" aria-label="Formatação">
      <button type="button" (mousedown)="cmd($event, 'bold')" title="Negrito" aria-label="Negrito"><mat-icon>format_bold</mat-icon></button>
      <button type="button" (mousedown)="cmd($event, 'italic')" title="Itálico" aria-label="Itálico"><mat-icon>format_italic</mat-icon></button>
      <button type="button" (mousedown)="cmd($event, 'underline')" title="Sublinhado" aria-label="Sublinhado"><mat-icon>format_underlined</mat-icon></button>
      <span class="re-sep"></span>
      <button type="button" (mousedown)="cmd($event, 'insertUnorderedList')" title="Lista" aria-label="Lista"><mat-icon>format_list_bulleted</mat-icon></button>
      <button type="button" (mousedown)="cmd($event, 'insertOrderedList')" title="Lista numerada" aria-label="Lista numerada"><mat-icon>format_list_numbered</mat-icon></button>
      <span class="re-sep"></span>
      <button type="button" (mousedown)="link($event)" title="Ligação" aria-label="Inserir ligação"><mat-icon>link</mat-icon></button>
      <ng-container *ngIf="uploadImage">
        <button type="button" (mousedown)="pickImage($event)" [disabled]="uploading" title="Inserir imagem" aria-label="Inserir imagem"><mat-icon>{{ uploading ? 'hourglass_top' : 'image' }}</mat-icon></button>
        <input #file type="file" accept="image/png,image/jpeg,image/webp" hidden (change)="onFile($event)" />
      </ng-container>
      <button type="button" (mousedown)="cmd($event, 'removeFormat')" title="Limpar formatação" aria-label="Limpar formatação"><mat-icon>format_clear</mat-icon></button>
    </div>
    <div
      #area
      class="re-area"
      contenteditable="true"
      role="textbox"
      aria-multiline="true"
      [attr.aria-label]="label"
      [attr.data-placeholder]="placeholder"
      (input)="emit()"
      (blur)="emit()"
    ></div>
    <p class="re-error" *ngIf="imageError" role="alert">{{ imageError }}</p>
    <div class="re-link" *ngIf="linking">
      <input class="enc-input" [(ngModel)]="linkUrl" placeholder="https://…" aria-label="Endereço da ligação" (keydown.enter)="applyLink()" />
      <button type="button" class="enc-btn" (click)="linking = false">Cancelar</button>
      <button type="button" class="enc-btn enc-btn-primary" (click)="applyLink()">Inserir</button>
    </div>
  `,
  styles: [
    `
      :host { display: block; border: 1px solid var(--enc-border); border-radius: 8px; background: #fff; }
      .re-toolbar { display: flex; gap: 2px; padding: 4px; border-bottom: 1px solid var(--enc-border); flex-wrap: wrap; }
      .re-toolbar button { border: 0; background: transparent; border-radius: 6px; width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; color: var(--enc-text-2); }
      .re-toolbar button:hover { background: var(--enc-hover); color: var(--enc-text); }
      .re-toolbar .mat-icon { font-size: 20px; width: 20px; height: 20px; }
      .re-sep { width: 1px; background: var(--enc-border); margin: 4px 4px; }
      .re-area { min-height: 220px; padding: 12px 14px; outline: none; font-size: 14px; line-height: 1.55; overflow-wrap: anywhere; }
      .re-area:empty::before { content: attr(data-placeholder); color: var(--enc-muted); }
      .re-area:focus-visible { box-shadow: inset 0 0 0 2px var(--enc-accent-strong); border-radius: 0 0 8px 8px; }
      .re-link { display: flex; gap: 8px; padding: 8px; border-top: 1px solid var(--enc-border); }
      .re-link input { flex: 1; }
      .re-area img { max-width: 100%; height: auto; display: block; margin: 8px 0; border-radius: 6px; }
      .re-error { margin: 0; padding: 6px 12px; font-size: 13px; color: var(--enc-danger, #c0392b); border-top: 1px solid var(--enc-border); }
    `,
  ],
})
export class RichEditorComponent {
  @Input() label = 'Mensagem';
  @Input() placeholder = 'Escreve a mensagem…';
  @Output() htmlChange = new EventEmitter<string>();
  @ViewChild('area', { static: true }) area!: ElementRef<HTMLDivElement>;
  @ViewChild('file') file?: ElementRef<HTMLInputElement>;
  /** Com esta função, o editor mostra o botão de imagem: envia o ficheiro e devolve o endereço público */
  @Input() uploadImage?: (file: File) => Observable<{ url: string | null }>;

  uploading = false;
  imageError = '';

  linking = false;
  linkUrl = '';
  private range?: Range;

  /** Conteúdo atual (vazio se só tiver espaços) */
  get html(): string {
    const el = this.area.nativeElement;
    return el.innerText.trim() || el.querySelector('img') ? el.innerHTML : '';
  }

  set value(html: string) {
    this.area.nativeElement.innerHTML = html || '';
    this.emit();
  }

  cmd(ev: Event, command: string) {
    ev.preventDefault();
    this.area.nativeElement.focus();
    document.execCommand(command, false);
    this.emit();
  }

  link(ev: Event) {
    ev.preventDefault();
    const sel = window.getSelection();
    this.range = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : undefined;
    this.linkUrl = 'https://';
    this.linking = true;
  }

  applyLink() {
    const url = this.linkUrl.trim();
    this.linking = false;
    if (!/^(https?:\/\/|mailto:)/i.test(url)) return;
    this.area.nativeElement.focus();
    const sel = window.getSelection();
    if (this.range && sel) {
      sel.removeAllRanges();
      sel.addRange(this.range);
    }
    if (sel && sel.toString()) document.execCommand('createLink', false, url);
    else document.execCommand('insertHTML', false, `<a href="${url.replace(/"/g, '&quot;')}">${url.replace(/</g, '&lt;')}</a>`);
    this.emit();
  }

  pickImage(ev: Event) {
    ev.preventDefault();
    const sel = window.getSelection();
    const inside = sel && sel.rangeCount && this.area.nativeElement.contains(sel.getRangeAt(0).commonAncestorContainer);
    this.range = inside ? sel!.getRangeAt(0).cloneRange() : undefined;
    this.imageError = '';
    this.file?.nativeElement.click();
  }

  onFile(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f || !this.uploadImage) return;
    if (f.size > 10 * 1024 * 1024) {
      this.imageError = 'A imagem tem de ter até 10 MB.';
      return;
    }
    this.uploading = true;
    this.uploadImage(f).subscribe({
      next: (r) => {
        this.uploading = false;
        if (!r?.url) {
          this.imageError = 'Não foi possível obter o endereço da imagem.';
          return;
        }
        const img = `<img src="${r.url.replace(/"/g, '&quot;')}" alt="" style="max-width:100%;height:auto;display:block;border:0;border-radius:6px">`;
        const area = this.area.nativeElement;
        area.focus();
        const sel = window.getSelection();
        if (this.range && sel) {
          sel.removeAllRanges();
          sel.addRange(this.range);
          document.execCommand('insertHTML', false, img);
        } else {
          area.insertAdjacentHTML('beforeend', img);
        }
        this.emit();
      },
      error: () => {
        this.uploading = false;
        this.imageError = 'Não foi possível carregar a imagem. Tenta de novo.';
      },
    });
  }

  emit() {
    this.htmlChange.emit(this.html);
  }
}
