import { DeliveryZone } from '../models/delivery-zone.model';

/** Configuração usada no cálculo (chaves de delivery_settings). */
export interface FeeConfig {
  defaultFee: number;
  extraKmFee: number;
  defaultRadius: number;
}

export interface FeeResult {
  fee: number;
  method: 'zone_match' | 'distance_based' | 'default';
  zone?: DeliveryZone;
  distanceKm?: number;
  extraKm?: number;
  extraFee?: number;
}

/** Distância em km entre dois pontos (Haversine, igual ao encontrarCore). */
export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Mesma regra do encontrarCore (DeliveryFeeCalculatorService.calculateFeeByCoordinates):
 * 1) zona dentro do raio → preço da zona mais próxima;
 * 2) fora de todas → zona mais próxima + km extra × taxa por km;
 * 3) sem zonas → taxa padrão.
 */
export function calculateFee(lat: number, lng: number, zones: DeliveryZone[], cfg: FeeConfig): FeeResult {
  const withGeo = zones.filter((z) => z.is_zone && z.latitude != null && z.longitude != null);
  if (!withGeo.length) return { fee: cfg.defaultFee, method: 'default' };
  const scored = withGeo.map((z) => ({ z, d: distanceKm(lat, lng, Number(z.latitude), Number(z.longitude)) }));
  const inRange = scored.filter((s) => s.d <= (Number(s.z.radius_km) || cfg.defaultRadius));
  if (inRange.length) {
    const best = inRange.reduce((p, c) => (c.d < p.d ? c : p));
    return { fee: Math.round(Number(best.z.price)), method: 'zone_match', zone: best.z, distanceKm: best.d };
  }
  const best = scored.reduce((p, c) => (c.d < p.d ? c : p));
  const radius = Number(best.z.radius_km) || cfg.defaultRadius;
  const extraKm = Math.max(0, best.d - radius);
  const extraFee = extraKm * cfg.extraKmFee;
  return { fee: Math.round(Number(best.z.price) + extraFee), method: 'distance_based', zone: best.z, distanceKm: best.d, extraKm, extraFee };
}

export interface ZoneIssue {
  level: 'error' | 'warn';
  text: string;
}

/** Verificações dos dados das zonas que afetam o preço cobrado. */
export function checkZones(zones: DeliveryZone[]): ZoneIssue[] {
  const issues: ZoneIssue[] = [];
  const geo = zones.filter((z) => z.is_zone);
  geo.filter((z) => Number(z.price) < 100).forEach((z) => issues.push({ level: 'error', text: `«${z.name}» tem preço de entrega ${z.price} Kz (parece um erro).` }));
  geo.filter((z) => z.latitude == null || z.longitude == null).forEach((z) => issues.push({ level: 'error', text: `«${z.name}» é zona mas não tem coordenadas GPS: nunca é usada no cálculo.` }));
  const byPoint = new Map<string, DeliveryZone[]>();
  geo.forEach((z) => {
    if (z.latitude == null) return;
    const k = `${Number(z.latitude).toFixed(5)},${Number(z.longitude).toFixed(5)}`;
    byPoint.set(k, [...(byPoint.get(k) || []), z]);
  });
  byPoint.forEach((list) => {
    const prices = new Set(list.map((z) => Number(z.price)));
    if (list.length > 1 && prices.size > 1) {
      issues.push({
        level: 'warn',
        text: `Mesmo ponto GPS com preços diferentes: ${list.map((z) => `«${z.name}» ${Number(z.price)} Kz`).join(', ')}. O cliente nesse ponto paga o de qualquer uma (a primeira encontrada).`,
      });
    }
  });
  return issues;
}
