import { Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';

/** Editor simples para o corpo do email (negrito, itálico, listas, ligações) */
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
    `,
  ],
})
export class RichEditorComponent {
  @Input() label = 'Mensagem';
  @Input() placeholder = 'Escreve a mensagem…';
  @Output() htmlChange = new EventEmitter<string>();
  @ViewChild('area', { static: true }) area!: ElementRef<HTMLDivElement>;

  linking = false;
  linkUrl = '';
  private range?: Range;

  /** Conteúdo atual (vazio se só tiver espaços) */
  get html(): string {
    const el = this.area.nativeElement;
    return el.innerText.trim() ? el.innerHTML : '';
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

  emit() {
    this.htmlChange.emit(this.html);
  }
}
