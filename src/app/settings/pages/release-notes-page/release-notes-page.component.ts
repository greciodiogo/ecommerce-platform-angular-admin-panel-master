import { Component, OnInit } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  AUDIENCES,
  KINDS,
  NoteArea,
  NoteAudience,
  NoteItem,
  NotePlatform,
  PLATFORMS,
  ReleaseNote,
  ReleaseNotesService,
} from '../../../core/release-notes/release-notes.service';

const errText = (e: any, fallback: string) => {
  const m = e?.error?.message;
  return (Array.isArray(m) ? m.join(' ') : m) || fallback;
};

/** Notas de versão (só super admin): rascunhos gerados dos commits, edição e publicação */
@Component({
  selector: 'app-release-notes-page',
  templateUrl: './release-notes-page.component.html',
  styleUrls: ['./release-notes-page.component.scss'],
})
export class ReleaseNotesPageComponent implements OnInit {
  readonly kinds = KINDS;
  readonly audiences = AUDIENCES;
  readonly platforms = PLATFORMS;

  notes: ReleaseNote[] = [];
  areas: NoteArea[] = [];
  filter: 'all' | 'draft' | 'published' = 'all';
  edit: ReleaseNote | null = null;
  loading = true;
  busy = false;
  error = '';
  showPaste = false;
  pasteText = '';
  pasteRepo = 'web';

  constructor(private service: ReleaseNotesService, private snack: MatSnackBar) {}

  ngOnInit() {
    this.load();
    this.service.areas().subscribe({ next: (a) => (this.areas = a), error: () => undefined });
  }

  get visible() {
    return this.notes.filter((n) => this.filter === 'all' || n.status === this.filter);
  }

  load(selectId?: number) {
    this.loading = true;
    this.error = '';
    this.service.list().subscribe({
      next: (list) => {
        this.notes = list;
        this.loading = false;
        const id = selectId ?? this.edit?.id ?? list[0]?.id;
        if (id) this.open(id);
        else this.edit = null;
      },
      error: (e) => {
        this.loading = false;
        this.error = errText(e, 'Não consegui carregar as notas.');
      },
    });
  }

  open(id: number) {
    this.service.get(id).subscribe({
      next: (n) => (this.edit = JSON.parse(JSON.stringify(n))),
      error: (e) => this.toast(errText(e, 'Não consegui abrir a nota.')),
    });
  }

  newNote() {
    this.edit = {
      id: 0,
      title: '',
      version: null,
      platforms: ['admin'],
      status: 'draft',
      showOnOpen: true,
      source: 'manual',
      createdAt: new Date().toISOString(),
      publishedAt: null,
      items: [{ kind: 'new', text: '', audience: 'team', permission: null }],
    };
  }

  generate(text?: string) {
    this.busy = true;
    const body = text ? { text, repoKey: this.pasteRepo } : {};
    this.service.generate(body).subscribe({
      next: (r) => {
        this.busy = false;
        this.showPaste = false;
        this.pasteText = '';
        this.toast(r.drafts.length ? `${r.drafts.length} rascunho(s) a partir de ${r.commits} commits.` : `Nada novo para mostrar (${r.commits} commits lidos).`);
        this.load(r.drafts[0]?.id);
      },
      error: (e) => {
        this.busy = false;
        this.toast(errText(e, 'Não consegui gerar.'));
      },
    });
  }

  togglePlatform(p: NotePlatform) {
    if (!this.edit) return;
    const s = new Set(this.edit.platforms);
    s.has(p) ? s.delete(p) : s.add(p);
    this.edit.platforms = PLATFORMS.map((x) => x.key).filter((k) => s.has(k));
  }

  addItem() {
    const aud: NoteAudience = this.edit?.platforms.includes('admin') ? 'team' : this.edit?.platforms.includes('partner') ? 'partner' : 'customer';
    this.edit?.items.push({ kind: 'new', text: '', audience: aud, permission: null });
  }

  removeItem(i: number) {
    this.edit?.items.splice(i, 1);
  }

  move(i: number, d: number) {
    const it = this.edit?.items;
    if (!it || i + d < 0 || i + d >= it.length) return;
    [it[i], it[i + d]] = [it[i + d], it[i]];
  }

  /** Quem vai ver esta linha (explicação curta ao lado) */
  whoSees(i: NoteItem): string {
    if (i.audience === 'customer') return 'Clientes do website e das apps';
    if (i.audience === 'partner') return 'Lojistas';
    if (!i.permission) return 'Só tu (sem área escolhida)';
    const a = this.areas.find((x) => x.key === i.permission);
    if (a?.locked) return 'Só tu (área trancada)';
    return `Quem tem acesso a ${a?.label || i.permission}`;
  }

  save(then?: 'publish') {
    if (!this.edit) return;
    const body = {
      title: this.edit.title,
      version: this.edit.version,
      platforms: this.edit.platforms,
      showOnOpen: this.edit.showOnOpen,
      items: this.edit.items.filter((i) => i.text.trim()),
    };
    this.busy = true;
    const req = this.edit.id ? this.service.update(this.edit.id, body) : this.service.create(body);
    req.subscribe({
      next: (n) => {
        if (then === 'publish') {
          this.service.publish(n.id).subscribe({
            next: () => this.done(n.id, 'Publicada. Cada pessoa vê-a uma vez.'),
            error: (e) => this.fail(e, 'Guardada, mas não consegui publicar.'),
          });
        } else this.done(n.id, 'Rascunho guardado.');
      },
      error: (e) => this.fail(e, 'Não consegui guardar.'),
    });
  }

  unpublish() {
    if (!this.edit?.id) return;
    this.busy = true;
    this.service.unpublish(this.edit.id).subscribe({
      next: (n) => this.done(n.id, 'Voltou a rascunho: deixa de aparecer.'),
      error: (e) => this.fail(e, 'Não consegui retirar.'),
    });
  }

  discard() {
    if (!this.edit) return;
    if (!this.edit.id) {
      this.edit = null;
      return;
    }
    this.busy = true;
    this.service.remove(this.edit.id).subscribe({
      next: () => {
        this.edit = null;
        this.done(undefined, 'Nota descartada.');
      },
      error: (e) => this.fail(e, 'Não consegui descartar.'),
    });
  }

  statusLabel(s: string) {
    return s === 'published' ? 'Publicada' : s === 'archived' ? 'Arquivada' : 'Rascunho';
  }

  platformLabels(ps: NotePlatform[]) {
    return ps.map((p) => PLATFORMS.find((x) => x.key === p)?.label || p).join(', ');
  }

  private done(id: number | undefined, msg: string) {
    this.busy = false;
    this.toast(msg);
    this.load(id);
  }

  private fail(e: any, msg: string) {
    this.busy = false;
    this.toast(errText(e, msg));
  }

  private toast(msg: string) {
    this.snack.open(msg, 'OK', { duration: 4000 });
  }
}
