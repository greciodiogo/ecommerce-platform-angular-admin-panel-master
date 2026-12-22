import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { OrdersComponent } from './pages/orders/orders.component';
import { ReturnsComponent } from './pages/returns/returns.component';
import { PaymentMethodsComponent } from './pages/payment-methods/payment-methods.component';
import { OnlinePaymentsComponent } from './pages/online-payments/online-payments.component';
import { CashoutsComponent } from './pages/cashouts/cashouts.component';
import { OrderImportComponent } from './pages/order-import/order-import.component';
import { DeliveryMethodsComponent } from './pages/delivery-methods/delivery-methods.component';
import { AuthRoleGuard } from '../core/auth/guards/auth-role.guard';
import { User } from '../core/api';
import RoleEnum = User.RoleEnum;
import { CreateReturnFormComponent } from './pages/create-return-form/create-return-form.component';
import { ReturnsListComponent } from './pages/returns-list/returns-list.component';
import { CreateOrderFormComponent } from './pages/create-order-form/create-order-form.component';
import { OrderComponent } from './pages/order/order.component';
import { OrdersListComponent } from './pages/orders-list/orders-list.component';
import { ReturnComponent } from './pages/return/return.component';
import { SalesListComponent } from './pages/sales-list/sales-list.component';
import { SalesComponent } from './pages/sales/sales.component';
import { ComplaintComponent } from './pages/complaint/complaint.component';
import { ComplaintsListComponent } from './pages/complaints-list/complaints-list.component';
import { ComplaintsComponent } from './pages/complaints/complaints.component';
import { CreateComplaintFormComponent } from './pages/create-complaint-form/create-complaint-form.component';
import { ShopkeeperSalesComponent } from './pages/shopkeepersales/shopkeepersales.component';
import { ShopkeeperSalesListComponent } from './pages/shopkeepersales-list/shopkeepersales-list.component';
import { CreateShopkeeperSaleFormComponent } from './pages/create-shopkeepersale-form/create-shopkeepersale-form.component';
import { ShopkeeperSaleComponent } from './pages/shopkeepersale/shopkeepersale.component';
import { SalesReportComponent } from './pages/sales-report/sales-report.component';
import { OrdersReportComponent } from './pages/orders-report/orders-report.component';

const routes: Routes = [
  {
    title: 'Vendas de balcão',
    path: 'shopkeepersales',
    canActivate: [AuthRoleGuard],
    // o lojista tem os ecrãs dele em "A minha loja"
    data: { roles: [RoleEnum.Admin, RoleEnum.Manager] },
    component: ShopkeeperSalesComponent,
    children: [
      {
        title: 'Nova venda de balcão',
        path: 'new',
        component: CreateShopkeeperSaleFormComponent,
      },
      {
        title: 'Venda de balcão',
        path: ':id',
        component: ShopkeeperSaleComponent,
      },
      {
        title: 'Vendas de balcão',
        path: '',
        component: ShopkeeperSalesListComponent,
      },
    ],
  },
  {
    title: 'Encomendas',
    path: 'orders',
    canActivate: [AuthRoleGuard],
    // o lojista tem os ecrãs dele em "A minha loja"
    data: { roles: [RoleEnum.Admin, RoleEnum.Manager] },
    component: OrdersComponent,
    children: [
      {
        title: 'Nova encomenda',
        path: 'new',
        component: CreateOrderFormComponent,
      },
      {
        title: 'Encomenda',
        path: ':id',
        component: OrderComponent,
      },
      {
        title: 'Encomendas',
        path: '',
        component: OrdersListComponent,
      },
    ],
  },
  {
    title: 'Reclamações',
    path: 'complaints',
    canActivate: [AuthRoleGuard],
    data: { roles: [RoleEnum.Admin, RoleEnum.Manager, RoleEnum.Sales] },
    component: ComplaintsComponent,
    children: [
      {
        title: 'Nova reclamação',
        path: 'new',
        component: CreateComplaintFormComponent,
      },
      {
        title: 'Reclamações',
        path: ':id',
        component: ComplaintComponent,
      },
      {
        title: 'Reclamações',
        path: '',
        component: ComplaintsListComponent,
      },
    ],
  },
  {
    title: 'Vendas',
    path: 'sales',
    canActivate: [AuthRoleGuard],
    data: { roles: [RoleEnum.Admin, RoleEnum.Manager, RoleEnum.Sales] },
    component: SalesComponent,
    children: [
      {
        title: 'Vendas',
        path: ':id',
        component: SalesListComponent,
      },
      {
        title: 'Vendas',
        path: '',
        component: SalesListComponent,
      },
    ],
  },
  {
    title: 'Devoluções',
    path: 'returns',
    canActivate: [AuthRoleGuard],
    data: { roles: [RoleEnum.Admin, RoleEnum.Manager, RoleEnum.Sales] },
    component: ReturnsComponent,
    children: [
      {
        title: 'Nova devolução',
        path: 'new',
        component: CreateReturnFormComponent,
      },
      {
        title: 'Devolução',
        path: ':id',
        component: ReturnComponent,
      },
      {
        title: 'Devoluções',
        path: '',
        component: ReturnsListComponent,
      },
    ],
  },
  {
    title: 'Importar encomendas',
    path: 'order-import',
    canActivate: [AuthRoleGuard],
    data: { roles: [RoleEnum.Admin, RoleEnum.Manager] },
    component: OrderImportComponent,
  },
  {
    title: 'Pagamentos online',
    path: 'online-payments',
    canActivate: [AuthRoleGuard],
    data: { roles: [RoleEnum.Admin, RoleEnum.Manager] },
    component: OnlinePaymentsComponent,
  },
  {
    title: 'Levantamentos WiPay',
    path: 'cashouts',
    canActivate: [AuthRoleGuard],
    data: { roles: [RoleEnum.Admin, RoleEnum.Manager] },
    component: CashoutsComponent,
  },
  {
    title: 'Métodos de pagamento',
    path: 'payment-methods',
    canActivate: [AuthRoleGuard],
    data: { roles: [RoleEnum.Admin, RoleEnum.Manager] },
    component: PaymentMethodsComponent,
  },
  {
    title: 'Métodos de entrega',
    path: 'delivery-methods',
    canActivate: [AuthRoleGuard],
    data: { roles: [RoleEnum.Admin] },
    component: DeliveryMethodsComponent,
  },
  {
    title: 'Relatório de vendas',
    path: 'sales-report',
    canActivate: [AuthRoleGuard],
    data: { roles: [RoleEnum.Admin, RoleEnum.Manager, RoleEnum.Sales] },
    component: SalesReportComponent,
  },
  {
    title: 'Relatório de encomendas',
    path: 'orders-report',
    canActivate: [AuthRoleGuard],
    data: { roles: [RoleEnum.Admin, RoleEnum.Manager, RoleEnum.Sales] },
    component: OrdersReportComponent,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class SalesRoutingModule {}
