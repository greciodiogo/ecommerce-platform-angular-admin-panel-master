import { Component, Input, ViewChild } from '@angular/core';
import { Observable } from 'rxjs';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { map } from 'rxjs/operators';
import { MatSidenav } from '@angular/material/sidenav';
import { Store } from '@ngrx/store';
import { selectUser, selectUserRole } from '../../core/auth/store';

type Role = 'admin' | 'manager' | 'sales';

interface NavItem {
  label: string;
  icon: string;
  link: string;
  roles: Role[];
  exact?: boolean;
  /** Visível mas sem acesso (funcionalidade ainda não ativa). */
  disabled?: boolean;
}

interface NavSection {
  label: string;
  items: NavItem[];
}

const ALL: Role[] = ['admin', 'manager', 'sales'];
const AM: Role[] = ['admin', 'manager'];
const A: Role[] = ['admin'];

/** Menu do admin. A visibilidade por perfil é a mesma que tinha o menu antigo. */
const MENU: NavSection[] = [
  {
    label: 'Visão geral',
    items: [
      { label: 'Dashboard', icon: 'space_dashboard', link: '/', roles: ALL, exact: true },
      { label: 'App Analytics', icon: 'insights', link: '/analytics', roles: AM },
    ],
  },
  {
    label: 'Vendas',
    items: [
      { label: 'Vendas', icon: 'sell', link: '/sales/sales', roles: AM },
      { label: 'Encomendas', icon: 'receipt_long', link: '/sales/orders', roles: AM },
      { label: 'Importar encomendas', icon: 'upload_file', link: '/sales/order-import', roles: AM },
      { label: 'Pagamentos online', icon: 'payments', link: '/sales/online-payments', roles: AM },
      { label: 'Levantamentos WiPay', icon: 'account_balance', link: '/sales/cashouts', roles: AM },
      { label: 'Métodos de pagamento', icon: 'credit_card', link: '/sales/payment-methods', roles: AM },
      { label: 'Devoluções', icon: 'assignment_return', link: '/sales/returns', roles: AM, disabled: true },
      { label: 'Reclamações', icon: 'report_problem', link: '/sales/complaints', roles: AM, disabled: true },
    ],
  },
  {
    label: 'Catálogo',
    items: [
      { label: 'Produtos', icon: 'inventory_2', link: '/catalog/products', roles: ALL },
      { label: 'Categorias', icon: 'category', link: '/catalog/categories', roles: AM, exact: true },
      { label: 'Tendências', icon: 'trending_up', link: '/catalog/categories/2/trending', roles: AM },
      { label: 'Promoções', icon: 'local_offer', link: '/catalog/promotions', roles: AM },
      { label: 'Lojas', icon: 'storefront', link: '/catalog/shops', roles: A },
      { label: 'Tags de pesquisa', icon: 'label', link: '/settings/search-tags', roles: AM },
    ],
  },
  {
    label: 'Relatórios',
    items: [
      { label: 'Relatórios', icon: 'insights', link: '/reports', roles: AM },
      { label: 'Exportar catálogo', icon: 'description', link: '/catalog/reports', roles: A },
      { label: 'Relatório de vendas', icon: 'assessment', link: '/sales/sales-report', roles: ['sales'] },
    ],
  },
  {
    label: 'Clientes e equipa',
    items: [
      { label: 'Clientes', icon: 'person', link: '/customers', roles: AM },
      { label: 'Utilizadores', icon: 'group', link: '/users', roles: A },
      { label: 'Registo de operações', icon: 'history', link: '/operations', roles: A },
    ],
  },
  {
    label: 'Configuração',
    items: [
      { label: 'Moradas', icon: 'location_on', link: '/catalog/addresses', roles: AM },
      { label: 'Entregas', icon: 'local_shipping', link: '/settings/delivery-settings', roles: AM },
      { label: 'Zonas de entrega', icon: 'map', link: '/settings/delivery-zones', roles: AM },
      { label: 'FAQs', icon: 'help_outline', link: '/catalog/faqs', roles: AM },
      { label: 'Definições', icon: 'settings', link: '/settings', roles: A, exact: true },
      { label: 'Splash screens', icon: 'smartphone', link: '/splash-screens', roles: A },
      { label: 'Banners', icon: 'view_carousel', link: '/banners', roles: A, disabled: true },
    ],
  },
];

@Component({
  selector: 'app-sidenav',
  templateUrl: './sidenav.component.html',
  styleUrls: ['./sidenav.component.scss'],
})
export class SidenavComponent {
  /** Altura da faixa de ambiente, para o menu móvel não ficar por baixo dela. */
  @Input() topGap = 0;

  @ViewChild(MatSidenav) sidenav!: MatSidenav;

  matchesMedium: Observable<boolean>;
  user$ = this.store.select(selectUser);
  role$ = this.store.select(selectUserRole);
  sections$: Observable<NavSection[]> = this.role$.pipe(
    map((role) =>
      MENU.map((s) => ({ ...s, items: s.items.filter((i) => !!role && i.roles.includes(role as Role)) })).filter(
        (s) => s.items.length > 0,
      ),
    ),
  );

  constructor(breakpointObserver: BreakpointObserver, private store: Store) {
    this.matchesMedium = breakpointObserver
      .observe([Breakpoints.XSmall, Breakpoints.Small])
      .pipe(map((v) => v.matches));
    this.matchesMedium.subscribe((m) => (this.isMobile = m));
  }

  private isMobile = false;

  toggle() {
    this.sidenav.toggle();
  }

  closeOnMobile() {
    if (this.isMobile) {
      this.sidenav.close();
    }
  }

  initials(user: { firstName?: string; lastName?: string; email?: string } | null): string {
    const f = (user?.firstName || user?.email || '?').trim();
    const l = (user?.lastName || '').trim();
    return ((f[0] || '') + (l[0] || '')).toUpperCase();
  }

  roleLabel(role: string | null): string {
    return role === 'sales' ? 'Sales' : role === 'manager' ? 'Manager' : role === 'admin' ? 'Admin' : role || '';
  }

  trackByLabel(_: number, x: { label: string }) {
    return x.label;
  }
}
