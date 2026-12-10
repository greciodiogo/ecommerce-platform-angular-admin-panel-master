/**
 * Contrato com o Nest (GET /app-stores/overview). Os dados vêm da Play Console e do App Store Connect,
 * sincronizados uma vez por dia no servidor (as chaves nunca chegam ao admin).
 */
export type Platform = 'android' | 'ios';

export interface StoreStatus {
  platform: Platform;
  connected: boolean;
  /** O que falta configurar, quando não está ligado (ex.: "service account", "bucket de relatórios"). */
  missing?: string[];
  lastSyncAt?: string | null;
  lastError?: string | null;
  liveVersion?: string | null;
  /** Ex.: "Em produção", "Em revisão", "Rollout 20%". */
  releaseState?: string | null;
}

export interface StoreTotals {
  installs?: number;
  uninstalls?: number;
  updates?: number;
  activeDevices?: number;
  sessions?: number;
  avgRating?: number;
  ratingsCount?: number;
  /** Frações (0.012 = 1,2%). */
  crashRate?: number;
  anrRate?: number;
}

export interface DailyPoint {
  date: string;
  installs?: number;
  uninstalls?: number;
  updates?: number;
  activeDevices?: number;
  crashRate?: number;
  anrRate?: number;
}

export interface Slice {
  label: string;
  value: number;
}

export interface PlatformMetrics {
  status: StoreStatus;
  totals: StoreTotals;
  previous?: StoreTotals;
  daily: DailyPoint[];
  countries: Slice[];
  versions: Slice[];
  ratings?: { 1: number; 2: number; 3: number; 4: number; 5: number };
}

export interface StoreReview {
  id: string;
  platform: Platform;
  author: string;
  rating: number;
  title?: string;
  text: string;
  date: string;
  appVersion?: string;
  country?: string;
  device?: string;
  reply?: { text: string; date: string } | null;
}

export interface AppStoresOverview {
  from: string;
  to: string;
  android: PlatformMetrics;
  ios: PlatformMetrics;
}
