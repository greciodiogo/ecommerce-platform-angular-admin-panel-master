/** Cálculos dos relatórios (puros, sem Angular). Valores em Kz. */

export type PresetKey = '7d' | '30d' | 'month' | 'prevMonth' | 'year' | 'all' | 'custom';
export interface Period {
  start: Date;
  end: Date; // exclusivo
}

export const PRESETS: { key: PresetKey; label: string }[] = [
  { key: '7d', label: '7 dias' },
  { key: '30d', label: '30 dias' },
  { key: 'month', label: 'Este mês' },
  { key: 'prevMonth', label: 'Mês passado' },
  { key: 'year', label: 'Este ano' },
  { key: 'all', label: 'Tudo' },
];

const day0 = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export function presetPeriod(key: PresetKey, firstDate?: Date): Period {
  const today = day0(new Date());
  const tomorrow = addDays(today, 1);
  switch (key) {
    case '7d':
      return { start: addDays(today, -6), end: tomorrow };
    case '30d':
      return { start: addDays(today, -29), end: tomorrow };
    case 'month':
      return { start: new Date(today.getFullYear(), today.getMonth(), 1), end: tomorrow };
    case 'prevMonth':
      return { start: new Date(today.getFullYear(), today.getMonth() - 1, 1), end: new Date(today.getFullYear(), today.getMonth(), 1) };
    case 'year':
      return { start: new Date(today.getFullYear(), 0, 1), end: tomorrow };
    default:
      return { start: day0(firstDate ?? new Date(today.getFullYear(), 0, 1)), end: tomorrow };
  }
}

/** Período anterior com a mesma duração (para comparar). */
export function previousPeriod(p: Period): Period {
  const ms = p.end.getTime() - p.start.getTime();
  return { start: new Date(p.start.getTime() - ms), end: new Date(p.start) };
}

export const inPeriod = (iso: string | Date | null | undefined, p: Period) => {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return t >= p.start.getTime() && t < p.end.getTime();
};

/* ---------- Encomendas ---------- */

export const INVALID_STATUS = new Set(['cancelled', 'failed', 'refunded']);
export const isValidOrder = (o: any) => !INVALID_STATUS.has(o.status);
export const isCancelled = (o: any) => o.status === 'cancelled';

export function channel(o: any): string {
  const s = String(o.source || '').toLowerCase();
  if (s === 'android') return 'App Android';
  if (s === 'ios') return 'App iOS';
  if (s.startsWith('web')) return 'Website';
  if (s === 'mobile-app') return 'App (sem sistema)';
  if (s === 'admin' || s === 'backoffice') return 'Admin';
  return s ? s : 'Desconhecido';
}

const PAY: Record<string, string> = { cash: 'Dinheiro na entrega', tpa: 'TPA na entrega', multicaixa: 'Multicaixa Express' };
export function payment(o: any): string {
  const n = String(o.payment?.method?.name || '').trim();
  return PAY[n.toLowerCase()] ?? (n || 'Sem método');
}

/** Normaliza a cidade só no aspeto (maiúsculas/espaços). As variantes ("Viana" / "Vila de Viana") ficam visíveis. */
export function city(o: any): string {
  const c = String(o.delivery?.city || '').trim().replace(/\s+/g, ' ');
  if (!c) return 'Sem cidade';
  return c.replace(/\b\w/g, (m) => m.toUpperCase());
}

export const itemsRevenue = (o: any) => (o.items || []).reduce((a: number, i: any) => a + Number(i.price || 0) * Number(i.quantity || 0), 0);
export const deliveryFee = (o: any) => Number(o.delivery?.price || 0);
export const orderTotal = (o: any) => itemsRevenue(o) + deliveryFee(o);

/** Preço de compra (o que vai para a loja). Se o produto já não tiver preço de compra, usa a regra de +10%. */
export function itemCost(i: any): number {
  const pp = Number(i.product?.purchasePrice);
  const unit = pp > 0 ? pp : Number(i.price || 0) / 1.1;
  return unit * Number(i.quantity || 0);
}
export const commission = (o: any) => (o.items || []).reduce((a: number, i: any) => a + Number(i.price || 0) * Number(i.quantity || 0) - itemCost(i), 0);

export interface SalesKpis {
  orders: number;
  valid: number;
  cancelled: number;
  revenue: number;
  items: number;
  delivery: number;
  commission: number;
  avg: number;
  cancelRate: number;
  units: number;
}

export function salesKpis(orders: any[]): SalesKpis {
  const valid = orders.filter(isValidOrder);
  const items = valid.reduce((a, o) => a + itemsRevenue(o), 0);
  const delivery = valid.reduce((a, o) => a + deliveryFee(o), 0);
  const cancelled = orders.filter(isCancelled).length;
  return {
    orders: orders.length,
    valid: valid.length,
    cancelled,
    items,
    delivery,
    revenue: items + delivery,
    commission: valid.reduce((a, o) => a + commission(o), 0),
    avg: valid.length ? (items + delivery) / valid.length : 0,
    cancelRate: orders.length ? cancelled / orders.length : 0,
    units: valid.reduce((a, o) => a + (o.items || []).reduce((b: number, i: any) => b + Number(i.quantity || 0), 0), 0),
  };
}

/** Variação percentual (null quando não há base de comparação). */
export function delta(cur: number, prev: number): number | null {
  if (!prev) return null;
  return (cur - prev) / prev;
}

/* ---------- Séries temporais ---------- */

export type Bucket = 'day' | 'week' | 'month';
export function bucketFor(p: Period): Bucket {
  const days = (p.end.getTime() - p.start.getTime()) / 86400000;
  return days <= 31 ? 'day' : days <= 190 ? 'week' : 'month';
}

function bucketStart(d: Date, b: Bucket): Date {
  const x = day0(d);
  if (b === 'day') return x;
  if (b === 'month') return new Date(x.getFullYear(), x.getMonth(), 1);
  const dow = (x.getDay() + 6) % 7; // segunda = 0
  return addDays(x, -dow);
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
function bucketLabel(d: Date, b: Bucket): string {
  if (b === 'month') return `${MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** Agrupa por dia/semana/mês, incluindo os intervalos vazios (o zero também é informação). */
export function series(orders: any[], p: Period, value: (os: any[]) => number): { labels: string[]; values: number[]; bucket: Bucket } {
  const b = bucketFor(p);
  const keys: Date[] = [];
  for (let d = bucketStart(p.start, b); d < p.end; ) {
    keys.push(d);
    d = b === 'day' ? addDays(d, 1) : b === 'week' ? addDays(d, 7) : new Date(d.getFullYear(), d.getMonth() + 1, 1);
  }
  const groups = new Map<number, any[]>(keys.map((k) => [k.getTime(), []]));
  orders.forEach((o) => {
    const k = bucketStart(new Date(o.created), b).getTime();
    groups.get(k)?.push(o);
  });
  return { labels: keys.map((k) => bucketLabel(k, b)), values: keys.map((k) => value(groups.get(k.getTime()) || [])), bucket: b };
}

/* ---------- Agrupamentos ---------- */

export interface Row {
  label: string;
  value: number;
  count: number;
  extra?: number;
  share?: number;
}

export function groupBy(orders: any[], key: (o: any) => string, value: (o: any) => number = () => 1, extra?: (o: any) => number): Row[] {
  const m = new Map<string, Row>();
  orders.forEach((o) => {
    const k = key(o);
    const r = m.get(k) ?? { label: k, value: 0, count: 0, extra: 0 };
    r.value += value(o);
    r.count += 1;
    if (extra) r.extra = (r.extra || 0) + extra(o);
    m.set(k, r);
  });
  const rows = [...m.values()].sort((a, b) => b.value - a.value || b.count - a.count);
  const max = Math.max(1, ...rows.map((r) => r.value));
  rows.forEach((r) => (r.share = r.value / max));
  return rows;
}

export const withShare = (rows: Row[]) => {
  const max = Math.max(1, ...rows.map((r) => r.value));
  rows.forEach((r) => (r.share = r.value / max));
  return rows;
};

export const emailOf = (o: any) => String(o.contactEmail || o.user?.email || '').trim().toLowerCase();
