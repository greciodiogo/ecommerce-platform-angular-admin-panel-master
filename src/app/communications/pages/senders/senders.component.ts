import { Component, OnInit } from '@angular/core';
import { forkJoin } from 'rxjs';
import { CommunicationsService, SenderIdentity, TeamUser, commsErrorMessage } from '../../communications.service';

interface SenderForm {
  email: string;
  displayName: string;
  replyTo: string;
  signatureHtml: string;
  allowedUserIds: number[];
  active: boolean;
}

const emptyForm = (): SenderForm => ({ email: '', displayName: '', replyTo: '', signatureHtml: '', allowedUserIds: [], active: true });

/** Remetentes: endereços do domínio verificado no Resend e quem os pode usar */
@Component({
  selector: 'app-senders',
  templateUrl: './senders.component.html',
  styleUrls: ['./senders.component.scss'],
})
export class SendersComponent implements OnInit {
  senders: SenderIdentity[] = [];
  team: TeamUser[] = [];
  loading = false;
  error = '';

  editing: SenderIdentity | null = null;
  showForm = false;
  form: SenderForm = emptyForm();
  saving = false;
  formError = '';
  deletingId: number | null = null;

  constructor(private comms: CommunicationsService) {}

  ngOnInit() {
    this.loading = true;
    forkJoin({ senders: this.comms.senders(), team: this.comms.team() }).subscribe({
      next: ({ senders, team }) => {
        this.senders = senders;
        this.team = team.filter((u) => u.role !== 'disabled').sort((a, b) => this.userName(a).localeCompare(this.userName(b)));
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.error = commsErrorMessage(err);
      },
    });
  }

  reload() {
    this.comms.senders().subscribe({ next: (s) => (this.senders = s), error: (err) => (this.error = commsErrorMessage(err)) });
  }

  userName(u: TeamUser): string {
    return [u.firstName, u.lastName].filter(Boolean).join(' ').trim() || u.email;
  }

  allowedNames(s: SenderIdentity): string {
    const names = s.allowedUserIds.map((id) => this.team.find((u) => u.id === id)).filter(Boolean).map((u) => this.userName(u as TeamUser));
    return names.length ? names.join(', ') : 'Ninguém';
  }

  openNew() {
    this.editing = null;
    this.form = emptyForm();
    this.formError = '';
    this.showForm = true;
  }

  edit(s: SenderIdentity) {
    this.editing = s;
    this.form = {
      email: s.email,
      displayName: s.displayName,
      replyTo: s.replyTo || '',
      signatureHtml: s.signatureHtml || '',
      allowedUserIds: [...s.allowedUserIds],
      active: s.active,
    };
    this.formError = '';
    this.showForm = true;
  }

  toggleUser(id: number, on: boolean) {
    this.form.allowedUserIds = on ? [...new Set([...this.form.allowedUserIds, id])] : this.form.allowedUserIds.filter((u) => u !== id);
  }

  save() {
    if (!this.form.email.trim()) {
      this.formError = 'Indica o email.';
      return;
    }
    if (!this.form.displayName.trim()) {
      this.formError = 'Indica o nome a mostrar.';
      return;
    }
    const body: Partial<SenderIdentity> = {
      email: this.form.email.trim(),
      displayName: this.form.displayName.trim(),
      replyTo: this.form.replyTo.trim() || null,
      signatureHtml: this.form.signatureHtml.trim() || null,
      allowedUserIds: this.form.allowedUserIds,
      active: this.form.active,
    };
    this.saving = true;
    this.formError = '';
    const req = this.editing ? this.comms.updateSender(this.editing.id, body) : this.comms.createSender(body);
    req.subscribe({
      next: () => {
        this.saving = false;
        this.showForm = false;
        this.reload();
      },
      error: (err) => {
        this.saving = false;
        this.formError = commsErrorMessage(err);
      },
    });
  }

  remove(s: SenderIdentity) {
    if (this.deletingId !== s.id) {
      this.deletingId = s.id;
      return;
    }
    this.comms.deleteSender(s.id).subscribe({
      next: () => {
        this.deletingId = null;
        this.reload();
      },
      error: (err) => {
        this.deletingId = null;
        this.error = commsErrorMessage(err);
      },
    });
  }
}
