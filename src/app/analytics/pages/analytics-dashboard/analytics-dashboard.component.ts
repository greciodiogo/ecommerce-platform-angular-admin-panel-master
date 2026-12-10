import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { Row } from '../../../reports/report-calc';
import { AppStoresOverview, Platform, PlatformMetrics, StoreReview } from '../../app-stores/app-stores.model';
import { AppStoresService, NOT_DEPLOYED } from '../../app-stores/app-stores.service';

/** Limiares de "mau comportamento" do Google Play (acima disto a app perde visibilidade na loja). */
export const CRASH_LIMIT = 0.0109;
export const ANR_LIMIT = 0.0047;

interface Kpi {
  label: string;
  value: string;
  sub?: string;
  delta?: number | null;
  inverse?: boolean;
  state?: 'ok' | 'warn' | 'bad';
  stateLabel?: string;
}

const nf = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 });
const pf = (v: number) => `${(v * 100).toLocaleString('pt-PT', { maximumFractionDigits: 2 })}%`;

@Component({
  selector: 'app-analytics-dashboard',
  templateUrl: './analytics-dashboard.component.html',
  styleUrls: ['./analytics-dashboard.component.scss'],
})
export class AnalyticsDashboardComponent implements OnInit, OnDestroy {
  periods = [
    { days: 7, label: '7 dias' },
    { days: 30, label: '30 dias' },
    { days: 90, label: '90 dias' },
  ];
  days = 30;

  data: AppStoresOverview = NOT_DEPLOYED;
  deployed = false;
  loading = true;
  error = '';
  syncing = false;

  kpis: Kpi[] = [];
  breakdown: Platform = 'android';
  countries: Row[] = [];
  versions: Row[] = [];
  ratingRows: Row[] = [];
  trendA = { labels: [] as string[], values: [] as number[] };
  trendI = { labels: [] as string[], values: [] as number[] };
  crashTrend = { labels: [] as string[], values: [] as number[] };

  reviews: StoreReview[] = [];
  reviewsLoading = false;
  revPlatform: Platform | '' = '';
  revUnanswered = true;
  revRating: number | null = null;
  replying: Record<string, string> = {};
  sending: Record<string, boolean> = {};
  replyError: Record<string, string> = {};

  crashLimit = CRASH_LIMIT;
  anrLimit = ANR_LIMIT;

  private subs: Subscription[] = [];

  constructor(private stores: AppStoresService) {}

  ngOnInit() {
    this.load();
  }

  ngOnDestroy() {
    this.subs.forEach((s) => s.unsubscribe());
  }

  get anyConnected() {
    return this.data.android.status.connected || this.data.ios.status.connected;
  }

  private range() {
    const to = new Date();
    to.setDate(to.getDate() - 1); // as lojas publicam com 1–2 dias de atraso
    const from = new Date(to);
    from.setDate(from.getDate() - (this.days - 1));
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    return { from: iso(from), to: iso(to) };
  }

  setDays(d: number) {
    this.days = d;
    this.load();
  }

  load() {
    this.loading = true;
    this.error = '';
    const { from, to } = this.range();
    this.subs.push(
      this.stores.overview(from, to).subscribe({
        next: ({ data, deployed }) => {
          this.data = data;
          this.deployed = deployed;
          this.loading = false;
          if (!data.android.status.connected && data.ios.status.connected) this.breakdown = 'ios';
          this.build();
          if (this.anyConnected) this.loadReviews();
        },
        error: () => {
          this.loading = false;
          this.error = 'Não foi possível carregar os dados das lojas.';
        },
      }),
    );
  }

  sync() {
    this.syncing = true;
    this.stores.sync().subscribe({
      next: () => {
        this.syncing = false;
        this.load();
      },
      error: () => (this.syncing = false),
    });
  }

  setBreakdown(p: Platform) {
    this.breakdown = p;
    this.buildBreakdown();
  }

  private delta(cur?: number, prev?: number): number | null {
    if (cur == null || !prev) return null;
    return (cur - prev) / prev;
  }

  private build() {
    const a = this.data.android;
    const i = this.data.ios;
    const sum = (x?: number, y?: number) => (x ?? 0) + (y ?? 0);
    const has = (m: PlatformMetrics) => m.status.connected;
    const ratingCount = sum(has(a) ? a.totals.ratingsCount : 0, has(i) ? i.totals.ratingsCount : 0);
    const avgRating = ratingCount
      ? ((has(a) ? (a.totals.avgRating ?? 0) * (a.totals.ratingsCount ?? 0) : 0) + (has(i) ? (i.totals.avgRating ?? 0) * (i.totals.ratingsCount ?? 0) : 0)) / ratingCount
      : 0;
    const crash = a.totals.crashRate;
    const anr = a.totals.anrRate;
    const health = (v: number | undefined, lim: number): Pick<Kpi, 'state' | 'stateLabel'> =>
      v == null ? {} : v >= lim ? { state: 'bad', stateLabel: 'Acima do limite da Play' } : v >= lim * 0.7 ? { state: 'warn', stateLabel: 'Perto do limite' } : { state: 'ok', stateLabel: 'Saudável' };

    this.kpis = [
      {
        label: 'Instalações',
        value: nf.format(sum(a.totals.installs, i.totals.installs)),
        sub: `Android ${has(a) && a.totals.installs != null ? nf.format(a.totals.installs) : '—'} · iOS ${has(i) && i.totals.installs != null ? nf.format(i.totals.installs) : '—'}`,
        delta: this.delta(sum(a.totals.installs, i.totals.installs), sum(a.previous?.installs, i.previous?.installs)),
      },
      {
        label: 'Desinstalações',
        value: has(a) && a.totals.uninstalls != null ? nf.format(a.totals.uninstalls) : '—',
        sub: 'Só Android (a Apple não divulga)',
        delta: this.delta(a.totals.uninstalls, a.previous?.uninstalls),
        inverse: true,
      },
      {
        label: 'Dispositivos ativos',
        value: a.totals.activeDevices == null && i.totals.activeDevices == null ? '—' : nf.format(sum(a.totals.activeDevices, i.totals.activeDevices)),
        sub: a.totals.activeDevices == null && i.totals.activeDevices == null ? 'Ainda sem dados das lojas' : 'Último dia do período',
        delta: this.delta(sum(a.totals.activeDevices, i.totals.activeDevices), sum(a.previous?.activeDevices, i.previous?.activeDevices)),
      },
      {
        label: 'Avaliação média',
        value: ratingCount ? `${avgRating.toLocaleString('pt-PT', { maximumFractionDigits: 1 })} ★` : '—',
        sub: ratingCount ? `${nf.format(ratingCount)} ${ratingCount === 1 ? 'avaliação' : 'avaliações'}` : 'Sem avaliações',
      },
      { label: 'Crashes (Android)', value: crash != null ? pf(crash) : '—', sub: `Limite da Play: ${pf(CRASH_LIMIT)}`, delta: this.delta(crash, a.previous?.crashRate), inverse: true, ...health(crash, CRASH_LIMIT) },
      { label: 'ANR (Android)', value: anr != null ? pf(anr) : '—', sub: `App sem resposta · limite ${pf(ANR_LIMIT)}`, delta: this.delta(anr, a.previous?.anrRate), inverse: true, ...health(anr, ANR_LIMIT) },
    ];

    const lbl = (d: string) => new Date(d).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' });
    this.trendA = { labels: a.daily.map((p) => lbl(p.date)), values: a.daily.map((p) => p.installs ?? 0) };
    this.trendI = { labels: i.daily.map((p) => lbl(p.date)), values: i.daily.map((p) => p.installs ?? 0) };
    this.crashTrend = { labels: a.daily.map((p) => lbl(p.date)), values: a.daily.map((p) => p.crashRate ?? 0) };
    this.buildBreakdown();
  }

  private toRows(s: { label: string; value: number }[]): Row[] {
    const max = Math.max(1, ...s.map((x) => x.value));
    return s
      .slice()
      .sort((x, y) => y.value - x.value)
      .map((x) => ({ label: x.label, value: x.value, count: x.value, share: x.value / max }));
  }

  private buildBreakdown() {
    const m = this.data[this.breakdown];
    const region = new Intl.DisplayNames(['pt-PT'], { type: 'region' });
    this.countries = this.toRows(m.countries.map((c) => ({ label: /^[A-Z]{2}$/.test(c.label) ? region.of(c.label) || c.label : c.label, value: c.value })));
    this.versions = this.toRows(m.versions);
    const r = m.ratings;
    this.ratingRows = r ? this.toRows([5, 4, 3, 2, 1].map((n) => ({ label: '★'.repeat(n), value: (r as any)[n] || 0 }))).sort((x, y) => y.label.length - x.label.length) : [];
  }

  /* ---------- Avaliações ---------- */
  loadReviews() {
    this.reviewsLoading = true;
    this.stores.reviews({ platform: this.revPlatform, unanswered: this.revUnanswered, rating: this.revRating }).subscribe({
      next: (r) => {
        this.reviews = r;
        this.reviewsLoading = false;
      },
      error: () => {
        this.reviews = [];
        this.reviewsLoading = false;
      },
    });
  }

  setRevPlatform(p: Platform | '') {
    this.revPlatform = p;
    this.loadReviews();
  }

  setRevUnanswered(v: boolean) {
    this.revUnanswered = v;
    this.loadReviews();
  }

  setRevRating(n: number | null) {
    this.revRating = this.revRating === n ? null : n;
    this.loadReviews();
  }

  startReply(r: StoreReview) {
    this.replying[r.id] = this.replying[r.id] ?? '';
  }

  cancelReply(r: StoreReview) {
    delete this.replying[r.id];
    delete this.replyError[r.id];
  }

  /** A Play aceita até 350 caracteres; a App Store até 5970. */
  replyLimit(r: StoreReview) {
    return r.platform === 'android' ? 350 : 5970;
  }

  sendReply(r: StoreReview) {
    const text = (this.replying[r.id] || '').trim();
    if (!text || text.length > this.replyLimit(r)) return;
    this.sending[r.id] = true;
    delete this.replyError[r.id];
    this.stores.reply(r, text).subscribe({
      next: (updated) => {
        this.sending[r.id] = false;
        r.reply = updated?.reply ?? { text, date: new Date().toISOString() };
        delete this.replying[r.id];
      },
      error: () => {
        this.sending[r.id] = false;
        this.replyError[r.id] = 'A loja recusou a resposta. Tenta de novo mais tarde.';
      },
    });
  }

  stars(n: number) {
    return '★★★★★'.slice(0, Math.round(n)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(n));
  }

  ago(iso?: string | null) {
    if (!iso) return 'nunca';
    const h = (Date.now() - new Date(iso).getTime()) / 3600000;
    if (h < 1) return 'há menos de 1 h';
    if (h < 24) return `há ${Math.round(h)} h`;
    return `há ${Math.round(h / 24)} dias`;
  }

  /** O Nest marca com "AVISO:" o que falhou em parte (a sincronização correu na mesma). */
  isWarning(m: PlatformMetrics) {
    return !!m.status.lastError && m.status.lastError.startsWith('AVISO:');
  }

  errorText(m: PlatformMetrics) {
    return (m.status.lastError || '').replace(/^AVISO:\s*/, '');
  }

  trackReview = (_: number, r: StoreReview) => r.platform + r.id;
  trackKpi = (_: number, k: Kpi) => k.label;
}
