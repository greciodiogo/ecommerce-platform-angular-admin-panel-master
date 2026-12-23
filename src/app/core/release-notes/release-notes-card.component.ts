import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { Subscription, timer } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { AppVersionService } from '../version/app-version.service';
import { KINDS, NoteKind, PublicNote, ReleaseNotesService } from './release-notes.service';

/** Diálogo "Novidades no painel" (tema do painel: diálogo Material + botões enc-btn) */
@Component({
  selector: 'app-release-notes-dialog',
  template: `
    <div class="rnd-hero">
      <span class="rnd-icon"><mat-icon fontSet="material-icons-outlined" aria-hidden="true">auto_awesome</mat-icon></span>
      <div class="rnd-hero-text">
        <span class="rnd-pre">Novidades no painel · {{ data.note.publishedAt | date: 'dd/MM/yyyy' }}<ng-container *ngIf="data.note.version"> · versão {{ data.note.version }}</ng-container></span>
        <h1 mat-dialog-title class="rnd-title">{{ data.note.title }}</h1>
      </div>
    </div>
    <div mat-dialog-content class="rnd">
      <div class="rnd-group" *ngFor="let g of groups">
        <span class="enc-status" [class.is-success]="g.kind === 'new'" [class.is-shipping]="g.kind === 'improved'" [class.is-neutral]="g.kind === 'fixed'">{{ g.label }}</span>
        <ul>
          <li *ngFor="let t of g.lines">
            <mat-icon fontSet="material-icons-outlined" aria-hidden="true">{{ g.kind === 'new' ? 'add_circle' : g.kind === 'improved' ? 'trending_up' : 'check_circle' }}</mat-icon>
            <span>{{ t }}</span>
          </li>
        </ul>
      </div>
      <p class="rnd-update" *ngIf="data.updateAvailable">
        <mat-icon fontSet="material-icons-outlined" aria-hidden="true">system_update_alt</mat-icon>
        Para usares estas novidades, o painel vai atualizar. Guarda o que estiveres a fazer antes de continuar.
      </p>
    </div>
    <div mat-dialog-actions align="end">
      <button type="button" class="enc-btn enc-btn-primary" (click)="ref.close(true)" cdkFocusInitial>
        {{ data.updateAvailable ? 'Entendi, atualizar agora' : 'Entendi' }}
      </button>
    </div>
  `,
  styles: [
    `
      .rnd-hero {
        display: flex; align-items: center; gap: 16px; padding: 24px 24px 18px;
        background: var(--enc-accent-soft); border-bottom: 1px solid var(--enc-border);
      }
      .rnd-icon {
        width: 52px; height: 52px; border-radius: 14px; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
        background: var(--enc-accent); color: var(--enc-on-accent); box-shadow: 0 6px 16px rgba(16, 24, 40, 0.12);
      }
      .rnd-icon .mat-icon { font-size: 28px; width: 28px; height: 28px; }
      .rnd-hero-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
      .rnd-pre { font-size: 12px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: var(--enc-accent-strong); }
      .rnd-title.mat-mdc-dialog-title { margin: 0; padding: 0; font-size: 21px; line-height: 1.3; }
      .rnd-title.mat-mdc-dialog-title::before { display: none; }
      .rnd { display: flex; flex-direction: column; gap: 16px; padding: 20px 24px 4px !important; }
      .rnd-group ul { list-style: none; margin: 10px 0 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
      .rnd-group li { display: flex; gap: 10px; align-items: flex-start; font-size: 15px; line-height: 1.45; color: var(--enc-text); }
      .rnd-group li .mat-icon { font-size: 20px; width: 20px; height: 20px; flex-shrink: 0; color: var(--enc-text-2); margin-top: 1px; }
      .rnd-update {
        display: flex; gap: 8px; align-items: flex-start; margin: 0; padding: 10px 12px; border-radius: 8px;
        background: var(--enc-accent-soft); font-size: 13px; color: var(--enc-text);
      }
      .rnd-update .mat-icon { font-size: 18px; width: 18px; height: 18px; flex-shrink: 0; }
    `,
  ],
})
export class ReleaseNotesDialogComponent {
  groups: { kind: NoteKind; label: string; lines: string[] }[];

  constructor(
    public ref: MatDialogRef<ReleaseNotesDialogComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: { note: PublicNote; updateAvailable: boolean },
  ) {
    this.groups = KINDS.map((k) => ({
      kind: k.key,
      label: k.label,
      lines: data.note.items.filter((i) => i.kind === k.key).map((i) => i.text),
    })).filter((g) => g.lines.length);
  }
}

/**
 * Abre as novidades uma vez por pessoa e por nota (só com as linhas das áreas a que tem acesso: a API filtra).
 * O diálogo bloqueia o painel todo (menu incluído) até carregar em "Entendi".
 * Se já houver uma versão nova do painel no servidor, "Entendi" atualiza logo a página.
 */
@Component({
  selector: 'app-release-notes-card',
  template: '',
})
export class ReleaseNotesCardComponent implements OnInit, OnDestroy {
  private sub?: Subscription;
  private open = false;

  constructor(private service: ReleaseNotesService, private dialog: MatDialog, private version: AppVersionService) {}

  ngOnInit() {
    this.sub = timer(4000, 30 * 60_000)
      .pipe(switchMap(() => this.service.pending()))
      .subscribe({
        next: (n) => n && !this.open && this.show(n),
        error: () => undefined, // API sem o módulo: não mostra nada
      });
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  private show(note: PublicNote) {
    this.open = true;
    const updateAvailable = this.version.updateAvailable$.value;
    this.dialog
      .open(ReleaseNotesDialogComponent, { data: { note, updateAvailable }, disableClose: true, autoFocus: 'dialog', width: '560px', panelClass: 'enc-dialog-flush', maxWidth: 'calc(100vw - 32px)' })
      .afterClosed()
      .subscribe(() => {
        this.open = false;
        this.service.seen(note.id).subscribe({
          next: () => this.version.updateAvailable$.value && this.version.reload(),
          error: () => this.version.updateAvailable$.value && this.version.reload(),
        });
      });
  }
}
