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
    <h1 mat-dialog-title>{{ data.note.title }}</h1>
    <div mat-dialog-content class="rnd">
      <p class="rnd-pre">Novidades no painel · {{ data.note.publishedAt | date: 'dd/MM/yyyy' }}<ng-container *ngIf="data.note.version"> · versão {{ data.note.version }}</ng-container></p>
      <div class="rnd-group" *ngFor="let g of groups">
        <span class="enc-status" [class.is-success]="g.kind === 'new'" [class.is-shipping]="g.kind === 'improved'" [class.is-neutral]="g.kind === 'fixed'">{{ g.label }}</span>
        <ul>
          <li *ngFor="let t of g.lines">{{ t }}</li>
        </ul>
      </div>
      <p class="rnd-update" *ngIf="data.updateAvailable">Para usares estas novidades, o painel vai atualizar. Guarda o que estiveres a fazer antes de continuar.</p>
    </div>
    <div mat-dialog-actions align="end">
      <button type="button" class="enc-btn enc-btn-primary" (click)="ref.close(true)" cdkFocusInitial>
        {{ data.updateAvailable ? 'Entendi, atualizar agora' : 'Entendi' }}
      </button>
    </div>
  `,
  styles: [
    `
      .rnd { display: flex; flex-direction: column; gap: 14px; max-width: 520px; }
      .rnd-pre { margin: 0; font-size: 13px; color: var(--enc-text-2); }
      .rnd-group ul { margin: 8px 0 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; font-size: 14px; line-height: 1.45; color: var(--enc-text); }
      .rnd-update { margin: 0; padding: 10px 12px; border-radius: 8px; background: var(--enc-accent-soft); font-size: 13px; color: var(--enc-text); }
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
      .open(ReleaseNotesDialogComponent, { data: { note, updateAvailable }, disableClose: true, autoFocus: 'dialog', width: '560px', maxWidth: 'calc(100vw - 32px)' })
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
