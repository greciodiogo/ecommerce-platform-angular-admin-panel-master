import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { Subscription, timer } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { KINDS, NoteKind, PublicNote, ReleaseNotesService } from './release-notes.service';

/**
 * Card "Novidades no painel": aparece uma vez por pessoa e por nota, só com as linhas das áreas
 * a que a pessoa tem acesso (a API já filtra). Fecha com "Entendi" e não volta.
 */
@Component({
  selector: 'app-release-notes-card',
  template: `
    <div class="rnc-backdrop" *ngIf="note" (click)="close()"></div>
    <div class="rnc" *ngIf="note" role="dialog" aria-modal="true" aria-labelledby="rnc-title">
      <div class="rnc-head">
        <span class="rnc-icon"><mat-icon fontSet="material-icons-outlined" aria-hidden="true">auto_awesome</mat-icon></span>
        <div>
          <div class="rnc-pre">Novidades no painel · {{ note.publishedAt | date: 'dd/MM/yyyy' }}<ng-container *ngIf="note.version"> · versão {{ note.version }}</ng-container></div>
          <h2 id="rnc-title">{{ note.title }}</h2>
        </div>
      </div>
      <div class="rnc-body">
        <div class="rnc-group" *ngFor="let g of groups">
          <span class="rnc-kind" [attr.data-kind]="g.kind">{{ g.label }}</span>
          <ul>
            <li *ngFor="let t of g.lines">{{ t }}</li>
          </ul>
        </div>
      </div>
      <div class="rnc-foot">
        <button type="button" class="enc-btn enc-btn-primary" (click)="close()" cdkFocusInitial>Entendi</button>
      </div>
    </div>
  `,
  styles: [
    `
      .rnc-backdrop { position: fixed; inset: 0; background: rgba(29, 36, 48, 0.5); z-index: 1100; }
      .rnc {
        position: fixed; z-index: 1101; left: 50%; top: 50%; transform: translate(-50%, -50%);
        width: min(560px, calc(100vw - 32px)); max-height: calc(100vh - 48px); display: flex; flex-direction: column;
        background: var(--enc-surface, #fff); border-radius: 16px; overflow: hidden; box-shadow: 0 24px 60px rgba(16, 24, 40, 0.28);
      }
      .rnc-head { display: flex; gap: 14px; align-items: center; padding: 20px 22px; background: #1d2430; color: #fff; }
      .rnc-head h2 { margin: 2px 0 0; font-size: 19px; color: #fff; }
      .rnc-icon { width: 46px; height: 46px; border-radius: 12px; background: #ffb81c; color: #1d2430; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .rnc-pre { font-size: 12px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: #ffb81c; }
      .rnc-body { padding: 18px 22px; overflow: auto; display: flex; flex-direction: column; gap: 14px; }
      .rnc-group ul { margin: 8px 0 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; font-size: 14px; line-height: 1.45; }
      .rnc-kind { font-size: 12px; font-weight: 600; padding: 3px 10px; border-radius: 8px; }
      .rnc-kind[data-kind='new'] { background: #e7f6ee; color: #0b6b3a; }
      .rnc-kind[data-kind='improved'] { background: #e6f4f6; color: #0b5f6e; }
      .rnc-kind[data-kind='fixed'] { background: #f2f4f7; color: #344054; }
      .rnc-foot { display: flex; justify-content: flex-end; padding: 14px 22px; border-top: 1px solid var(--enc-border, #eef0f3); }
    `,
  ],
})
export class ReleaseNotesCardComponent implements OnInit, OnDestroy {
  note: PublicNote | null = null;
  groups: { kind: NoteKind; label: string; lines: string[] }[] = [];
  private sub?: Subscription;

  constructor(private service: ReleaseNotesService) {}

  ngOnInit() {
    // ao entrar (com uma pequena espera para não competir com o dashboard) e depois de 30 em 30 min
    this.sub = timer(4000, 30 * 60_000)
      .pipe(switchMap(() => this.service.pending()))
      .subscribe({
        next: (n) => {
          if (n && !this.note) this.show(n);
        },
        error: () => undefined, // API sem o módulo (ex.: produção ainda sem a migration): não mostra nada
      });
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  @HostListener('document:keydown.escape')
  onEsc() {
    if (this.note) this.close();
  }

  private show(n: PublicNote) {
    this.note = n;
    this.groups = KINDS.map((k) => ({ kind: k.key, label: k.label, lines: n.items.filter((i) => i.kind === k.key).map((i) => i.text) })).filter(
      (g) => g.lines.length,
    );
  }

  close() {
    const n = this.note;
    this.note = null;
    if (n) this.service.seen(n.id).subscribe({ error: () => undefined });
  }
}
