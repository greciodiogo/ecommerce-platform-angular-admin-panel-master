export type AppEnv = 'local' | 'staging' | 'production';

/**
 * Ambiente em que o admin está a correr, deduzido do hostname.
 * Produção: domínios encontrarshopping.com sem "staging".
 * Local: localhost / 127.0.0.1. Tudo o resto (staging, previews da Vercel) é teste.
 */
export function detectAppEnv(hostname: string = window.location.hostname): AppEnv {
  const host = (hostname || '').toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local')) {
    return 'local';
  }
  if (host.endsWith('encontrarshopping.com') && !host.includes('staging')) {
    return 'production';
  }
  return 'staging';
}

export const APP_ENV: AppEnv = detectAppEnv();
export const IS_PRODUCTION_ENV = APP_ENV === 'production';
