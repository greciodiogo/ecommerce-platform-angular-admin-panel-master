/** Textos em português para o registo de operações. */
export const ACTION_LABELS: Record<string, { label: string; tone: string }> = {
  create: { label: 'Criou', tone: 'paid' },
  update: { label: 'Alterou', tone: 'shipping' },
  delete: { label: 'Apagou', tone: 'cancelled' },
  'log in': { label: 'Entrou', tone: 'done' },
  'logged in': { label: 'Entrou', tone: 'done' },
  'log out': { label: 'Saiu', tone: 'neutral' },
  'logged out': { label: 'Saiu', tone: 'neutral' },
  'login failed': { label: 'Login falhado', tone: 'pending' },
  'login locked': { label: 'Login bloqueado', tone: 'cancelled' },
  'login blocked': { label: 'Login bloqueado', tone: 'cancelled' },
  'login unlocked': { label: 'Desbloqueou', tone: 'done' },
  'session expired': { label: 'Sessão expirada', tone: 'neutral' },
};

export const ENTITY_LABELS: Record<string, string> = {
  products: 'Produtos',
  orders: 'Encomendas',
  categories: 'Categorias',
  notifications: 'Notificações',
  promotions: 'Promoções',
  address: 'Moradas',
  settings: 'Definições',
  shops: 'Lojas',
  users: 'Utilizadores',
  auth: 'Sessão',
  banners: 'Banners',
  faqs: 'FAQs',
  returns: 'Devoluções',
  payments: 'Pagamentos',
  'delivery-settings': 'Entregas',
  'search-tags': 'Tags de pesquisa',
  'splash-screens': 'Splash screens',
  attributes: 'Atributos',
  'attribute-types': 'Tipos de atributo',
  'payment-methods': 'Métodos de pagamento',
  'delivery-methods': 'Métodos de entrega',
  'app-stores': 'Lojas de apps',
  'products-approval': 'Aprovação de produtos',
  categorization: 'Categorização',
  'my-shop': 'Portal do lojista',
  shopkeepersales: 'Vendas de lojista',
  pages: 'Páginas',
  codes: 'Códigos',
  import: 'Importação',
  export: 'Exportação',
  carts: 'Carrinho',
  wishlists: 'Favoritos',
  feedback: 'Opiniões',
  chat: 'Chat',
};

export function actionInfo(a: string) {
  return ACTION_LABELS[(a || '').toLowerCase()] ?? { label: a || '—', tone: 'neutral' };
}

export function entityLabel(e: string) {
  return ENTITY_LABELS[(e || '').toLowerCase()] ?? e ?? '—';
}
