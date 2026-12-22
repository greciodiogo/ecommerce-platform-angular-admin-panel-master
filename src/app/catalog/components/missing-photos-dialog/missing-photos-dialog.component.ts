import { HttpClient } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';

interface MissingPhoto {
  id: number;
  name: string;
  price: number | null;
  visible: boolean;
  reason: 'sem-foto' | 'partida';
  photoId: number | null;
}

type RowState = 'idle' | 'busy' | 'done' | 'error';

/**
 * "Fotos em falta": produtos sem foto ou com a 1.ª foto partida, um por linha, para carregar a imagem ali mesmo.
 * Ao carregar: grava a foto nova e apaga a partida (assim a nova passa a ser a 1.ª). Devolve true se mudou alguma coisa.
 */
@Component({
  selector: 'app-missing-photos-dialog',
  template: `
    <h2 mat-dialog-title>Fotos em falta</h2>
    <div mat-dialog-content class="mp-content">
      <p class="mp-sub" *ngIf="!loading && !error">
        {{ pending }} produto{{ pending === 1 ? '' : 's' }} por tratar. Escolhe a imagem em cada linha: a foto partida é substituída.
      </p>
      <div class="mp-tools" *ngIf="!loading && !error">
        <label class="enc-search">
          <input type="search" placeholder="Nome ou ID" aria-label="Pesquisar" [(ngModel)]="q" />
        </label>
        <label class="mp-check"><input type="checkbox" [(ngModel)]="onlyVisible" /> Só visíveis na loja</label>
        <button type="button" class="enc-btn" (click)="load(true)">Verificar de novo</button>
      </div>
      <p *ngIf="loading" class="mp-sub">A verificar as fotos de todos os produtos…</p>
      <p *ngIf="error" class="mp-err">{{ error }}</p>
      <table class="mp-table" *ngIf="!loading && !error">
        <thead>
          <tr><th>ID</th><th>Produto</th><th>Situação</th><th>Imagem</th></tr>
        </thead>
        <tbody>
          <tr *ngFor="let p of filtered; trackBy: trackId" [class.is-done]="state[p.id] === 'done'">
            <td class="mp-id">{{ p.id }}</td>
            <td>
              {{ p.name }}
              <span class="mp-muted" *ngIf="!p.visible"> · oculto</span>
              <span class="mp-muted" *ngIf="p.price != null"> · {{ p.price | number: '1.0-0' }} Kz</span>
            </td>
            <td>
              <span class="mp-tag" [class.is-broken]="p.reason === 'partida'">{{ p.reason === 'partida' ? 'Foto partida' : 'Sem foto' }}</span>
            </td>
            <td class="mp-action">
              <ng-container [ngSwitch]="state[p.id] || 'idle'">
                <span *ngSwitchCase="'busy'" class="mp-muted">A carregar…</span>
                <span *ngSwitchCase="'done'" class="mp-ok">Feito ✓</span>
                <ng-container *ngSwitchDefault>
                  <label class="enc-btn enc-btn-primary mp-file">
                    Escolher imagem
                    <input type="file" accept="image/*" (change)="upload(p, $event)" />
                  </label>
                  <span *ngIf="state[p.id] === 'error'" class="mp-err"> Falhou, tenta de novo</span>
                </ng-container>
              </ng-container>
            </td>
          </tr>
          <tr *ngIf="!filtered.length"><td colspan="4" class="mp-muted">Nada por tratar.</td></tr>
        </tbody>
      </table>
    </div>
    <div mat-dialog-actions align="end">
      <button type="button" class="enc-btn" (click)="ref.close(changed)">Fechar</button>
    </div>
  `,
  styles: [
    `
      .mp-content { min-width: min(860px, 90vw); }
      .mp-sub { margin: 0 0 12px; color: var(--enc-text-2); font-size: 14px; }
      .mp-tools { display: flex; gap: 12px; align-items: center; margin-bottom: 12px; flex-wrap: wrap; }
      .mp-check { display: flex; gap: 6px; align-items: center; font-size: 14px; }
      .mp-table { width: 100%; border-collapse: collapse; font-size: 14px; }
      .mp-table th { text-align: left; font-weight: 600; padding: 8px; border-bottom: 1px solid var(--enc-border, #e5e5e5); }
      .mp-table td { padding: 8px; border-bottom: 1px solid var(--enc-border, #eee); vertical-align: middle; }
      .mp-table tr.is-done td { opacity: 0.55; }
      .mp-id { width: 60px; color: var(--enc-text-2); }
      .mp-action { width: 210px; white-space: nowrap; }
      .mp-file { position: relative; overflow: hidden; cursor: pointer; }
      .mp-file input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
      .mp-tag { font-size: 12px; padding: 2px 8px; border-radius: 10px; background: #f1f1f1; }
      .mp-tag.is-broken { background: #fff1d6; color: #8a5a00; }
      .mp-muted { color: var(--enc-text-2); font-size: 13px; }
      .mp-ok { color: #1f7a3a; font-weight: 600; }
      .mp-err { color: #b3261e; font-size: 13px; }
    `,
  ],
})
export class MissingPhotosDialogComponent implements OnInit {
  items: MissingPhoto[] = [];
  state: Record<number, RowState> = {};
  loading = true;
  error = '';
  q = '';
  onlyVisible = true;
  changed = false;
  private api = environment.apiUrl;

  constructor(public ref: MatDialogRef<MissingPhotosDialogComponent, boolean>, private http: HttpClient) {}

  ngOnInit() {
    this.load();
  }

  get filtered(): MissingPhoto[] {
    const q = this.q.trim().toLowerCase();
    return this.items.filter(
      (p) => (!this.onlyVisible || p.visible) && (!q || p.name.toLowerCase().includes(q) || String(p.id) === q),
    );
  }

  get pending(): number {
    return this.filtered.filter((p) => this.state[p.id] !== 'done').length;
  }

  trackId = (_: number, p: MissingPhoto) => p.id;

  async load(refresh = false) {
    this.loading = true;
    this.error = '';
    try {
      this.items = await firstValueFrom(
        this.http.get<MissingPhoto[]>(`${this.api}/products/missing-photos${refresh ? '?refresh=1' : ''}`, { withCredentials: true }),
      );
    } catch {
      this.error = 'Não foi possível obter a lista. Tenta de novo.';
    }
    this.loading = false;
  }

  async upload(p: MissingPhoto, event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.state[p.id] = 'busy';
    try {
      const form = new FormData();
      form.append('file', file);
      await firstValueFrom(this.http.post(`${this.api}/products/${p.id}/photos`, form, { withCredentials: true }));
      if (p.photoId) {
        await firstValueFrom(this.http.delete(`${this.api}/products/${p.id}/photos/${p.photoId}`, { withCredentials: true }));
      }
      this.state[p.id] = 'done';
      this.changed = true;
    } catch {
      this.state[p.id] = 'error';
    }
  }
}
