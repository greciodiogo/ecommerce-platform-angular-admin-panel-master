/** Textos e variantes visuais partilhados (estados de encomenda, pagamento, entrega e origem). */

export type StatusTone = 'pending' | 'paid' | 'shipping' | 'done' | 'cancelled' | 'refunded' | 'neutral';

const ORDER_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  pending: { label: 'Pendente', tone: 'pending' },
  open: { label: 'Em aberto', tone: 'shipping' },
  delivered: { label: 'Entregue', tone: 'paid' },
  confirmed: { label: 'Confirmada', tone: 'done' },
  cancelled: { label: 'Cancelada', tone: 'cancelled' },
  failed: { label: 'Falhou', tone: 'cancelled' },
  refunded: { label: 'Reembolsada', tone: 'refunded' },
};

const GENERIC_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  pending: { label: 'Pendente', tone: 'pending' },
  paid: { label: 'Pago', tone: 'paid' },
  completed: { label: 'Concluído', tone: 'paid' },
  confirmed: { label: 'Confirmado', tone: 'paid' },
  delivered: { label: 'Entregue', tone: 'paid' },
  shipped: { label: 'Enviado', tone: 'shipping' },
  in_progress: { label: 'Em curso', tone: 'shipping' },
  failed: { label: 'Falhou', tone: 'cancelled' },
  cancelled: { label: 'Cancelado', tone: 'cancelled' },
  refunded: { label: 'Reembolsado', tone: 'refunded' },
  visible: { label: 'Visível', tone: 'paid' },
  hidden: { label: 'Oculto', tone: 'neutral' },
  active: { label: 'Ativo', tone: 'paid' },
  inactive: { label: 'Inativo', tone: 'neutral' },
  awaiting_approval: { label: 'Por aprovar', tone: 'pending' },
  awaiting_payment: { label: 'Aguarda pagamento', tone: 'neutral' },
  expired: { label: 'Expirado', tone: 'neutral' },
  rejected: { label: 'Rejeitado', tone: 'cancelled' },
};

export function orderStatus(status: string | null | undefined, paymentStatus?: string | null) {
  const s = (status || '').toLowerCase();
  const p = (paymentStatus || '').toLowerCase();
  // Pagamento online: a encomenda só conta como venda quando a WiPay confirma
  if (s === 'pending' && p === 'awaiting_payment') return { label: 'Aguarda pagamento', tone: 'neutral' as StatusTone };
  if (s === 'cancelled' && (p === 'expired' || p === 'failed')) return { label: 'Cancelada (não paga)', tone: 'cancelled' as StatusTone };
  return ORDER_STATUS[s] ?? { label: status || '—', tone: 'neutral' as StatusTone };
}

/** Encomenda online à espera de pagamento (ainda não é venda) */
export const isAwaitingPayment = (o: any) =>
  o?.status === 'pending' && o?.payment?.paymentStatus === 'awaiting_payment';

/** Checkout online que nunca foi pago: à espera ou cancelado por expirar/falhar. Fora de KPIs e relatórios. */
export const isUnpaidOnlineCheckout = (o: any) =>
  isAwaitingPayment(o) || (o?.status === 'cancelled' && ['expired', 'failed'].includes(o?.payment?.paymentStatus));

export function genericStatus(status: string | null | undefined) {
  return GENERIC_STATUS[(status || '').toLowerCase()] ?? { label: status || '—', tone: 'neutral' as StatusTone };
}

export interface SourceInfo {
  /** Texto completo (detalhe da encomenda), ex.: "Website (Safari)". */
  label: string;
  /** Texto curto para tabelas, ex.: "Website". */
  short: string;
  icon: string;
  /** Cor do ícone (contraste >= 3:1 sobre branco). */
  color: string;
}

export function orderSource(source: string | null | undefined): SourceInfo {
  const s = (source || '').toLowerCase();
  if (s === 'android') return { label: 'App Android', short: 'Android', icon: 'android', color: '#18864a' };
  if (s === 'ios') return { label: 'App iOS', short: 'iOS', icon: 'phone_iphone', color: '#344054' };
  if (s.startsWith('web')) {
    const browser = s.split('-')[1];
    return {
      label: browser ? `Website (${browser[0].toUpperCase()}${browser.slice(1)})` : 'Website',
      short: 'Website',
      icon: 'language',
      color: '#206bc4',
    };
  }
  if (s === 'admin') return { label: 'Admin', short: 'Admin', icon: 'admin_panel_settings', color: '#b7791f' };
  if (s === 'marketplace' || s === 'import') return { label: 'Importada', short: 'Importada', icon: 'upload_file', color: '#7048e8' };
  if (s === 'postman' || s === 'insomnia') return { label: 'API', short: 'API', icon: 'api', color: '#667085' };
  const unknown = source && source !== 'unknown' ? source : 'Desconhecida';
  return { label: unknown, short: unknown, icon: 'help_outline', color: '#98a2b3' };
}

/** Motivos de cancelamento (iguais ao Nest); system = só o sistema usa */
export const CANCELLATION_REASONS: { value: string; label: string; system?: boolean }[] = [
  { value: 'no_stock', label: 'Sem stock na loja' },
  { value: 'customer_unreachable', label: 'Cliente não atende' },
  { value: 'customer_request', label: 'Cliente desistiu' },
  { value: 'fake_order', label: 'Pedido falso ou teste' },
  { value: 'price_error', label: 'Erro de preço ou produto' },
  { value: 'delivery_area', label: 'Fora da zona de entrega' },
  { value: 'duplicate', label: 'Encomenda duplicada' },
  { value: 'other', label: 'Outro motivo' },
  { value: 'online_not_paid', label: 'Pagamento online não concluído', system: true },
];

export function cancellationReasonLabel(value?: string | null) {
  return CANCELLATION_REASONS.find((r) => r.value === value)?.label ?? (value || '');
}

/** Idade de uma encomenda pendente (desde a última mudança de estado) e o tom da fila */
export function pendingAge(o: any, now = Date.now()): { text: string; tone: 'ok' | 'warn' | 'late' } {
  const since = new Date(o?.statusChangedAt || o?.created).getTime();
  const min = Math.max(0, Math.floor((now - since) / 60000));
  const text = min < 60 ? `${min} min` : min < 48 * 60 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} dias`;
  return { text, tone: min < 30 ? 'ok' : min < 120 ? 'warn' : 'late' };
}

/** Encomenda à espera da equipa (pendente e sem pagamento online por fazer) */
export const needsAction = (o: any) => o?.status === 'pending' && o?.payment?.paymentStatus !== 'awaiting_payment';

/** Assumida por alguém da equipa (em validação com cliente e loja) */
export const isClaimed = (o: any) => o?.status === 'pending' && !!o?.claimedAt;

/** "há 5 min" desde que foi assumida */
export function claimedAge(o: any, now = Date.now()): string {
  if (!o?.claimedAt) return '';
  const min = Math.max(0, Math.floor((now - new Date(o.claimedAt).getTime()) / 60000));
  return min < 60 ? `${min} min` : min < 48 * 60 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} dias`;
}
