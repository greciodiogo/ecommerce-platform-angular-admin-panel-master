import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, Subject, Subscription, debounceTime, of, switchMap } from 'rxjs';
import { RichEditorComponent } from '../../components/rich-editor/rich-editor.component';
import {
  AUDIENCE_LABEL,
  AudiencePreview,
  AudienceType,
  CAMPAIGN_KIND,
  CAMPAIGN_STATUS,
  CHANNEL_LABEL,
  Campaign,
  CampaignChannel,
  CampaignKind,
  CampaignRecurrence,
  CampaignRun,
  CampaignStats,
  RecurrenceFreq,
  WEEKDAY_LABEL,
  recurrenceText,
  CommunicationsService,
  LinkType,
  RecipientSuggestion,
  commsErrorMessage,
} from '../../communications.service';

interface PickedUser {
  id: number;
  name: string;
}

const OK = ['sent', 'delivered', 'opened', 'clicked'];
const BAD = ['failed', 'bounced', 'complained'];

/** Criar, editar, testar e enviar uma campanha; depois de enviada mostra os resultados */
@Component({
  selector: 'app-campaign-edit',
  templateUrl: './campaign-edit.component.html',
  styleUrls: ['./campaign-edit.component.scss'],
})
export class CampaignEditComponent implements OnInit, OnDestroy {
  @ViewChild(RichEditorComponent) editor?: RichEditorComponent;

  readonly statusInfo = CAMPAIGN_STATUS;
  readonly kindLabels = CAMPAIGN_KIND;
  readonly kinds = Object.keys(CAMPAIGN_KIND) as CampaignKind[];
  readonly audienceLabels = AUDIENCE_LABEL;
  readonly audiences: { type: AudienceType; hint: string }[] = [
    { type: 'customers', hint: 'Todos os clientes com conta' },
    { type: 'users', hint: 'Um cliente ou um grupo escolhido à mão' },
    { type: 'shops', hint: 'Lojas com conta de parceiro' },
    { type: 'contacts', hint: 'Investidores, imprensa e parceiros (só email)' },
  ];
  readonly channelLabels = CHANNEL_LABEL;
  readonly channelList: { ch: CampaignChannel; hint: string }[] = [
    { ch: 'push', hint: 'Notificação no telemóvel de quem tem a app' },
    { ch: 'inbox', hint: 'Fica guardada nas notificações da app' },
    { ch: 'email', hint: `Sai de novidades@news.encontrarshopping.com, com "Cancelar subscrição"` },
  ];
  readonly linkTypes: { type: LinkType; label: string }[] = [
    { type: 'none', label: 'Só abrir a app' },
    { type: 'product', label: 'Produto' },
    { type: 'promotion', label: 'Promoção' },
    { type: 'category', label: 'Categoria' },
    { type: 'url', label: 'Ligação (URL)' },
  ];

  id: number | null = null;
  loading = false;
  error = '';
  campaign?: Campaign;

  name = '';
  kind: CampaignKind = 'promotion';
  audienceType: AudienceType = 'customers';
  picked: PickedUser[] = [];
  tags: string[] = [];
  allTags: string[] = [];
  channels: CampaignChannel[] = ['push', 'inbox'];
  pushTitle = '';
  pushBody = '';
  pushImageUrl = '';
  linkType: LinkType = 'none';
  linkId: number | null = null;
  linkUrl = '';
  emailSubject = '';
  emailPreheader = '';
  emailHtml = '';

  preview?: AudiencePreview;
  previewLoading = false;
  private readonly preview$ = new Subject<void>();

  userQuery = '';
  userSuggestions: RecipientSuggestion[] = [];
  private readonly userLookup$ = new Subject<string>();

  saving = false;
  saved = false;
  actionError = '';
  testResult = '';
  confirming = false;
  /** Quando enviar: já, uma vez mais tarde, ou repetir */
  sendMode: 'now' | 'once' | 'repeat' = 'now';
  scheduledAt = '';
  repeatFreq: RecurrenceFreq = 'daily';
  repeatTime = '10:00';
  repeatWeekday = 5;
  repeatMonthday = 1;
  repeatUntil = '';
  readonly weekdays = WEEKDAY_LABEL.map((label, value) => ({ value, label }));
  readonly recurrenceText = recurrenceText;
  runs: CampaignRun[] = [];
  sending = false;

  stats?: CampaignStats;
  failures: { channel: string; email?: string; error?: string; n: number }[] = [];
  private timer?: ReturnType<typeof setInterval>;
  private subs: Subscription[] = [];

  constructor(private comms: CommunicationsService, private route: ActivatedRoute, private router: Router) {}

  /** Remetente mostrado no cartão do email */
  sender: { from: string; replyTo: string | null } | null = null;
  readonly uploadImage = (file: File) => this.comms.uploadCampaignImage(file);

  ngOnInit() {
    this.comms.campaignSender().subscribe({ next: (s) => (this.sender = s), error: () => (this.sender = null) });
    this.subs.push(
      this.preview$
        .pipe(
          debounceTime(400),
          switchMap(() => {
            if (this.audienceType === 'users' && !this.picked.length) return of(null);
            this.previewLoading = true;
            return this.comms.previewAudience(this.audience(), this.channels);
          }),
        )
        .subscribe({
          next: (p) => {
            this.preview = p || undefined;
            this.previewLoading = false;
          },
          error: () => (this.previewLoading = false),
        }),
      this.userLookup$
        .pipe(
          debounceTime(250),
          switchMap((q) => (q.trim().length >= 2 ? this.comms.recipients(q.trim()) : of([] as RecipientSuggestion[]))),
        )
        .subscribe({
          next: (list) => (this.userSuggestions = list.filter((s) => s.userId && !this.picked.some((p) => p.id === s.userId))),
          error: () => (this.userSuggestions = []),
        }),
      this.route.paramMap.subscribe((pm) => {
        const raw = pm.get('id');
        this.id = raw ? Number(raw) : null;
        // Depois de criar, a navegação para /:id não precisa de recarregar
        if (this.id && this.campaign?.id !== this.id) this.load();
        else this.preview$.next();
      }),
    );
    this.comms.contactTags().subscribe({ next: (t) => (this.allTags = t), error: () => undefined });
  }

  ngOnDestroy() {
    this.subs.forEach((s) => s.unsubscribe());
    if (this.timer) clearInterval(this.timer);
  }

  get editable(): boolean {
    return !this.campaign || ['draft', 'scheduled', 'recurring'].includes(this.campaign.status);
  }

  get recurring(): boolean {
    return this.campaign?.status === 'recurring';
  }

  /** Repetição escolhida no painel de envio (para a frase de confirmação) */
  get repeatDraft(): CampaignRecurrence {
    return {
      freq: this.repeatFreq,
      time: this.repeatTime,
      ...(this.repeatFreq === 'weekly' ? { weekday: Number(this.repeatWeekday) } : {}),
      ...(this.repeatFreq === 'monthly' ? { monthday: Number(this.repeatMonthday) } : {}),
      until: this.repeatUntil || null,
    };
  }

  get usesPush(): boolean {
    return this.channels.includes('push') || this.channels.includes('inbox');
  }

  get usesEmail(): boolean {
    return this.channels.includes('email');
  }

  load() {
    this.loading = true;
    this.comms.campaign(this.id!).subscribe({
      next: (c) => {
        this.fill(c);
        this.loading = false;
        if (!this.editable || c.status === 'recurring') this.loadStats();
        if (this.editable) this.preview$.next();
      },
      error: (err) => {
        this.loading = false;
        this.error = commsErrorMessage(err);
      },
    });
  }

  private fill(c: Campaign) {
    this.campaign = c;
    this.name = c.name;
    this.kind = c.kind;
    this.audienceType = c.audience?.type || 'customers';
    this.picked = (c.audience?.userIds || []).map((id) => this.picked.find((p) => p.id === id) || { id, name: `Pessoa #${id}` });
    this.tags = c.audience?.tags || [];
    this.channels = [...(c.channels || [])];
    this.pushTitle = c.pushTitle || '';
    this.pushBody = c.pushBody || '';
    this.pushImageUrl = c.pushImageUrl || '';
    this.linkType = c.link?.type || 'none';
    this.linkId = c.link?.id ?? null;
    this.linkUrl = c.link?.url || '';
    this.emailSubject = c.emailSubject || '';
    this.emailPreheader = c.emailPreheader || '';
    this.emailHtml = c.emailHtml || '';
    if (c.recurrence) {
      this.repeatFreq = c.recurrence.freq;
      this.repeatTime = c.recurrence.time;
      this.repeatWeekday = c.recurrence.weekday ?? 5;
      this.repeatMonthday = c.recurrence.monthday ?? 1;
      this.repeatUntil = c.recurrence.until || '';
    }
    // O editor só existe quando o email está escolhido
    setTimeout(() => {
      if (this.editor && this.editor.html !== this.emailHtml) this.editor.value = this.emailHtml;
    });
  }

  loadStats() {
    this.comms.campaignStats(this.id!).subscribe({
      next: (s) => {
        this.campaign = s.campaign;
        this.stats = s.byChannel;
        this.failures = s.failures;
        this.runs = s.runs || [];
        const live = s.campaign.status === 'sending' || (s.runs || []).some((r) => r.status === 'sending');
        if (live && !this.timer) this.timer = setInterval(() => this.loadStats(), 5000);
        if (!live && this.timer) {
          clearInterval(this.timer);
          this.timer = undefined;
        }
      },
      error: () => undefined,
    });
  }

  // ---- Público e canais ----

  setAudience(type: AudienceType) {
    this.audienceType = type;
    if (type === 'contacts') this.channels = ['email'];
    this.changed();
  }

  toggleChannel(ch: CampaignChannel, on: boolean) {
    this.channels = on ? [...new Set([...this.channels, ch])] : this.channels.filter((c) => c !== ch);
    this.changed();
    if (ch === 'email' && on)
      setTimeout(() => {
        if (this.editor && this.emailHtml) this.editor.value = this.emailHtml;
      });
  }

  channelDisabled(ch: CampaignChannel): boolean {
    return this.audienceType === 'contacts' && ch !== 'email';
  }

  toggleTag(t: string) {
    this.tags = this.tags.includes(t) ? this.tags.filter((x) => x !== t) : [...this.tags, t];
    this.changed();
  }

  onUserQuery(q: string) {
    this.userLookup$.next(q);
  }

  pickUser(s: RecipientSuggestion) {
    if (!s.userId) return;
    this.picked = [...this.picked, { id: s.userId, name: s.name ? `${s.name} (${s.email})` : s.email }];
    this.userQuery = '';
    this.userSuggestions = [];
    this.changed();
  }

  removeUser(id: number) {
    this.picked = this.picked.filter((p) => p.id !== id);
    this.changed();
  }

  closeUserSuggestions() {
    setTimeout(() => (this.userSuggestions = []), 150);
  }

  /** O editor também emite ao ser preenchido: só conta como alteração se o conteúdo mudou */
  onEmailHtml(html: string) {
    if (html === this.emailHtml) return;
    this.emailHtml = html;
    this.changed();
  }

  changed() {
    this.saved = false;
    this.confirming = false;
    this.testResult = '';
    this.preview$.next();
  }

  private audience() {
    return {
      type: this.audienceType,
      ...(this.audienceType === 'users' ? { userIds: this.picked.map((p) => p.id) } : {}),
      ...(this.audienceType === 'contacts' ? { tags: this.tags } : {}),
    };
  }

  private body(): Partial<Campaign> {
    return {
      name: this.name.trim(),
      kind: this.kind,
      channels: this.channels,
      audience: this.audience(),
      pushTitle: this.pushTitle.trim() || null,
      pushBody: this.pushBody.trim() || null,
      pushImageUrl: this.pushImageUrl.trim() || null,
      link:
        this.linkType === 'none'
          ? { type: 'none' }
          : this.linkType === 'url'
          ? { type: 'url', url: this.linkUrl.trim() }
          : { type: this.linkType, id: Number(this.linkId) || 0 },
      emailSubject: this.emailSubject.trim() || null,
      emailPreheader: this.emailPreheader.trim() || null,
      emailHtml: this.emailHtml || null,
    };
  }

  // ---- Ações ----

  private persist(): Observable<Campaign> {
    if (!this.name.trim()) {
      this.actionError = 'Dá um nome à campanha (só a equipa o vê).';
      return new Observable((o) => o.error(null));
    }
    this.actionError = '';
    this.saving = true;
    const req = this.id ? this.comms.updateCampaign(this.id, this.body()) : this.comms.createCampaign(this.body());
    return new Observable<Campaign>((o) => {
      req.subscribe({
        next: (c) => {
          this.saving = false;
          this.saved = true;
          this.campaign = c;
          if (!this.id) {
            this.id = c.id;
            this.router.navigate(['/communications/campaigns', c.id], { replaceUrl: true });
          }
          o.next(c);
          o.complete();
        },
        error: (err) => {
          this.saving = false;
          this.actionError = commsErrorMessage(err);
          o.error(err);
        },
      });
    });
  }

  save() {
    this.persist().subscribe({ error: () => undefined });
  }

  sendTest() {
    this.testResult = '';
    this.persist()
      .pipe(switchMap((c) => this.comms.testCampaign(c.id)))
      .subscribe({
        next: (r) => {
          const names: Record<string, string> = { push: 'Push', inbox: 'Caixa de notificações', email: 'Email' };
          const words: Record<string, string> = {
            sent: 'enviado',
            'no device': 'não tens a app com sessão iniciada neste ambiente',
            'push not configured': 'push não configurado neste ambiente',
            'no email': 'a tua conta não tem email',
            'not allowed in this environment': 'o teu email não está nos destinos permitidos deste ambiente',
          };
          this.testResult = Object.entries(r.result)
            .map(([k, v]) => `${names[k] || k}: ${words[v] || v.replace('devices', 'dispositivos')}`)
            .join(' · ');
        },
        error: (err) => {
          if (err) this.actionError = commsErrorMessage(err);
        },
      });
  }

  askSend() {
    this.persist().subscribe({
      next: () => {
        this.confirming = true;
        this.preview$.next();
      },
      error: () => undefined,
    });
  }

  confirmSend() {
    if (!this.id) return;
    let when: string | null = null;
    let recurrence: CampaignRecurrence | null = null;
    if (this.sendMode === 'once') {
      const d = new Date(this.scheduledAt);
      if (!this.scheduledAt || isNaN(d.getTime()) || d.getTime() < Date.now() + 2 * 60_000) {
        this.actionError = 'Escolhe uma data e hora pelo menos 2 minutos no futuro.';
        return;
      }
      when = d.toISOString();
    }
    if (this.sendMode === 'repeat') recurrence = this.repeatDraft;
    this.sending = true;
    this.actionError = '';
    this.comms.sendCampaign(this.id, when, recurrence).subscribe({
      next: (c) => {
        this.sending = false;
        this.confirming = false;
        this.campaign = c;
        if (c.status === 'sending' || c.status === 'recurring') this.loadStats();
      },
      error: (err) => {
        this.sending = false;
        this.actionError = commsErrorMessage(err);
      },
    });
  }

  cancelCampaign() {
    if (!this.id) return;
    this.comms.cancelCampaign(this.id).subscribe({
      next: (c) => {
        this.campaign = c;
        this.loadStats();
      },
      error: (err) => (this.actionError = commsErrorMessage(err)),
    });
  }

  duplicating = false;

  /** Cria um rascunho igual e abre-o (para reenviar uma campanha já enviada) */
  duplicate() {
    if (!this.id || this.duplicating) return;
    this.duplicating = true;
    this.comms.duplicateCampaign(this.id).subscribe({
      next: (c) => {
        this.duplicating = false;
        // a mesma página com outro id: passar pela lista obriga a carregar o rascunho novo
        this.router
          .navigateByUrl('/communications/campaigns', { skipLocationChange: true })
          .then(() => this.router.navigate(['/communications/campaigns', c.id]));
      },
      error: (err) => {
        this.duplicating = false;
        this.actionError = commsErrorMessage(err);
      },
    });
  }

  deleteDraft() {
    if (!this.id) return;
    this.comms.deleteCampaign(this.id).subscribe({
      next: () => this.router.navigate(['/communications/campaigns']),
      error: (err) => (this.actionError = commsErrorMessage(err)),
    });
  }

  // ---- Resultados ----

  count(ch: CampaignChannel, keys: string[]): number {
    const s = this.stats?.[ch];
    return s ? keys.reduce((a, k) => a + (s[k] || 0), 0) : 0;
  }

  sentCount(ch: CampaignChannel) {
    return this.count(ch, OK);
  }

  failedCount(ch: CampaignChannel) {
    return this.count(ch, BAD);
  }

  queuedCount(ch: CampaignChannel) {
    return this.count(ch, ['queued', 'processing']);
  }

  openedCount() {
    return this.count('email', ['opened', 'clicked']);
  }
}
