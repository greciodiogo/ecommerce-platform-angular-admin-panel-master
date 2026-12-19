import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subject, Subscription, debounceTime } from 'rxjs';
import { CommunicationsService, ImportResult, MarketingContact, commsErrorMessage } from '../../communications.service';

interface ContactForm {
  email: string;
  name: string;
  company: string;
  tags: string;
  notes: string;
}

const emptyForm = (): ContactForm => ({ email: '', name: '', company: '', tags: '', notes: '' });

/** Contactos fora do ecossistema: investidores, imprensa, parceiros */
@Component({
  selector: 'app-contacts',
  templateUrl: './contacts.component.html',
  styleUrls: ['./contacts.component.scss'],
})
export class ContactsComponent implements OnInit, OnDestroy {
  readonly columns = ['name', 'email', 'tags', 'status', 'actions'];

  rows: MarketingContact[] = [];
  total = 0;
  page = 1;
  perPage = 50;
  search = '';
  tag = '';
  tags: string[] = [];
  loading = false;
  error = '';

  panel: 'none' | 'form' | 'import' = 'none';
  editing: MarketingContact | null = null;
  form: ContactForm = emptyForm();
  saving = false;
  formError = '';

  csv = '';
  importTags = '';
  importing = false;
  importResult?: ImportResult;

  deletingId: number | null = null;

  private readonly search$ = new Subject<void>();
  private sub?: Subscription;

  constructor(private comms: CommunicationsService) {}

  ngOnInit() {
    this.sub = this.search$.pipe(debounceTime(300)).subscribe(() => {
      this.page = 1;
      this.load();
    });
    this.loadTags();
    this.load();
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  load() {
    this.loading = true;
    this.error = '';
    this.comms.contacts(this.search.trim(), this.tag, this.page, this.perPage).subscribe({
      next: (res) => {
        this.rows = res.items;
        this.total = res.total;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.error = commsErrorMessage(err);
      },
    });
  }

  loadTags() {
    this.comms.contactTags().subscribe({ next: (t) => (this.tags = t), error: () => undefined });
  }

  onSearch() {
    this.search$.next();
  }

  setTag(tag: string) {
    this.tag = tag;
    this.page = 1;
    this.load();
  }

  onPage(ev: { pageIndex: number; pageSize: number }) {
    this.page = ev.pageIndex + 1;
    this.perPage = ev.pageSize;
    this.load();
  }

  // ---- Criar / editar ----

  openNew() {
    this.editing = null;
    this.form = emptyForm();
    this.formError = '';
    this.panel = 'form';
  }

  edit(c: MarketingContact) {
    this.editing = c;
    this.form = { email: c.email, name: c.name || '', company: c.company || '', tags: c.tags.join(', '), notes: c.notes || '' };
    this.formError = '';
    this.panel = 'form';
  }

  private splitTags(value: string): string[] {
    return value.split(/[,|]/).map((t) => t.trim().toLowerCase()).filter(Boolean);
  }

  save() {
    const body = {
      name: this.form.name.trim() || null,
      company: this.form.company.trim() || null,
      tags: this.splitTags(this.form.tags),
      notes: this.form.notes.trim() || null,
    };
    if (!this.editing && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.form.email.trim())) {
      this.formError = 'Email inválido.';
      return;
    }
    this.saving = true;
    this.formError = '';
    const req = this.editing
      ? this.comms.updateContact(this.editing.id, body)
      : this.comms.createContact({ ...body, email: this.form.email.trim() });
    req.subscribe({
      next: () => {
        this.saving = false;
        this.panel = 'none';
        this.loadTags();
        this.load();
      },
      error: (err) => {
        this.saving = false;
        this.formError = commsErrorMessage(err);
      },
    });
  }

  toggleSubscription(c: MarketingContact) {
    this.comms.updateContact(c.id, { unsubscribed: !c.unsubscribedAt }).subscribe({
      next: (updated) => Object.assign(c, updated),
      error: (err) => (this.error = commsErrorMessage(err)),
    });
  }

  remove(c: MarketingContact) {
    if (this.deletingId !== c.id) {
      this.deletingId = c.id;
      return;
    }
    this.comms.deleteContact(c.id).subscribe({
      next: () => {
        this.deletingId = null;
        this.load();
      },
      error: (err) => {
        this.deletingId = null;
        this.error = commsErrorMessage(err);
      },
    });
  }

  // ---- Importar ----

  openImport() {
    this.csv = '';
    this.importTags = '';
    this.importResult = undefined;
    this.panel = 'import';
  }

  readFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    file.text().then((text) => (this.csv = text));
    input.value = '';
  }

  runImport() {
    if (!this.csv.trim()) return;
    this.importing = true;
    this.comms.importContacts(this.csv, this.splitTags(this.importTags)).subscribe({
      next: (res) => {
        this.importing = false;
        this.importResult = res;
        this.loadTags();
        this.load();
      },
      error: (err) => {
        this.importing = false;
        this.formError = commsErrorMessage(err);
      },
    });
  }
}
