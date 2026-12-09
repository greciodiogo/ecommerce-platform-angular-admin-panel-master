import { Promotion } from 'src/app/core/api';

export type PromoState = 'active' | 'scheduled' | 'expired' | 'inactive';

/** Estado da promoção para a equipa (inativa ganha sempre, depois as datas). */
export function promoState(p: Pick<Promotion, 'isActive' | 'startDate' | 'endDate'>): PromoState {
  if (!p.isActive) return 'inactive';
  const now = Date.now();
  if (now < new Date(p.startDate).getTime()) return 'scheduled';
  if (now > new Date(p.endDate).getTime()) return 'expired';
  return 'active';
}

export const PROMO_STATE: Record<PromoState, { label: string; tone: string }> = {
  active: { label: 'Ativa', tone: 'paid' },
  scheduled: { label: 'Agendada', tone: 'shipping' },
  expired: { label: 'Expirada', tone: 'done' },
  inactive: { label: 'Inativa', tone: 'neutral' },
};

/** Percentagem do período já decorrida (0–100). */
export function promoProgress(p: Pick<Promotion, 'startDate' | 'endDate'>): number {
  const s = new Date(p.startDate).getTime();
  const e = new Date(p.endDate).getTime();
  if (!(e > s)) return 0;
  return Math.max(0, Math.min(100, ((Date.now() - s) / (e - s)) * 100));
}

/** Dias até ao fim (negativo se já acabou). */
export function promoDaysLeft(p: Pick<Promotion, 'endDate'>): number {
  return Math.ceil((new Date(p.endDate).getTime() - Date.now()) / 86400000);
}
