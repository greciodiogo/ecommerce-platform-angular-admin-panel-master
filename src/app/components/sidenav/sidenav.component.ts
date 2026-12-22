import { Component, Input, OnDestroy, ViewChild } from '@angular/core';
import { IsActiveMatchOptions, NavigationEnd, Router } from '@angular/router';
import { Observable, combineLatest } from 'rxjs';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { filter, map } from 'rxjs/operators';
import { Subscription } from 'rxjs';
import { MatSidenav } from '@angular/material/sidenav';
import { Store } from '@ngrx/store';
import { selectUser, selectUserRole } from '../../core/auth/store';
import { NewOrderAlertService } from '../../core/alerts/new-order-alert.service';
import { UserPermissions, UserPermissionsService } from '../../core/permissions/user-permissions.service';

type Role = 'admin' | 'manager' | 'sales';

interface NavItem {
  label: string;
  icon: string;
  link: string;
  roles: Role[];
  exact?: boolean;
  /** Visível mas sem acesso (funcionalidade ainda não ativa). */
  disabled?: boolean;
  /** Só para o super admin (os outros nem veem o item). */
  superAdmin?: boolean;
  /** Visível só a quem tiver permissões desta área (ignora o perfil fixo) */
  permOnly?: boolean;
}

/**
 * Áreas de permissões (prefixos do catálogo da API) por página. Com as permissões ligadas (modo enforce),
 * o item aparece a quem tiver pelo menos uma permissão dessas áreas; em modo sombra continua a valer o perfil.
 */
const AREAS: Record<string, string[]> = {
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
  '/settings': ['Settings'],
  '/splash-screens': ['SplashScreens'],
  '/banners': ['Banners'],
};

function visible(i: NavItem, role: Role | undefined, superAdmin: boolean, perms: UserPermissions | null): boolean {
  if (i.superAdmin && !superAdmin) return false;
  if (superAdmin) return !!role && i.roles.includes(role);
  // ecrãs geridos só por permissões (ex.: Perfis e permissões): aparecem a quem tiver a permissão, em qualquer modo
  if (i.permOnly) return !!perms && UserPermissionsService.hasArea(perms, AREAS[i.link] || []);
  // "A minha loja" é do lojista: continua a depender do perfil (os outros também têm permissões de Produtos)
  if (i.roles.length === 1 && i.roles[0] === 'sales') return role === 'sales';
  const areas = AREAS[i.link];
  if (perms?.mode === 'enforce' && areas) return UserPermissionsService.hasArea(perms, areas);
  // modo sombra: continua a valer o perfil, mas uma área sem nenhuma permissão (ex.: funcionalidade ainda
  // não libertada pelo super admin) não aparece
  const byRole = !!role && i.roles.includes(role);
  if (byRole && perms && areas) return UserPermissionsService.hasArea(perms, areas);
  return byRole;
}

interface NavSection {
  label: string;
  /** Ícone do grupo (grupos recolhíveis) */
  icon?: string;
  /** Sempre aberto, sem botão (Visão geral) */
  alwaysOpen?: boolean;
  items: NavItem[];
}


const ALL: Role[] = ['admin', 'manager', 'sales'];
const AM: Role[] = ['admin', 'manager'];
const A: Role[] = ['admin'];

/** Menu do admin. Cada item só aparece aos perfis que a rota (e a API) deixam entrar. */
const MENU: NavSection[] = [
  {
    label: 'Visão geral',
    alwaysOpen: true,
    items: [
      { label: 'Dashboard', icon: 'space_dashboard', link: '/', roles: ALL, exact: true },
      { label: 'App Analytics', icon: 'insights', link: '/analytics', roles: AM, exact: true },
      { label: 'Audiência (site e apps)', icon: 'groups', link: '/analytics/audiencia', roles: AM },
    ],
  },
  {
    label: 'A minha loja',
    icon: 'storefront',
    alwaysOpen: true,
    items: [
      { label: 'Encomendas', icon: 'receipt_long', link: '/loja/encomendas', roles: ['sales'] },
      { label: 'Produtos', icon: 'inventory_2', link: '/catalog/products', roles: ['sales'] },
      { label: 'Relatório de vendas', icon: 'assessment', link: '/sales/sales-report', roles: ['sales'] },
      { label: 'Dados da loja', icon: 'store', link: '/loja/dados', roles: ['sales'] },
    ],
  },
  {
    label: 'Vendas',
    icon: 'shopping_bag',
    items: [
      { label: 'Vendas', icon: 'sell', link: '/sales/sales', roles: AM },
      { label: 'Encomendas', icon: 'receipt_long', link: '/sales/orders', roles: AM },
      { label: 'Importar encomendas', icon: 'upload_file', link: '/sales/order-import', roles: AM },
      { label: 'Pagamentos online', icon: 'payments', link: '/sales/online-payments', roles: AM },
      { label: 'Levantamentos WiPay', icon: 'account_balance', link: '/sales/cashouts', roles: AM },
      { label: 'Devoluções', icon: 'assignment_return', link: '/sales/returns', roles: AM, disabled: true },
      { label: 'Reclamações', icon: 'report_problem', link: '/sales/complaints', roles: AM, disabled: true },
    ],
  },
  {
    label: 'Catálogo',
    icon: 'inventory_2',
    items: [
      { label: 'Produtos', icon: 'inventory_2', link: '/catalog/products', roles: AM },
      { label: 'Categorias', icon: 'category', link: '/catalog/categories', roles: AM, exact: true },
      { label: 'Tendências', icon: 'trending_up', link: '/catalog/categories/2/trending', roles: AM },
      { label: 'Promoções', icon: 'local_offer', link: '/catalog/promotions', roles: AM },
      { label: 'Lojas', icon: 'storefront', link: '/catalog/shops', roles: A },
      { label: 'Tags de pesquisa', icon: 'label', link: '/settings/search-tags', roles: A },
    ],
  },
  {
    label: 'Relatórios',
    icon: 'bar_chart',
    items: [
      { label: 'Relatórios', icon: 'insights', link: '/reports', roles: AM },
      { label: 'Exportar catálogo', icon: 'description', link: '/catalog/reports', roles: A },
    ],
  },
  {
    label: 'Clientes e equipa',
    icon: 'groups',
    items: [
      { label: 'Clientes', icon: 'person', link: '/customers', roles: AM },
      { label: 'Utilizadores', icon: 'group', link: '/users', roles: A, exact: true },
      { label: 'Perfis e permissões', icon: 'admin_panel_settings', link: '/users/perfis', roles: A, permOnly: true },
      { label: 'Registo de operações', icon: 'history', link: '/operations', roles: A },
    ],
  },
  {
    label: 'Comunicação',
    icon: 'campaign',
    items: [
      { label: 'Campanhas', icon: 'campaign', link: '/communications/campaigns', roles: AM, superAdmin: true },
      { label: 'Email', icon: 'mail', link: '/communications/email', roles: A, superAdmin: true },
      { label: 'Contactos externos', icon: 'contacts', link: '/communications/contacts', roles: A, superAdmin: true },
      { label: 'Remetentes', icon: 'alternate_email', link: '/communications/senders', roles: A, superAdmin: true },
    ],
  },
  {
    label: 'Configuração',
    icon: 'tune',
    items: [
      { label: 'Métodos de pagamento', icon: 'credit_card', link: '/sales/payment-methods', roles: AM },
      { label: 'Moradas', icon: 'location_on', link: '/catalog/addresses', roles: AM },
      { label: 'Entregas', icon: 'local_shipping', link: '/settings/delivery-settings', roles: A },
      { label: 'Zonas de entrega', icon: 'map', link: '/settings/delivery-zones', roles: A },
      { label: 'FAQs', icon: 'help_outline', link: '/catalog/faqs', roles: AM },
      { label: 'Estado da plataforma', icon: 'toggle_on', link: '/settings/platform-status', roles: A, superAdmin: true },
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
export class SidenavComponent implements OnDestroy {
  /** Altura da faixa de ambiente, para o menu móvel não ficar por baixo dela. */
  @Input() topGap = 0;

  @ViewChild(MatSidenav) sidenav!: MatSidenav;

  matchesMedium: Observable<boolean>;
  user$ = this.store.select(selectUser);
  role$ = this.store.select(selectUserRole);
  sections$: Observable<NavSection[]> = combineLatest([this.user$, this.userPermissions.perms$]).pipe(
    map(([user, perms]) => {
      const role = user?.role as Role | undefined;
      const superAdmin = !!(user as { superAdmin?: boolean } | null)?.superAdmin;
      return MENU.map((s) => ({
        ...s,
        items: s.items.filter((i) => visible(i, role, superAdmin, perms)),
      })).filter((s) => s.items.length > 0);
    }),
  );

  /** Grupos abertos (por omissão só a Visão geral e o grupo da página atual) */
  open = new Set<string>();
  private navSub: Subscription;

  /** Encomendas novas por ver (badge em "Encomendas") */
  newOrders$ = this.alerts.unseen$;

  constructor(breakpointObserver: BreakpointObserver, private store: Store, private router: Router, private alerts: NewOrderAlertService, private userPermissions: UserPermissionsService) {
    this.matchesMedium = breakpointObserver
      .observe([Breakpoints.XSmall, Breakpoints.Small])
      .pipe(map((v) => v.matches));
    this.matchesMedium.subscribe((m) => (this.isMobile = m));
    this.openActiveSection();
    this.navSub = this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe(() => this.openActiveSection());
  }

  ngOnDestroy() {
    this.navSub?.unsubscribe();
  }

  hasOrders(section: NavSection) {
    return section.items.some((i) => i.link === '/sales/orders');
  }

  isOpen(section: NavSection) {
    return !!section.alwaysOpen || this.open.has(section.label);
  }

  toggleSection(section: NavSection) {
    if (this.open.has(section.label)) this.open.delete(section.label);
    else this.open.add(section.label);
  }

  /** O grupo onde está a página atual: abre e fica destacado */
  hasActive(section: NavSection) {
    return section.items.some((i) => !i.disabled && this.isActive(i));
  }

  private isActive(item: NavItem) {
    const opts: IsActiveMatchOptions = {
      paths: item.exact ? 'exact' : 'subset',
      queryParams: 'ignored',
      fragment: 'ignored',
      matrixParams: 'ignored',
    };
    return this.router.isActive(item.link, opts);
  }

  /** Ao mudar de página fica aberto só o grupo da página atual (o menu não acumula grupos abertos) */
  private openActiveSection() {
    const active = MENU.find((s) => !s.alwaysOpen && this.hasActive(s));
    this.open = new Set(active ? [active.label] : []);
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
