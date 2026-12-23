import { UserPermissions, UserPermissionsService } from './user-permissions.service';

/**
 * Áreas de permissões (prefixos do catálogo da API) por página. Com as permissões ligadas (modo enforce),
 * a página aparece (menu) e abre (rota) a quem tiver pelo menos uma permissão dessas áreas;
 * em modo sombra continua a valer o perfil, mas uma área sem nenhuma permissão também fica escondida.
 */
export const AREAS: Record<string, string[]> = {
  '/': ['Dashboard', 'ShopPortal'],
  '/analytics': ['Analytics', 'AppStores'],
  '/analytics/audiencia': ['Audience'],
  '/loja/encomendas': ['ShopPortal'],
  '/sales/sales-report': ['ShopkeeperSales', 'ShopPortal'],
  '/loja/dados': ['ShopPortal'],
  '/sales/sales': ['ShopkeeperSales'],
  '/sales/orders': ['Orders'],
  '/sales/order-import': ['OrderImport'],
  '/sales/online-payments': ['PaymentsAdmin'],
  '/sales/cashouts': ['CashoutsAdmin'],
  '/sales/returns': ['Returns'],
  '/catalog/products': ['Products', 'ProductApproval', 'ProductPhotos'],
  '/catalog/categories': ['Categories', 'CategoryPhotos', 'Categorization'],
  '/catalog/categories/2/trending': ['Categories'],
  '/catalog/promotions': ['Promotions'],
  '/catalog/shops': ['Shops'],
  '/settings/search-tags': ['SearchTags'],
  '/reports': ['Dashboard', 'Export', 'OperationLogsReport'],
  '/catalog/reports': ['Export'],
  '/customers': ['Users'],
  '/users': ['Users'],
  '/users/perfis': ['Permissions'],
  '/operations': ['OperationLog'],
  '/communications/campaigns': ['Campaigns'],
  '/communications/email': ['Communications'],
  '/communications/contacts': ['Communications'],
  '/communications/senders': ['Communications'],
  '/sales/payment-methods': ['PaymentMethods'],
  '/catalog/addresses': ['Address'],
  '/settings/delivery-settings': ['DeliverySettings', 'DeliveryMethods'],
  '/settings/delivery-zones': ['Address'],
  '/catalog/faqs': ['Faqs'],
  '/settings/platform-status': ['PlatformStatus'],
  '/settings/release-notes': ['ReleaseNotes'],
  '/settings': ['Settings'],
  '/splash-screens': ['SplashScreens'],
  '/banners': ['Banners'],
};

/** Ecrãs geridos só por permissões (ignoram o perfil fixo, em qualquer modo). */
export const PERM_ONLY = new Set<string>(['/users/perfis']);

/** Ecrãs do lojista ("A minha loja"): para o perfil sales dependem só do perfil. */
const SHOP_LINKS = new Set<string>(['/', '/loja/encomendas', '/catalog/products', '/sales/sales-report', '/loja/dados']);

/** Funcionalidades ainda não ativas: não aparecem no menu nem abrem pelo URL. */
export const DISABLED_LINKS = new Set<string>(['/sales/returns', '/sales/complaints', '/banners']);

/** Página do mapa AREAS a que o URL pertence (prefixo mais comprido; '/' só conta se for exato). */
export function areaLink(url: string): string | null {
  const path = '/' + url.split(/[?#;]/)[0].split('/').filter(Boolean).join('/');
  if (path === '/') return '/';
  let best: string | null = null;
  for (const link of Object.keys(AREAS)) {
    if (link === '/') continue;
    if ((path === link || path.startsWith(link + '/')) && (!best || link.length > best.length)) best = link;
  }
  return best;
}

/** true se o URL é (ou está dentro de) uma funcionalidade desativada. */
export function isDisabledUrl(url: string): boolean {
  const path = url.split(/[?#;]/)[0];
  for (const link of DISABLED_LINKS) if (path === link || path.startsWith(link + '/')) return true;
  return false;
}

/**
 * Pode ver/abrir a página? Mesma regra para o menu e para as rotas.
 * @param link página do mapa AREAS (ou null se não estiver no mapa)
 * @param roles perfis que a página aceita
 */
export function canAccess(
  link: string | null,
  roles: string[],
  role: string | undefined,
  superAdmin: boolean,
  perms: UserPermissions | null,
): boolean {
  const byRole = !!role && roles.includes(role);
  if (superAdmin) return byRole;
  const areas = link ? AREAS[link] : undefined;
  if (link && PERM_ONLY.has(link)) return !!perms && !!areas && UserPermissionsService.hasArea(perms, areas);
  // páginas só do lojista e "A minha loja" do lojista: continuam a depender do perfil
  // (os outros perfis também têm permissões de Produtos, ShopPortal…)
  if (roles.length === 1 && roles[0] === 'sales') return role === 'sales';
  if (role === 'sales' && link && SHOP_LINKS.has(link)) return byRole;
  if (!areas) return byRole;
  if (perms?.mode === 'enforce') return UserPermissionsService.hasArea(perms, areas);
  // modo sombra: vale o perfil, mas uma área sem nenhuma permissão (ex.: funcionalidade ainda
  // não libertada pelo super admin) também fica fechada
  return byRole && (!perms || UserPermissionsService.hasArea(perms, areas));
}

/** Área de uma funcionalidade só do super admin: os outros só entram se a tiverem nas permissões
 *  (o que só acontece depois de o super admin tirar o cadeado e a dar ao perfil ou ao utilizador). */
export function lockedAreaGranted(link: string | null, perms: UserPermissions | null): boolean {
  const areas = link ? AREAS[link] : undefined;
  return !!perms && !!areas && UserPermissionsService.hasArea(perms, areas);
}
