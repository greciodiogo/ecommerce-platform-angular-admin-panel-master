/** Categorias de FAQ usadas pelo Core e pelas apps (os valores são fixos). */
export const FAQ_CATEGORIES: { value: string; label: string; icon: string }[] = [
  { value: 'general', label: 'Geral', icon: 'help_outline' },
  { value: 'account', label: 'Conta', icon: 'person' },
  { value: 'orders', label: 'Encomendas', icon: 'receipt_long' },
  { value: 'payment', label: 'Pagamento', icon: 'payments' },
  { value: 'delivery', label: 'Entrega', icon: 'local_shipping' },
];

export function faqCategory(v?: string) {
  const key = v === 'payments' ? 'payment' : v;
  return FAQ_CATEGORIES.find((c) => c.value === key) ?? { value: v || 'general', label: v || 'Geral', icon: 'help_outline' };
}
