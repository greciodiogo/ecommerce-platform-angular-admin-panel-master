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
  userId?: number;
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

export type CampaignStatus = 'draft' | 'scheduled' | 'recurring' | 'sending' | 'sent' | 'cancelled' | 'failed';
export type RecurrenceFreq = 'daily' | 'weekly' | 'monthly';

export interface CampaignRecurrence {
  freq: RecurrenceFreq;
  time: string;
  weekday?: number;
  monthday?: number;
  until?: string | null;
}

export interface CampaignRun {
  id: number;
  name: string;
  status: CampaignStatus;
  startedAt?: string | null;
  finishedAt?: string | null;
  stats: CampaignStats;
}
export type CampaignKind = 'promotion' | 'product' | 'institutional' | 'direct';
export type CampaignChannel = 'push' | 'inbox' | 'email';
export type AudienceType = 'customers' | 'shops' | 'users' | 'contacts';
export type LinkType = 'none' | 'product' | 'promotion' | 'category' | 'url';

export interface CampaignAudience {
  type: AudienceType;
  userIds?: number[];
  tags?: string[];
}

export interface CampaignLink {
  type: LinkType;
  id?: number;
  url?: string;
}

/** Totais por canal e estado: { push: { sent: 10, failed: 1 }, ... } */
export type CampaignStats = Partial<Record<CampaignChannel, Record<string, number>>>;

export interface Campaign {
  id: number;
  created: string;
  updated: string;
  name: string;
  kind: CampaignKind;
  channels: CampaignChannel[];
  audience: CampaignAudience;
  pushTitle?: string | null;
  pushBody?: string | null;
  pushImageUrl?: string | null;
  link: CampaignLink;
  emailSubject?: string | null;
  emailPreheader?: string | null;
  emailHtml?: string | null;
  status: CampaignStatus;
  scheduledAt?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  createdByUserId?: number | null;
  sentByUserId?: number | null;
  error?: string | null;
  recurrence?: CampaignRecurrence | null;
  nextRunAt?: string | null;
  parentId?: number | null;
  stats?: CampaignStats;
}

export interface AudiencePreview {
  people: number;
  push: number;
  inbox: number;
  email: number;
  blocked: number;
  total: number;
  sample: string[];
}

export const CAMPAIGN_STATUS: Record<CampaignStatus, { label: string; tone: string }> = {
  draft: { label: 'Rascunho', tone: 'neutral' },
  scheduled: { label: 'Agendada', tone: 'warning' },
  recurring: { label: 'Repete-se', tone: 'success' },
  sending: { label: 'A enviar', tone: 'warning' },
  sent: { label: 'Enviada', tone: 'success' },
  cancelled: { label: 'Cancelada', tone: 'neutral' },
  failed: { label: 'Falhou', tone: 'danger' },
};

export const CAMPAIGN_KIND: Record<CampaignKind, string> = {
  promotion: 'Promoção',
  product: 'Produto',
  institutional: 'Institucional',
  direct: 'Mensagem direta',
};

export const CHANNEL_LABEL: Record<CampaignChannel, string> = {
  push: 'Push',
  inbox: 'Caixa de notificações',
  email: 'Email',
};

const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export const WEEKDAY_LABEL = WEEKDAYS;

/** "Todos os dias às 10:00", "Todas as sextas-feiras às 21:00", "Todos os meses, dia 5, às 09:30" */
export function recurrenceText(r?: CampaignRecurrence | null): string {
  if (!r) return '';
  const end = r.until ? `, até ${r.until.split('-').reverse().join('/')}` : '';
  if (r.freq === 'daily') return `Todos os dias às ${r.time}${end}`;
  if (r.freq === 'weekly') {
    const plural = ['domingos', 'segundas-feiras', 'terças-feiras', 'quartas-feiras', 'quintas-feiras', 'sextas-feiras', 'sábados'];
    const all = r.weekday === 0 || r.weekday === 6 ? 'Todos os' : 'Todas as';
    return `${all} ${plural[r.weekday ?? 0]} às ${r.time}${end}`;
  }
  return `Todos os meses, dia ${r.monthday}, às ${r.time}${end}`;
}

export const AUDIENCE_LABEL: Record<AudienceType, string> = {
  customers: 'Todos os clientes',
  shops: 'Lojas parceiras',
  users: 'Pessoas escolhidas',
  contacts: 'Contactos externos',
};

/** Mensagem legível a partir do erro da API */
export function commsErrorMessage(err: any): string {
  if (err?.status === 401 || err?.status === 403) {
    const raw = ([] as string[]).concat(err?.error?.message || []).join(' ');
    if (/sender not allowed/.test(raw)) return 'Não tens autorização para enviar com este remetente.';
    return 'Sem permissão para esta ação.';
  }
  if (err?.status === 404) return 'Não encontrado, ou não tens permissão para ver isto.';
  if (err?.status === 503) return 'O envio de email não está configurado neste ambiente (RESEND_API_KEY).';
  if (err?.status === 413) return 'Os anexos ultrapassam 25 MB.';
  const raw = ([] as string[]).concat(err?.error?.message || []).join(' ');
  if (/at least one recipient/.test(raw)) return 'Indica pelo menos um destinatário em "Para".';
  if (/at most \d+ recipients/.test(raw)) return 'Máximo de 50 destinatários. Para mais, usa uma campanha.';
  if (/invalid email: /.test(raw)) return `Email inválido: ${raw.replace(/.*invalid email: /, '')}`;
  if (/not allowed in this environment/.test(raw))
    return `Neste ambiente de testes só se envia para emails da equipa: ${raw.replace(/.*environment: /, '')}`;
  if (/already exists/.test(raw)) return 'Já existe com esse email.';
  if (/choose at least one channel/.test(raw)) return 'Escolhe pelo menos um canal.';
  if (/push title and text are required/.test(raw)) return 'O push precisa de título e texto.';
  if (/email subject and content are required/.test(raw)) return 'O email precisa de assunto e conteúdo.';
  if (/external contacts only receive email/.test(raw)) return 'Os contactos externos só recebem email. Tira o push e a caixa de notificações.';
  if (/choose at least one user/.test(raw)) return 'Escolhe pelo menos uma pessoa.';
  if (/invalid link url/.test(raw)) return 'A ligação tem de começar por https://';
  if (/invalid link id/.test(raw)) return 'Indica o número (ID) do destino.';
  if (/campaign already sent/.test(raw)) return 'Esta campanha já foi enviada e não pode ser alterada.';
  if (/only drafts can be deleted/.test(raw)) return 'Só se podem apagar rascunhos.';
  if (/not scheduled or sending/.test(raw)) return 'A campanha não está agendada nem a enviar.';
  if (/recurrence time/.test(raw)) return 'Indica a hora no formato HH:mm.';
  if (/recurrence weekday/.test(raw)) return 'Escolhe o dia da semana.';
  if (/recurrence monthday/.test(raw)) return 'Escolhe um dia do mês entre 1 e 28.';
  if (/recurrence end/.test(raw)) return 'A data de fim não é válida.';
  if (/recurrence already ended/.test(raw)) return 'A data de fim já passou.';
  if (/invalid recurrence/.test(raw)) return 'Escolhe como se repete (diário, semanal ou mensal).';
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

  // Campanhas
  campaigns(q: string, status: string, page: number, limit: number): Observable<Page<Campaign>> {
    let params = new HttpParams().set('page', page).set('limit', limit);
    if (q) params = params.set('q', q);
    if (status) params = params.set('status', status);
    return this.http.get<Page<Campaign>>(`${this.base}/campaigns`, { ...this.opts, params });
  }
  campaign(id: number): Observable<Campaign> {
    return this.http.get<Campaign>(`${this.base}/campaigns/${id}`, this.opts);
  }
  campaignStats(id: number): Observable<{ campaign: Campaign; byChannel: CampaignStats; failures: { channel: string; email?: string; error?: string; n: number }[]; runs: CampaignRun[] }> {
    return this.http.get<any>(`${this.base}/campaigns/${id}/stats`, this.opts);
  }
  createCampaign(body: Partial<Campaign>): Observable<Campaign> {
    return this.http.post<Campaign>(`${this.base}/campaigns`, body, this.opts);
  }
  updateCampaign(id: number, body: Partial<Campaign>): Observable<Campaign> {
    return this.http.patch<Campaign>(`${this.base}/campaigns/${id}`, body, this.opts);
  }
  /** Remetente das campanhas e endereço de resposta */
  campaignSender(): Observable<{ from: string; replyTo: string | null }> {
    return this.http.get<{ from: string; replyTo: string | null }>(`${this.base}/campaigns/sender`, this.opts);
  }
  /** Carrega uma imagem para o corpo do email (fica em JPEG, até 1200 px) */
  uploadCampaignImage(file: File): Observable<{ path: string; url: string | null }> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<{ path: string; url: string | null }>(`${this.base}/campaigns/images`, form, this.opts);
  }
  /** Novo rascunho com o mesmo conteúdo */
  duplicateCampaign(id: number): Observable<Campaign> {
    return this.http.post<Campaign>(`${this.base}/campaigns/${id}/duplicate`, {}, this.opts);
  }
  deleteCampaign(id: number): Observable<unknown> {
    return this.http.delete(`${this.base}/campaigns/${id}`, this.opts);
  }
  previewAudience(audience: CampaignAudience, channels: CampaignChannel[]): Observable<AudiencePreview> {
    return this.http.post<AudiencePreview>(`${this.base}/campaigns/audience/preview`, { audience, channels }, this.opts);
  }
  testCampaign(id: number): Observable<{ to: string; result: Record<string, string> }> {
    return this.http.post<any>(`${this.base}/campaigns/${id}/test`, {}, this.opts);
  }
  sendCampaign(id: number, scheduledAt?: string | null, recurrence?: CampaignRecurrence | null): Observable<Campaign> {
    return this.http.post<Campaign>(`${this.base}/campaigns/${id}/send`, { scheduledAt: scheduledAt || null, recurrence: recurrence || null }, this.opts);
  }
  cancelCampaign(id: number): Observable<Campaign> {
    return this.http.post<Campaign>(`${this.base}/campaigns/${id}/cancel`, {}, this.opts);
  }

  /** Equipa (todos menos clientes), para autorizar o uso de um remetente */
  team(): Observable<TeamUser[]> {
    return this.http.get<TeamUser[]>(`${environment.apiUrl}/users`, { ...this.opts, params: { role: 'exclude-customers' } });
  }
}
