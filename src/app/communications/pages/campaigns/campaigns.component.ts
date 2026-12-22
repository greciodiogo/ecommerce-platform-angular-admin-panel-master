import { UserPermissionsService } from '../../../core/permissions/user-permissions.service';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { Router } from '@angular/router';
import { Subject, Subscription, debounceTime } from 'rxjs';
import {
  AUDIENCE_LABEL,
  CAMPAIGN_KIND,
  CAMPAIGN_STATUS,
  CHANNEL_LABEL,
  Campaign,
  CampaignChannel,
  CommunicationsService,
  commsErrorMessage,
  recurrenceText,
} from '../../communications.service';

/** Lista de campanhas com estado e resultados por canal */
@Component({
  selector: 'app-campaigns',
  templateUrl: './campaigns.component.html',
  styleUrls: ['./campaigns.component.scss'],
})
export class CampaignsComponent implements OnInit, OnDestroy {
  readonly columns = ['name', 'audience', 'channels', 'status', 'results'];
  readonly statusInfo = CAMPAIGN_STATUS;
  readonly kindLabels = CAMPAIGN_KIND;
  readonly audienceLabels = AUDIENCE_LABEL;
  readonly channelLabels = CHANNEL_LABEL;
  readonly recurrenceText = recurrenceText;
  readonly filters = [
    { value: '', label: 'Todas' },
    { value: 'draft', label: 'Rascunhos' },
    { value: 'scheduled', label: 'Agendadas' },
    { value: 'recurring', label: 'Repetem-se' },
    { value: 'sending', label: 'A enviar' },
    { value: 'sent', label: 'Enviadas' },
  ];

  rows: Campaign[] = [];
  total = 0;
  page = 1;
  perPage = 25;
  search = '';
  status = '';
  loading = false;
  error = '';
  private readonly search$ = new Subject<void>();
  private subs: Subscription[] = [];
  private timer?: ReturnType<typeof setInterval>;

  /** sem "Ver detalhe" a campanha fica só na lista (não abre) */
  canGet = false;

  constructor(private comms: CommunicationsService, private router: Router, private userPermissions: UserPermissionsService) {
    this.subs.push(this.userPermissions.hasKey$('Campaigns.get').subscribe((v) => (this.canGet = v)));
  }

  ngOnInit() {
    this.subs.push(
      this.search$.pipe(debounceTime(300)).subscribe(() => {
        this.page = 1;
        this.load();
      }),
    );
    this.load();
    // Campanhas a enviar: atualiza os números sozinho
    this.timer = setInterval(() => {
      if (this.rows.some((r) => r.status === 'sending')) this.load(true);
    }, 10_000);
  }

  ngOnDestroy() {
    this.subs.forEach((s) => s.unsubscribe());
    if (this.timer) clearInterval(this.timer);
  }

  load(quiet = false) {
    if (!quiet) this.loading = true;
    this.comms.campaigns(this.search.trim(), this.status, this.page, this.perPage).subscribe({
      next: (res) => {
        this.rows = res.items;
        this.total = res.total;
        this.loading = false;
        this.error = '';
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

  setStatus(value: string) {
    this.status = value;
    this.page = 1;
    this.load();
  }

  onPage(e: PageEvent) {
    this.page = e.pageIndex + 1;
    this.perPage = e.pageSize;
    this.load();
  }

  open(c: Campaign) {
    if (!this.canGet) return;
    this.router.navigate(['/communications/campaigns', c.id]);
  }

  /** "120 enviados · 3 falhados" para um canal */
  summary(c: Campaign, ch: CampaignChannel): string {
    const s = c.stats?.[ch];
    if (!s) return '';
    const ok = ['sent', 'delivered', 'opened', 'clicked'].reduce((a, k) => a + (s[k] || 0), 0);
    const bad = ['failed', 'bounced', 'complained'].reduce((a, k) => a + (s[k] || 0), 0);
    const queued = (s['queued'] || 0) + (s['processing'] || 0);
    const opened = (s['opened'] || 0) + (s['clicked'] || 0);
    const parts = [`${ok} enviados`];
    if (ch === 'email' && opened) parts.push(`${opened} abertos`);
    if (queued) parts.push(`${queued} na fila`);
    if (bad) parts.push(`${bad} falhados`);
    return parts.join(' · ');
  }
}
