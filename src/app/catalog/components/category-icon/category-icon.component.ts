import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

interface CategoryIcon {
  icon_path: string | null;
  url: string | null;
}

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'];

/**
 * Imagem da categoria mostrada no website e nas apps (categories.icon_path no Supabase).
 * Pré-visualiza a atual e substitui-a logo ao escolher um ficheiro (não depende do botão Save do formulário).
 */
@Component({
  selector: 'app-category-icon',
  template: `
    <section class="category-icon">
      <p class="muted">É a imagem que aparece no website e nas apps. PNG com fundo transparente, JPEG ou WebP, até 5 MB.</p>
      <div class="row">
        <div class="preview" [class.empty]="!previewUrl">
          <img *ngIf="previewUrl" [src]="previewUrl" [alt]="'Imagem da categoria ' + (categoryName || '')" (error)="broken = true" [hidden]="broken" />
          <span *ngIf="!previewUrl">Sem imagem</span>
          <span *ngIf="previewUrl && broken" class="error">Imagem não encontrada no armazenamento</span>
        </div>
        <div class="actions">
          <label class="upload" [class.disabled]="uploading">
            <input type="file" [accept]="accepted" (change)="onFile($event)" [disabled]="uploading" />
            <span>{{ uploading ? 'A enviar…' : (icon?.icon_path ? 'Substituir imagem' : 'Adicionar imagem') }}</span>
          </label>
          <code *ngIf="icon?.icon_path" class="path">{{ icon?.icon_path }}</code>
          <span *ngIf="message" class="ok">{{ message }}</span>
          <span *ngIf="error" class="error">{{ error }}</span>
        </div>
      </div>
    </section>
  `,
  styles: [
    `
      .category-icon { margin: 0; }
      .muted { color: var(--enc-text-2); font-size: 13px; margin: 0 0 14px; }
      .row { display: flex; flex-wrap: wrap; gap: 20px; align-items: flex-start; }
      .preview { width: 160px; height: 160px; border: 1px solid var(--enc-border); border-radius: var(--enc-radius); display: flex; align-items: center; justify-content: center;
        background: repeating-conic-gradient(#f2f2f2 0% 25%, #fff 0% 50%) 50% / 16px 16px; overflow: hidden; text-align: center; font-size: 13px; color: rgba(0,0,0,.6); }
      .preview img { max-width: 100%; max-height: 100%; object-fit: contain; }
      .actions { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
      .upload { position: relative; display: inline-flex; align-items: center; justify-content: center; min-height: 38px; padding: 0 16px; border-radius: var(--enc-radius-sm);
        background: var(--enc-accent); color: var(--enc-on-accent); font-weight: 600; font-size: 14px; cursor: pointer; width: fit-content; }
      .upload:hover { filter: brightness(0.95); }
      .upload:focus-within { outline: 2px solid var(--enc-accent-strong); outline-offset: 2px; }
      .upload input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
      .upload.disabled { opacity: 0.6; cursor: progress; }
      .path { font-size: 12px; color: var(--enc-muted); overflow-wrap: anywhere; }
      .ok { color: #11663a; }
      .error { color: #b3261e; }
    `,
  ],
})
export class CategoryIconComponent implements OnChanges {
  @Input() categoryId: number | null = null;
  @Input() categoryName = '';

  readonly accepted = ACCEPTED.join(',');
  icon: CategoryIcon | null = null;
  previewUrl: string | null = null;
  uploading = false;
  broken = false;
  message = '';
  error = '';

  constructor(private http: HttpClient) {}

  private get base() {
    return `${environment.apiUrl}/categories/${this.categoryId}/icon`;
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['categoryId'] && this.categoryId) {
      this.load();
    }
  }

  load() {
    this.http.get<CategoryIcon>(this.base, { withCredentials: true }).subscribe({
      next: (icon) => this.show(icon),
      error: () => (this.error = 'Não foi possível carregar a imagem da categoria.'),
    });
  }

  onFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.categoryId) return;
    this.message = '';
    this.error = '';
    if (!ACCEPTED.includes(file.type)) {
      this.error = 'Formato não suportado. Use PNG, JPEG, WebP, GIF ou SVG.';
      return;
    }
    if (file.size > MAX_BYTES) {
      this.error = 'A imagem tem mais de 5 MB.';
      return;
    }
    const form = new FormData();
    form.append('file', file);
    this.uploading = true;
    this.http.put<CategoryIcon>(this.base, form, { withCredentials: true }).subscribe({
      next: (icon) => {
        this.uploading = false;
        this.show(icon);
        this.message = 'Imagem atualizada. Já aparece no website e nas apps.';
      },
      error: (e) => {
        this.uploading = false;
        this.error = e?.status === 401 || e?.status === 403
          ? 'Sem permissão para alterar a imagem (só administradores e gestores).'
          : e?.error?.message?.[0] || 'Não foi possível enviar a imagem. Tente novamente.';
      },
    });
  }

  private show(icon: CategoryIcon) {
    this.icon = icon;
    this.broken = false;
    // cache-busting: o mesmo caminho nunca se repete, mas o browser pode ter a anterior em cache
    this.previewUrl = icon.url ? `${icon.url}?v=${Date.now()}` : null;
  }
}
