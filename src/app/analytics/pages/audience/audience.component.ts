import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

type Channel = 'all' | 'web' | 'app';
interface Val { value: number; previous: number }
interface Row { label: string; value: number; count: number; share?: number; people?: number; results?: number }

export interface Audience {
  configured: boolean;
  days: number;
  channel: Channel;
  generatedAt: string;
  kpis: { visitors: Val; views: Val; sessions: Val; sessionDuration: Val; bounceRate: Val };
  split: { web: number; app: number };
  live: { web: number; app: number };
  daily: { day: string; web: number; app: number }[];
  pages: Row[];
  screens: Row[];
  sources: Row[];
  devices: Row[];
  os: Row[];
  cities: Row[];
  funnel: { step: string; value: number }[];
  searches: Row[];
  products: Row[];
}

interface Kpi { label: string; value: string; delta: number | null; inverse?: boolean; sub?: string }

/** Audiência do website e das apps (PostHog) */
@Component({
  selector: 'app-audience',
  templateUrl: './audience.component.html',
  styleUrls: ['../analytics-dashboard/analytics-dashboard.component.scss', './audience.component.scss'],
})
export class AudienceComponent implements OnInit {
  readonly periods = [
    { days: 7, label: '7 dias' },
    { days: 14, label: '14 dias' },
    { days: 30, label: '30 dias' },
    { days: 90, label: '90 dias' },
  ];
  days = 14;
  channel: Channel = 'all';
  loading = false;
  error = '';
  data: Audience | null = null;
  kpis: Kpi[] = [];
  trend = { labels: [] as string[], values: [] as number[] };

  constructor(private http: HttpClient) {}

  ngOnInit() {
    this.load();
  }

  setDays(d: number) {
    this.days = d;
    this.load();
  }

  setChannel(c: Channel) {
    this.channel = c;
    this.load();
  }

  load() {
    this.loading = true;
    this.error = '';
    this.http
      .get<Audience>(`${environment.apiUrl}/analytics/audience`, {
        params: { days: String(this.days), channel: this.channel },
        withCredentials: true,
      })
      .subscribe({
        next: (d) => {
          // rep-bars usa count: igual ao valor
          if (d.configured) {
            (['pages', 'screens', 'sources', 'devices', 'os', 'cities', 'searches', 'products'] as const).forEach((k) => {
              const list = d[k] || [];
              const max = Math.max(1, ...list.map((r) => r.value));
              d[k] = list.map((r) => ({ ...r, count: r.value, share: r.value / max }));
            });
          }
          this.data = d;
          if (d.configured) this.build(d);
          this.loading = false;
        },
        error: (e) => {
          const m = e?.error?.message;
          this.error = (Array.isArray(m) ? m.join(' ') : m) || 'Não foi possível carregar a audiência.';
          this.loading = false;
        },
      });
  }

  private delta(v: Val): number | null {
    if (!v.previous) return null;
    return (v.value - v.previous) / v.previous;
  }

  private build(d: Audience) {
    const n = (x: number) => Math.round(x).toLocaleString('pt-PT');
    const k = d.kpis;
    this.kpis = [
      { label: 'Visitantes', value: n(k.visitors.value), delta: this.delta(k.visitors), sub: d.channel === 'all' ? `${n(d.split.web)} site · ${n(d.split.app)} apps` : undefined },
      { label: 'Páginas e ecrãs vistos', value: n(k.views.value), delta: this.delta(k.views) },
      { label: 'Sessões', value: n(k.sessions.value), delta: this.delta(k.sessions) },
      { label: 'Duração média da sessão', value: this.duration(k.sessionDuration.value), delta: this.delta(k.sessionDuration) },
      { label: 'Taxa de rejeição', value: `${Math.round(k.bounceRate.value * 100)}%`, delta: this.delta(k.bounceRate), inverse: true, sub: 'sessões com 1 só página' },
    ];
    const pick = (r: { web: number; app: number }) => (d.channel === 'web' ? r.web : d.channel === 'app' ? r.app : r.web + r.app);
    this.trend = {
      labels: d.daily.map((x) => x.day.slice(8, 10) + '/' + x.day.slice(5, 7)),
      values: d.daily.map(pick),
    };
  }

  duration(sec: number) {
    const s = Math.round(sec || 0);
    const m = Math.floor(s / 60);
    return m ? `${m}m ${s % 60}s` : `${s}s`;
  }

  funnelPct(i: number) {
    const f = this.data?.funnel || [];
    if (!f.length || !f[0].value) return 0;
    return f[i].value / f[0].value;
  }

  get liveTotal() {
    return this.data ? this.data.live.web + this.data.live.app : 0;
  }

  readonly peopleSub = (r: any) => (r.people ? `${r.people.toLocaleString('pt-PT')} pessoas` : '');
  readonly searchSub = (r: any) => (r.results === 0 ? 'sem resultados' : `~${r.results} resultados`);

  get sourceRows() {
    return (this.data?.sources || []).map((r) => ({ ...r, label: r.label === '$direct' ? 'Direto (link ou endereço)' : r.label }));
  }

  trackKpi(_: number, k: Kpi) {
    return k.label;
  }
}
