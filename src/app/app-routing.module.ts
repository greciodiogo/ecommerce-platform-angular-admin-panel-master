import { SuperAdminGuard } from './core/auth/guards/super-admin.guard';
import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LayoutComponent } from './components/layout/layout.component';
import { AuthRoleGuard } from './core/auth/guards/auth-role.guard';
import { User } from './core/api';
import RoleEnum = User.RoleEnum;

const routes: Routes = [
  {
    path: '',
    component: LayoutComponent,
    children: [
      {
        title: 'Dashboard',
        path: '',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager, RoleEnum.Sales] },
        loadChildren: () =>
          import('./home/home.module').then((m) => m.HomeModule),
      },
      {
        title: 'Utilizadores',
        path: 'users',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin] },
        loadChildren: () =>
          import('./users/users.module').then((m) => m.UsersModule),
      },
      {
        title: 'Clientes',
        path: 'customers',
        canActivate: [AuthRoleGuard],
        // A API dos clientes (overview) já permite manager
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager] },
        loadChildren: () =>
          import('./customers/customers.module').then((m) => m.CustomersModule),
      },
      {
        title: 'Definições',
        path: 'settings',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin] },
        loadChildren: () =>
          import('./settings/settings.module').then((m) => m.SettingsModule),
      },
      {
        title: 'Páginas',
        path: 'pages',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin] },
        loadChildren: () =>
          import('./pages/pages.module').then((m) => m.PagesModule),
      },
      {
        title: 'Relatórios',
        path: 'reports',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager] },
        loadChildren: () => import('./reports/reports.module').then((m) => m.ReportsModule),
      },
      {
        title: 'Catálogo',
        path: 'catalog',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager, RoleEnum.Sales] },
        loadChildren: () =>
          import('./catalog/catalog.module').then((m) => m.CatalogModule),
      },
      {
        title: 'Vendas',
        path: 'sales',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager, RoleEnum.Sales] },
        loadChildren: () =>
          import('./sales/sales.module').then((m) => m.SalesModule),
      },
      {
        title: 'A minha loja',
        path: 'loja',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Sales] },
        loadChildren: () => import('./my-shop/my-shop.module').then((m) => m.MyShopModule),
      },
      {
        title: 'Operações',
        path: 'operations',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin] },
        loadChildren: () =>
          import('./operations/operations.module').then((m) => m.OperationsModule),
      },
      {
        title: 'Comunicação',
        path: 'communications',
        // por agora só o super admin
        canActivate: [AuthRoleGuard, SuperAdminGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager] },
        loadChildren: () =>
          import('./communications/communications.module').then((m) => m.CommunicationsModule),
      },
      {
        title: 'Splash Screens',
        path: 'splash-screens',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin] },
        loadChildren: () =>
          import('./splash-screens/splash-screens.module').then((m) => m.SplashScreensModule),
      },
      {
        title: 'Banners',
        path: 'banners',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin] },
        loadChildren: () =>
          import('./banners/banners.module').then((m) => m.BannersModule),
      },
      {
        title: 'Notificações',
        path: 'notifications',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager, RoleEnum.Sales] },
        loadChildren: () =>
          import('./notifications/notifications.module').then((m) => m.NotificationsModule),
      },
      {
        title: 'App Analytics',
        path: 'analytics',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager] },
        loadChildren: () =>
          import('./analytics/analytics.module').then((m) => m.AnalyticsModule),
      },
    ],
  },
  {
    title: 'Entrar',
    path: 'login',
    loadChildren: () =>
      import('./core/auth/auth.module').then((m) => m.AuthModule),
  },
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule],
})
export class AppRoutingModule {}
