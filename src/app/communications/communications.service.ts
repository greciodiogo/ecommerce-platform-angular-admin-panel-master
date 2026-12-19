import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface SenderIdentity {
  id: number;
  email: string;
  displayName: string;
  replyTo?: string | null;
  signatureHtml?: string | null;
  allowedUserIds: number[];
  active: boolean;
}

export type EmailStatus = 'sending' | 'sent' | 'delivered' | 'delayed' | 'opened' | 'clicked' | 'bounced' | 'complained' | 'failed';

export interface DirectEmail {
  id: number;
  created: string;
  senderIdentityId?: number | null;
  sentByUserId?: number | null;
  fromAddress: string;
  replyTo?: string | null;
  to: string[];
  cc: string[];
  bcc?: string[];
  subject: string;
  html?: string;
  attachments: { filename: string; contentType?: string; size: number }[];
  status: EmailStatus;
  statusAt?: string | null;
  openedAt?: string | null;
  error?: string | null;
}

export interface MarketingContact {
  id: number;
  created: string;
  email: string;
  name?: string | null;
  company?: string | null;
  tags: string[];
  source: string;
  notes?: string | null;
  unsubscribedAt?: string | null;
}

export interface RecipientSuggestion {
  email: string;
  name: string | null;
  kind: 'contact' | 'customer' | 'shop' | 'team';
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface ImportResult {
  created: number;
  updated: number;
  skipped: { line: number; reason: string }[];
}

export interface TeamUser {
  id: number;
  email: string;
  firstName?: string;
  lastName?: string;
  role: string;
}

export const EMAIL_STATUS: Record<EmailStatus, { label: string; tone: string }> = {
  sending: { label: 'A enviar', tone: 'neutral' },
  sent: { label: 'Enviado', tone: 'neutral' },
  delayed: { label: 'Atrasado', tone: 'warning' },
  delivered: { label: 'Entregue', tone: 'success' },
  opened: { label: 'Aberto', tone: 'success' },
  clicked: { label: 'Clicado', tone: 'success' },
  bounced: { label: 'Devolvido', tone: 'danger' },
  complained: { label: 'Marcado como spam', tone: 'danger' },
  failed: { label: 'Falhou', tone: 'danger' },
};

export const RECIPIENT_KIND: Record<RecipientSuggestion['kind'], string> = {
  contact: 'Contacto',
  customer: 'Cliente',
  shop: 'Loja',
  team: 'Equipa',
};

/** Mensagem legível a partir do erro da API */
export function commsErrorMessage(err: any): string {
  if (err?.status === 401 || err?.status === 403) {
    const raw = ([] as string[]).concat(err?.error?.message || []).join(' ');
    if (/sender not allowed/.test(raw)) return 'Não tens autorização para enviar com este remetente.';
    return 'Sem permissão: só administradores.';
  }
  if (err?.status === 503) return 'O envio de email não está configurado neste ambiente (RESEND_API_KEY).';
  if (err?.status === 413) return 'Os anexos ultrapassam 25 MB.';
  const raw = ([] as string[]).concat(err?.error?.message || []).join(' ');
  if (/at least one recipient/.test(raw)) return 'Indica pelo menos um destinatário em "Para".';
  if (/at most \d+ recipients/.test(raw)) return 'Máximo de 50 destinatários. Para mais, usa uma campanha.';
  if (/invalid email: /.test(raw)) return `Email inválido: ${raw.replace(/.*invalid email: /, '')}`;
  if (/not allowed in this environment/.test(raw))
    return `Neste ambiente de testes só se envia para emails da equipa: ${raw.replace(/.*environment: /, '')}`;
  if (/already exists/.test(raw)) return 'Já existe com esse email.';
  return raw || 'Não foi possível concluir. Tenta novamente.';
}

/** Comunicação (Nest): remetentes, email avulso e contactos externos */
@Injectable({ providedIn: 'root' })
export class CommunicationsService {
  private readonly base = `${environment.apiUrl}/communications`;
  private readonly opts = { withCredentials: true };

  constructor(private http: HttpClient) {}

  status(): Observable<{ emailConfigured: boolean }> {
    return this.http.get<{ emailConfigured: boolean }>(`${this.base}/status`, this.opts);
  }

  // Remetentes
  senders(): Observable<SenderIdentity[]> {
    return this.http.get<SenderIdentity[]>(`${this.base}/senders`, this.opts);
  }
  mySenders(): Observable<SenderIdentity[]> {
    return this.http.get<SenderIdentity[]>(`${this.base}/senders/mine`, this.opts);
  }
  createSender(body: Partial<SenderIdentity>): Observable<SenderIdentity> {
    return this.http.post<SenderIdentity>(`${this.base}/senders`, body, this.opts);
  }
  updateSender(id: number, body: Partial<SenderIdentity>): Observable<SenderIdentity> {
    return this.http.patch<SenderIdentity>(`${this.base}/senders/${id}`, body, this.opts);
  }
  deleteSender(id: number): Observable<unknown> {
    return this.http.delete(`${this.base}/senders/${id}`, this.opts);
  }

  // Email avulso
  sendEmail(form: FormData): Observable<DirectEmail> {
    return this.http.post<DirectEmail>(`${this.base}/emails`, form, this.opts);
  }
  emails(q: string, page: number, limit: number): Observable<Page<DirectEmail>> {
    let params = new HttpParams().set('page', page).set('limit', limit);
    if (q) params = params.set('q', q);
    return this.http.get<Page<DirectEmail>>(`${this.base}/emails`, { ...this.opts, params });
  }
  email(id: number): Observable<DirectEmail> {
    return this.http.get<DirectEmail>(`${this.base}/emails/${id}`, this.opts);
  }
  recipients(q: string): Observable<RecipientSuggestion[]> {
    return this.http.get<RecipientSuggestion[]>(`${this.base}/recipients`, { ...this.opts, params: { q } });
  }

  // Contactos externos
  contacts(q: string, tag: string, page: number, limit: number): Observable<Page<MarketingContact>> {
    let params = new HttpParams().set('page', page).set('limit', limit);
    if (q) params = params.set('q', q);
    if (tag) params = params.set('tag', tag);
    return this.http.get<Page<MarketingContact>>(`${this.base}/contacts`, { ...this.opts, params });
  }
  contactTags(): Observable<string[]> {
    return this.http.get<string[]>(`${this.base}/contacts/tags`, this.opts);
  }
  createContact(body: Partial<MarketingContact>): Observable<MarketingContact> {
    return this.http.post<MarketingContact>(`${this.base}/contacts`, body, this.opts);
  }
  updateContact(id: number, body: Partial<MarketingContact> & { unsubscribed?: boolean }): Observable<MarketingContact> {
    return this.http.patch<MarketingContact>(`${this.base}/contacts/${id}`, body, this.opts);
  }
  deleteContact(id: number): Observable<unknown> {
    return this.http.delete(`${this.base}/contacts/${id}`, this.opts);
  }
  importContacts(csv: string, tags: string[]): Observable<ImportResult> {
    return this.http.post<ImportResult>(`${this.base}/contacts/import`, { csv, tags }, this.opts);
  }

  /** Equipa (todos menos clientes), para autorizar o uso de um remetente */
  team(): Observable<TeamUser[]> {
    return this.http.get<TeamUser[]>(`${environment.apiUrl}/users`, { ...this.opts, params: { role: 'exclude-customers' } });
  }
}
