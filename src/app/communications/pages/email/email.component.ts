import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subject, Subscription, debounceTime, distinctUntilChanged, of, switchMap } from 'rxjs';
import { RichEditorComponent } from '../../components/rich-editor/rich-editor.component';
import {
  CommunicationsService,
  DirectEmail,
  EMAIL_STATUS,
  RECIPIENT_KIND,
  RecipientSuggestion,
  SenderIdentity,
  commsErrorMessage,
} from '../../communications.service';

type Field = 'to' | 'cc' | 'bcc';

const MAX_ATTACHMENTS_BYTES = 25 * 1024 * 1024;
const EMAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

/** Email avulso: escrever a qualquer pessoa em nome próprio (como no painel do Resend) e histórico */
@Component({
  selector: 'app-email',
  templateUrl: './email.component.html',
  styleUrls: ['./email.component.scss'],
})
export class EmailComponent implements OnInit, OnDestroy {
  @ViewChild(RichEditorComponent, { static: true }) editor!: RichEditorComponent;

  readonly statusInfo = EMAIL_STATUS;
  readonly kindLabels = RECIPIENT_KIND;
  readonly columns = ['expand', 'created', 'to', 'subject', 'status'];

  configured = true;
  senders: SenderIdentity[] = [];
  sendersLoaded = false;
  senderId: number | null = null;
  to = '';
  cc = '';
  bcc = '';
  showCc = false;
  subject = '';
  html = '';
  includeSignature = true;
  files: File[] = [];

  confirming = false;
  sending = false;
  sendError = '';
  lastResult?: DirectEmail;

  suggestions: RecipientSuggestion[] = [];
  activeField: Field | null = null;
  private readonly lookup$ = new Subject<string>();

  rows: DirectEmail[] = [];
  total = 0;
  page = 1;
  perPage = 25;
  search = '';
  loading = false;
  error = '';
  expandedId: number | null = null;
  expanded?: DirectEmail;
  private readonly search$ = new Subject<void>();
  private subs: Subscription[] = [];

  constructor(private comms: CommunicationsService, private route: ActivatedRoute) {}

  ngOnInit() {
    const to = this.route.snapshot.queryParamMap.get('to');
    if (to) this.to = to;
    this.comms.status().subscribe({ next: (s) => (this.configured = s.emailConfigured), error: () => undefined });
    this.comms.mySenders().subscribe({
      next: (list) => {
        this.senders = list;
        this.senderId = list[0]?.id ?? null;
        this.sendersLoaded = true;
      },
      error: (err) => {
        this.sendersLoaded = true;
        this.sendError = commsErrorMessage(err);
      },
    });
    this.subs.push(
      this.lookup$
        .pipe(
          debounceTime(250),
          distinctUntilChanged(),
          switchMap((q) => (q.length >= 2 ? this.comms.recipients(q) : of([] as RecipientSuggestion[]))),
        )
        .subscribe({ next: (list) => (this.suggestions = list), error: () => (this.suggestions = []) }),
      this.search$.pipe(debounceTime(300)).subscribe(() => {
        this.page = 1;
        this.load();
      }),
    );
    this.load();
  }

  ngOnDestroy() {
    this.subs.forEach((s) => s.unsubscribe());
  }

  get sender(): SenderIdentity | undefined {
    return this.senders.find((s) => s.id === this.senderId);
  }

  // ---- Destinatários ----

  private list(value: string): string[] {
    return [...new Set(value.split(/[,;\n]/).map((e) => e.trim().toLowerCase()).filter(Boolean))];
  }

  get recipientCount(): number {
    return new Set([...this.list(this.to), ...this.list(this.cc), ...this.list(this.bcc)]).size;
  }

  get invalidRecipients(): string[] {
    return [...this.list(this.to), ...this.list(this.cc), ...this.list(this.bcc)].filter((e) => !EMAIL_RE.test(e));
  }

  onRecipientInput(field: Field, value: string) {
    this.confirming = false;
    this.activeField = field;
    const last = value.split(/[,;]/).pop()?.trim() || '';
    this.lookup$.next(last);
  }

  pick(s: RecipientSuggestion) {
    const field = this.activeField;
    if (!field) return;
    const parts = this[field].split(/[,;]/);
    parts[parts.length - 1] = ` ${s.email}`;
    this[field] = parts.join(',').replace(/^\s*,?\s*/, '') + ', ';
    this.suggestions = [];
    this.lookup$.next('');
  }

  closeSuggestions() {
    setTimeout(() => (this.suggestions = []), 150);
  }

  // ---- Anexos ----

  get filesBytes(): number {
    return this.files.reduce((s, f) => s + f.size, 0);
  }

  addFiles(input: HTMLInputElement) {
    const picked = Array.from(input.files || []);
    this.files = [...this.files, ...picked].slice(0, 10);
    input.value = '';
    this.confirming = false;
  }

  removeFile(i: number) {
    this.files = this.files.filter((_, n) => n !== i);
  }

  size(bytes: number): string {
    return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  // ---- Envio ----

  validate(): string {
    if (!this.senderId) return 'Escolhe o remetente.';
    if (!this.list(this.to).length) return 'Indica pelo menos um destinatário em "Para".';
    if (this.invalidRecipients.length) return `Email inválido: ${this.invalidRecipients.join(', ')}`;
    if (this.recipientCount > 50) return 'Máximo de 50 destinatários.';
    if (!this.subject.trim()) return 'Escreve o assunto.';
    if (!this.html) return 'Escreve a mensagem.';
    if (this.filesBytes > MAX_ATTACHMENTS_BYTES) return 'Os anexos ultrapassam 25 MB.';
    return '';
  }

  askConfirm() {
    this.sendError = this.validate();
    this.lastResult = undefined;
    this.confirming = !this.sendError;
  }

  send() {
    const form = new FormData();
    form.append('senderId', String(this.senderId));
    form.append('to', this.list(this.to).join(','));
    if (this.cc.trim()) form.append('cc', this.list(this.cc).join(','));
    if (this.bcc.trim()) form.append('bcc', this.list(this.bcc).join(','));
    form.append('subject', this.subject.trim());
    form.append('html', this.html);
    form.append('includeSignature', String(this.includeSignature));
    this.files.forEach((f) => form.append('attachments', f, f.name));
    this.sending = true;
    this.sendError = '';
    this.comms.sendEmail(form).subscribe({
      next: (email) => {
        this.sending = false;
        this.confirming = false;
        this.lastResult = email;
        if (email.status !== 'failed') this.reset();
        this.load();
      },
      error: (err) => {
        this.sending = false;
        this.confirming = false;
        this.sendError = commsErrorMessage(err);
      },
    });
  }

  reset() {
    this.to = '';
    this.cc = '';
    this.bcc = '';
    this.subject = '';
    this.files = [];
    this.editor.value = '';
    this.html = '';
  }

  // ---- Histórico ----

  load() {
    this.loading = true;
    this.error = '';
    this.comms.emails(this.search.trim(), this.page, this.perPage).subscribe({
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

  onSearch() {
    this.search$.next();
  }

  onPage(ev: { pageIndex: number; pageSize: number }) {
    this.page = ev.pageIndex + 1;
    this.perPage = ev.pageSize;
    this.load();
  }

  toggle(row: DirectEmail) {
    if (this.expandedId === row.id) {
      this.expandedId = null;
      this.expanded = undefined;
      return;
    }
    this.expandedId = row.id;
    this.expanded = undefined;
    this.comms.email(row.id).subscribe({ next: (e) => (this.expanded = e), error: () => undefined });
  }

  attachmentNames(e: DirectEmail): string {
    return e.attachments.map((a) => a.filename).join(', ');
  }

  tone(status: string): string {
    return this.statusInfo[status as keyof typeof EMAIL_STATUS]?.tone || 'neutral';
  }

  label(status: string): string {
    return this.statusInfo[status as keyof typeof EMAIL_STATUS]?.label || status;
  }
}
