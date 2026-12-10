import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import {
  bucketFor,
  channel,
  city,
  commission,
  delta,
  deliveryFee,
  emailOf,
  groupBy,
  inPeriod,
  isCancelled,
  isValidOrder,
  itemCost,
  itemsRevenue,
  orderTotal,
  payment,
  Period,
  PresetKey,
  PRESETS,
  presetPeriod,
  previousPeriod,
  Row,
  salesKpis,
  SalesKpis,
  series,
  withShare,
} from './report-calc';
import { ReportData, ReportDataService } from './report-data.service';
import { downloadXlsx } from './report-export';

type Tab = 'sales' | 'cancel' | 'products' | 'customers' | 'delivery';

interface Kpi {
  label: string;
  value: number;
  money?: boolean;
  pct?: boolean;
  delta?: number | null;
  /** true quando subir é mau (ex.: cancelamentos) */
  inverse?: boolean;
  hint?: string;
}

@Component({
  selector: 'app-reports',
  templateUrl: './reports.component.html',
  styleUrls: ['./reports.component.scss'],
})
export class ReportsComponent implements OnInit, OnDestroy {
  tabs: { key: Tab; label: string; icon: string }[] = [
    { key: 'sales', label: 'Vendas', icon: 'payments' },
    { key: 'cancel', label: 'Cancelamentos', icon: 'block' },
    { key: 'products', label: 'Produtos e lojas', icon: 'inventory_2' },
    { key: 'customers', label: 'Clientes', icon: 'group' },
    { key: 'delivery', label: 'Entregas', icon: 'local_shipping' },
  ];
  presets = PRESETS;

  tab: Tab = 'sales';
  preset: PresetKey = 'year';
  customStart = '';
  customEnd = '';

  data?: ReportData;
  loading = true;
  error = '';
  exporting = false;

  period!: Period;
  prev!: Period;
  periodLabel = '';
  bucketLabel = '';

  // Resultados (calculados em refresh(), nunca em getters)
  kpis: Kpi[] = [];
  trend = { labels: [] as string[], values: [] as number[] };
  trend2 = { labels: [] as string[], values: [] as number[] };
  rowsA: Row[] = [];
  rowsB: Row[] = [];
  rowsC: Row[] = [];
  rowsD: Row[] = [];
  table: any[] = [];
  notes: string[] = [];
  extraList: any[] = [];

  private cur: any[] = [];
  private sub?: Subscription;

  constructor(private reportData: ReportDataService, private route: ActivatedRoute, private router: Router) {}

  ngOnInit() {
    const q = this.route.snapshot.queryParamMap;
    const t = q.get('tab') as Tab;
    if (this.tabs.some((x) => x.key === t)) this.tab = t;
    const p = q.get('periodo') as PresetKey;
    if (this.presets.some((x) => x.key === p)) this.preset = p;
    this.load();
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  load(force = false) {
    this.loading = true;
    this.error = '';
    this.sub?.unsubscribe();
    this.sub = this.reportData.load(force).subscribe({
      next: (d) => {
        this.data = d;
        this.loading = false;
        this.refresh();
      },
      error: () => {
        this.loading = false;
        this.error = 'Não foi possível carregar os dados dos relatórios.';
      },
    });
  }

  setTab(t: Tab) {
    this.tab = t;
    this.syncUrl();
    this.refresh();
  }

  setPreset(p: PresetKey) {
    this.preset = p;
    if (p === 'custom' && !this.customStart) {
      const y = presetPeriod('30d');
      this.customStart = this.iso(y.start);
      this.customEnd = this.iso(new Date(y.end.getTime() - 86400000));
    }
    this.syncUrl();
    this.refresh();
  }

  setCustom() {
    if (this.customStart && this.customEnd && this.customStart <= this.customEnd) this.refresh();
  }

  private syncUrl() {
    this.router.navigate([], { queryParams: { tab: this.tab, periodo: this.preset === 'custom' ? null : this.preset }, replaceUrl: true });
  }

  private iso(d: Date) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  private fmtDate(d: Date) {
    return d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  refresh() {
    if (!this.data) return;
    const all = this.data.orders;
    if (this.preset === 'custom' && this.customStart && this.customEnd) {
      const [ys, ms, ds] = this.customStart.split('-').map(Number);
      const [ye, me, de] = this.customEnd.split('-').map(Number);
      this.period = { start: new Date(ys, ms - 1, ds), end: new Date(ye, me - 1, de + 1) };
    } else {
      this.period = presetPeriod(this.preset, all[0] ? new Date(all[0].created) : undefined);
    }
    this.prev = previousPeriod(this.period);
    this.periodLabel = `${this.fmtDate(this.period.start)} – ${this.fmtDate(new Date(this.period.end.getTime() - 86400000))}`;
    const b = bucketFor(this.period);
    this.bucketLabel = b === 'day' ? 'por dia' : b === 'week' ? 'por semana' : 'por mês';

    this.cur = all.filter((o) => inPeriod(o.created, this.period));
    const before = all.filter((o) => inPeriod(o.created, this.prev));
    this.notes = [];
    this.extraList = [];
    this.table = [];
    this.rowsA = this.rowsB = this.rowsC = this.rowsD = [];
    this.trend2 = { labels: [], values: [] };

    const k = salesKpis(this.cur);
    const kp = salesKpis(before);
    const comparable = this.preset !== 'all';
    const d = (a: number, b: number) => (comparable ? delta(a, b) : null);

    switch (this.tab) {
      case 'sales':
        return this.buildSales(k, kp, d);
      case 'cancel':
        return this.buildCancel(k, kp, d);
      case 'products':
        return this.buildProducts(k, kp, d);
      case 'customers':
        return this.buildCustomers(before, d);
      case 'delivery':
        return this.buildDelivery(k, kp, d);
    }
  }

  /* ---------- Vendas ---------- */
  private buildSales(k: SalesKpis, kp: SalesKpis, d: (a: number, b: number) => number | null) {
    const valid = this.cur.filter(isValidOrder);
    this.kpis = [
      { label: 'Receita', value: k.revenue, money: true, delta: d(k.revenue, kp.revenue), hint: 'Produtos + entregas das encomendas não canceladas' },
      { label: 'Comissão Encontrar', value: k.commission, money: true, delta: d(k.commission, kp.commission), hint: 'Preço de venda − preço de compra' },
      { label: 'Encomendas', value: k.valid, delta: d(k.valid, kp.valid), hint: `${k.orders} feitas, ${k.cancelled} canceladas` },
      { label: 'Valor médio', value: k.avg, money: true, delta: d(k.avg, kp.avg), hint: 'Por encomenda não cancelada' },
    ];
    this.trend = series(valid, this.period, (os) => os.reduce((a, o) => a + orderTotal(o), 0));
    this.rowsA = groupBy(valid, channel, orderTotal);
    this.rowsB = groupBy(valid, payment, orderTotal);
    this.rowsC = withShare([
      { label: 'Produtos', value: k.items, count: k.valid },
      { label: 'Entregas', value: k.delivery, count: k.valid },
    ]);
    if (this.cur.some((o) => o.status === 'pending' || o.status === 'open'))
      this.notes.push('Inclui encomendas ainda pendentes ou em aberto (não canceladas).');
  }

  /* ---------- Cancelamentos ---------- */
  private buildCancel(k: SalesKpis, kp: SalesKpis, d: (a: number, b: number) => number | null) {
    const canc = this.cur.filter(isCancelled);
    const lost = canc.reduce((a, o) => a + orderTotal(o), 0);
    const lostPrev = this.data!.orders.filter((o) => inPeriod(o.created, this.prev) && isCancelled(o)).reduce((a, o) => a + orderTotal(o), 0);
    const hours = canc.map((o) => (new Date(o.updated).getTime() - new Date(o.created).getTime()) / 3600000).filter((h) => h >= 0).sort((a, b) => a - b);
    const median = hours.length ? hours[Math.floor(hours.length / 2)] : 0;
    this.kpis = [
      { label: 'Taxa de cancelamento', value: k.cancelRate, pct: true, delta: d(k.cancelRate, kp.cancelRate), inverse: true, hint: `${k.cancelled} de ${k.orders} encomendas` },
      { label: 'Canceladas', value: k.cancelled, delta: d(k.cancelled, kp.cancelled), inverse: true },
      { label: 'Valor perdido', value: lost, money: true, delta: d(lost, lostPrev), inverse: true, hint: 'Total das encomendas canceladas' },
      { label: 'Tempo até cancelar', value: median, hint: 'Mediana, em horas (última alteração da encomenda)' },
    ];
    const rate = (os: any[]) => (os.length ? os.filter(isCancelled).length / os.length : 0);
    this.trend = series(this.cur, this.period, rate);
    this.trend2 = series(canc, this.period, (os) => os.length);
    const rateBy = (key: (o: any) => string) =>
      withShare(
        groupBy(this.cur, key).map((r) => {
          const os = this.cur.filter((o) => key(o) === r.label);
          return { label: r.label, value: rate(os), count: os.length, extra: os.filter(isCancelled).length };
        }).filter((r) => r.count >= 1).sort((a, b) => b.value - a.value),
      );
    this.rowsA = rateBy(channel);
    this.rowsB = rateBy(payment);
    this.rowsC = rateBy(city);
    this.table = canc
      .slice()
      .reverse()
      .slice(0, 20)
      .map((o) => ({ id: o.id, number: o.order_number || '#' + o.id, created: o.created, name: o.fullName, channel: channel(o), payment: payment(o), city: city(o), total: orderTotal(o) }));
    this.notes.push('A encomenda não guarda o motivo do cancelamento nem quem cancelou. Para perceber o porquê, vale a pena passar a registá-lo.');
  }

  /* ---------- Produtos e lojas ---------- */
  private buildProducts(k: SalesKpis, kp: SalesKpis, d: (a: number, b: number) => number | null) {
    const valid = this.cur.filter(isValidOrder);
    const items = valid.flatMap((o) => (o.items || []).map((i: any) => ({ ...i, _order: o })));
    const byProd = new Map<string, Row & { units: number; cost: number }>();
    const byShop = new Map<string, Row & { cost: number; units: number }>();
    items.forEach((i) => {
      const name = i.product?.name || `Produto removido #${i.product?.id ?? '?'}`;
      const rev = Number(i.price || 0) * Number(i.quantity || 0);
      const cost = itemCost(i);
      const p = byProd.get(name) ?? { label: name, value: 0, count: 0, units: 0, cost: 0 };
      p.value += rev;
      p.units += Number(i.quantity || 0);
      p.count += 1;
      p.cost += cost;
      byProd.set(name, p);
      const sname = i.product?.shop?.shopName || 'Sem loja';
      const s = byShop.get(sname) ?? { label: sname, value: 0, count: 0, cost: 0, units: 0 };
      s.value += cost;
      s.cost += rev;
      s.units += Number(i.quantity || 0);
      s.count += 1;
      byShop.set(sname, s);
    });
    const prods = [...byProd.values()];
    this.rowsA = withShare(prods.map((p) => ({ label: p.label, value: p.units, count: p.count })).sort((a, b) => b.value - a.value));
    this.rowsB = withShare(prods.map((p) => ({ label: p.label, value: p.value, count: p.units })).sort((a, b) => b.value - a.value));
    this.rowsC = withShare([...byShop.values()].map((s) => ({ label: s.label, value: s.value, count: s.units, extra: s.cost })).sort((a, b) => b.value - a.value));

    const soldEver = new Set(this.data!.orders.flatMap((o) => (o.items || []).map((i: any) => i.product?.id)).filter(Boolean));
    const visible = this.data!.products.filter((p) => p.visible !== false);
    this.extraList = visible
      .filter((p) => !soldEver.has(p.id))
      .map((p) => ({ id: p.id, name: p.name, shop: p.shop?.shopName || '—', price: Number(p.price || 0), stock: p.stock, created: p.created }))
      .sort((a, b) => +new Date(a.created) - +new Date(b.created));
    const owed = [...byShop.values()].reduce((a, s) => a + s.value, 0);
    this.kpis = [
      { label: 'Unidades vendidas', value: k.units, delta: d(k.units, kp.units) },
      { label: 'Produtos diferentes', value: prods.length, hint: 'Vendidos no período' },
      { label: 'A pagar às lojas', value: owed, money: true, hint: 'Preço de compra dos itens vendidos' },
      { label: 'Nunca vendidos', value: this.extraList.length, hint: `de ${visible.length} produtos visíveis` },
    ];
    this.notes.push('"A pagar às lojas" usa o preço de compra atual do produto. Se o preço mudou depois da venda, o valor pode diferir.');
  }

  /* ---------- Clientes ---------- */
  private buildCustomers(before: any[], d: (a: number, b: number) => number | null) {
    const cs = this.data!.customers;
    const newC = cs.filter((c) => inPeriod(c.registered, this.period));
    const newPrev = cs.filter((c) => inPeriod(c.registered, this.prev));
    const valid = this.cur.filter(isValidOrder);
    const allValid = this.data!.orders.filter(isValidOrder);
    const buyers = groupBy(valid, emailOf, orderTotal);
    const buyersPrev = new Set(before.filter(isValidOrder).map(emailOf));
    const firstOrder = new Map<string, number>();
    allValid.forEach((o) => {
      const e = emailOf(o);
      const t = new Date(o.created).getTime();
      if (!firstOrder.has(e) || t < firstOrder.get(e)!) firstOrder.set(e, t);
    });
    const returning = buyers.filter((b) => (firstOrder.get(b.label) ?? 0) < this.period.start.getTime());
    const names = new Map<string, string>();
    valid.forEach((o) => names.set(emailOf(o), o.fullName || emailOf(o)));
    this.kpis = [
      { label: 'Novos registos', value: newC.length, delta: d(newC.length, newPrev.length) },
      { label: 'Clientes que compraram', value: buyers.length, delta: d(buyers.length, buyersPrev.size) },
      { label: 'Voltaram a comprar', value: returning.length, hint: 'Já tinham comprado antes do período' },
      { label: 'Conversão de registos', value: newC.length ? newC.filter((c) => valid.some((o) => emailOf(o) === String(c.email).toLowerCase())).length / newC.length : 0, pct: true, hint: 'Registados no período que compraram' },
    ];
    this.trend = this.customerSeries(newC);
    this.rowsA = withShare(buyers.map((b) => ({ label: names.get(b.label) || b.label, value: b.value, count: b.count })).sort((a, b) => b.value - a.value));
    const everBought = new Set(allValid.map(emailOf));
    this.extraList = cs
      .filter((c) => !everBought.has(String(c.email).toLowerCase()) && !(c.ordersCount > 0))
      .map((c) => ({ id: c.id, name: [c.firstName, c.lastName].filter(Boolean).join(' ') || '—', email: c.email, phone: c.defaultPhone || '', registered: c.registered }))
      .sort((a, b) => +new Date(b.registered) - +new Date(a.registered));
    if (!this.data!.customersFull) this.notes.push('Esta API ainda não tem o resumo de clientes: os números de registos usam a lista básica.');
    this.notes.push('Os clientes são identificados pelo email da encomenda.');
  }

  private customerSeries(newC: any[]) {
    return series(newC.map((c) => ({ created: c.registered })), this.period, (os) => os.length);
  }

  /* ---------- Entregas ---------- */
  private buildDelivery(k: SalesKpis, kp: SalesKpis, d: (a: number, b: number) => number | null) {
    const valid = this.cur.filter(isValidOrder);
    const scheduled = valid.filter((o) => o.delivery?.scheduled_date || o.delivery?.delivery_option === 'scheduled');
    this.kpis = [
      { label: 'Entregas', value: valid.length, delta: d(k.valid, kp.valid), hint: 'Encomendas não canceladas' },
      { label: 'Receita de entregas', value: k.delivery, money: true, delta: d(k.delivery, kp.delivery) },
      { label: 'Taxa média', value: valid.length ? k.delivery / valid.length : 0, money: true },
      { label: 'Agendadas', value: valid.length ? scheduled.length / valid.length : 0, pct: true, hint: `${scheduled.length} com data marcada` },
    ];
    this.rowsA = groupBy(valid, city);
    this.rowsB = groupBy(valid, city, deliveryFee);
    this.rowsC = groupBy(valid, (o) => (o.delivery?.method?.name || 'Sem método'));
    const st = groupBy(valid, (o) => o.delivery?.deliveryStatus || 'sem estado');
    this.rowsD = st.map((r) => ({ ...r, label: ({ pending: 'Pendente', delivered: 'Entregue', shipped: 'A caminho', 'sem estado': 'Sem estado' } as any)[r.label] ?? r.label }));
    this.trend = series(valid, this.period, (os) => os.length);
    if (st.length <= 2 && st.every((r) => r.label === 'pending' || r.label === 'sem estado'))
      this.notes.push('O estado da entrega nunca é atualizado (fica sempre "Pendente" ou vazio). Enquanto isso não mudar, não dá para medir entregas concluídas nem atrasos.');
    if (this.rowsA.some((r) => /viana/i.test(r.label)) && this.rowsA.filter((r) => /viana/i.test(r.label)).length > 1)
      this.notes.push('A cidade é escrita à mão, por isso a mesma zona aparece com nomes diferentes (ex.: "Viana" e "Vila de Viana").');
  }

  hoursLabel(h: number) {
    if (h < 1) return `${Math.round(h * 60)} min`;
    if (h < 48) return `${Math.round(h)} h`;
    return `${Math.round(h / 24)} dias`;
  }

  subCount = (r: Row) => `${r.count} ${r.count === 1 ? 'encomenda' : 'encomendas'}`;
  subUnits = (r: Row) => `${r.count} ${r.count === 1 ? 'unidade' : 'unidades'}`;
  subRate = (r: Row) => `${r.extra} de ${r.count} canceladas`;
  subShop = (r: Row) => `${r.count} unid. · vendido por ${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(r.extra || 0)} Kz`;
  subFee = (r: Row) => `${r.count} entregas · média ${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(r.count ? r.value / r.count : 0)} Kz`;

  trackKpi = (_: number, k: Kpi) => k.label;

  get tabLabel() {
    return this.tabs.find((t) => t.key === this.tab)!.label;
  }

  /* ---------- Excel ---------- */
  async exportXlsx() {
    if (!this.data) return;
    this.exporting = true;
    const tabName = this.tabs.find((t) => t.key === this.tab)!.label;
    const kpiSheet = {
      name: 'Resumo',
      columns: [
        { header: 'Indicador', key: 'label', width: 30 },
        { header: 'Valor', key: 'value', width: 18 },
        { header: 'Variação vs período anterior', key: 'delta', width: 28, pct: true },
      ],
      rows: this.kpis.map((k) => ({ label: k.label, value: k.pct ? `${(k.value * 100).toFixed(1)}%` : Math.round(k.value * 100) / 100, delta: k.delta ?? '' })),
    };
    const rowsSheet = (name: string, rows: Row[], valueHeader: string, money = false, countHeader = 'Encomendas') => ({
      name,
      columns: [
        { header: 'Nome', key: 'label', width: 34 },
        { header: valueHeader, key: 'value', width: 18, money },
        { header: countHeader, key: 'count', width: 14 },
      ],
      rows,
    });
    const sheets: any[] = [kpiSheet];
    const ordersSheet = (name: string, os: any[]) => ({
      name,
      columns: [
        { header: 'Nº', key: 'number', width: 18 },
        { header: 'Data', key: 'date', width: 18 },
        { header: 'Estado', key: 'status', width: 12 },
        { header: 'Cliente', key: 'name', width: 26 },
        { header: 'Email', key: 'email', width: 28 },
        { header: 'Canal', key: 'channel', width: 16 },
        { header: 'Pagamento', key: 'payment', width: 20 },
        { header: 'Cidade', key: 'city', width: 18 },
        { header: 'Produtos', key: 'items', width: 14, money: true },
        { header: 'Entrega', key: 'delivery', width: 12, money: true },
        { header: 'Total', key: 'total', width: 14, money: true },
        { header: 'Comissão', key: 'commission', width: 14, money: true },
      ],
      rows: os.map((o) => ({
        number: o.order_number || '#' + o.id,
        date: new Date(o.created).toLocaleString('pt-PT'),
        status: o.status,
        name: o.fullName,
        email: o.contactEmail,
        channel: channel(o),
        payment: payment(o),
        city: city(o),
        items: itemsRevenue(o),
        delivery: deliveryFee(o),
        total: orderTotal(o),
        commission: isValidOrder(o) ? commission(o) : 0,
      })),
    });
    switch (this.tab) {
      case 'sales':
        sheets.push(rowsSheet('Por canal', this.rowsA, 'Receita', true), rowsSheet('Por pagamento', this.rowsB, 'Receita', true), ordersSheet('Encomendas', this.cur));
        break;
      case 'cancel':
        sheets.push(ordersSheet('Canceladas', this.cur.filter(isCancelled)));
        break;
      case 'products':
        sheets.push(
          rowsSheet('Mais vendidos', this.rowsA, 'Unidades', false, 'Linhas'),
          rowsSheet('Por receita', this.rowsB, 'Receita', true, 'Unidades'),
          rowsSheet('A pagar às lojas', this.rowsC, 'A pagar', true, 'Unidades'),
          {
            name: 'Nunca vendidos',
            columns: [
              { header: 'ID', key: 'id', width: 8 },
              { header: 'Produto', key: 'name', width: 40 },
              { header: 'Loja', key: 'shop', width: 24 },
              { header: 'Preço', key: 'price', width: 14, money: true },
              { header: 'Stock', key: 'stock', width: 10 },
            ],
            rows: this.extraList,
          },
        );
        break;
      case 'customers':
        sheets.push(rowsSheet('Melhores clientes', this.rowsA, 'Gasto', true), {
          name: 'Registados sem compras',
          columns: [
            { header: 'Nome', key: 'name', width: 28 },
            { header: 'Email', key: 'email', width: 32 },
            { header: 'Telefone', key: 'phone', width: 18 },
            { header: 'Registo', key: 'reg', width: 14 },
          ],
          rows: this.extraList.map((c) => ({ ...c, reg: new Date(c.registered).toLocaleDateString('pt-PT') })),
        });
        break;
      case 'delivery':
        sheets.push(rowsSheet('Por cidade', this.rowsA, 'Entregas'), rowsSheet('Receita por cidade', this.rowsB, 'Receita', true));
        break;
    }
    try {
      await downloadXlsx(`relatorio-${this.tab}-${this.iso(this.period.start)}_${this.iso(new Date(this.period.end.getTime() - 86400000))}`, `Relatório · ${tabName}`, this.periodLabel, sheets);
    } finally {
      this.exporting = false;
    }
  }
}
