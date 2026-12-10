/** Rótulo, ícone e cor por tipo de notificação (tipos reais na BD: order, new_order, general, system). */
export const NOTIF_TYPES: Record<string, { label: string; icon: string; tone: string }> = {
  order: { label: 'Encomenda', icon: 'shopping_bag', tone: 'is-info' },
  new_order: { label: 'Nova encomenda', icon: 'add_shopping_cart', tone: 'is-success' },
  product: { label: 'Produto', icon: 'inventory_2', tone: 'is-neutral' },
  promotion: { label: 'Promoção', icon: 'local_offer', tone: 'is-warning' },
  system: { label: 'Sistema', icon: 'settings', tone: 'is-neutral' },
  general: { label: 'Geral', icon: 'campaign', tone: 'is-neutral' },
};

export function notifType(type: string) {
  return NOTIF_TYPES[type] ?? { label: type || 'Outra', icon: 'notifications', tone: 'is-neutral' };
}

/**
 * Para onde a notificação leva.
 * 537 notificações antigas guardam "/orders/123", que no admin não existe (a rota é /sales/orders/123).
 */
export function notificationLink(n: any): string | null {
  const url: string | undefined = n?.actionUrl;
  if (url) return url.startsWith('/orders/') ? '/sales' + url : url;
  if ((n?.type === 'order' || n?.type === 'new_order') && n?.relatedEntityId) return `/sales/orders/${n.relatedEntityId}`;
  return null;
}
