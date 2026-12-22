import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ProductsComponent } from './pages/products/products.component';
import { CategoriesComponent } from './pages/categories/categories.component';
import { ProductsListComponent } from './pages/products-list/products-list.component';
import { FaqsListComponent } from './pages/faqs-list/faqs-list.component';
import { ProductComponent } from './pages/product/product.component';
import { AuthRoleGuard } from '../core/auth/guards/auth-role.guard';
import { PickTypeClass } from '../core/api';
import RoleEnum = PickTypeClass.RoleEnum;
import { CreateFaqFormComponent } from './pages/create-faq-form/create-faq-form.component';
import { CategoryComponent } from './pages/category/category.component';
import { CategoriesTreeComponent } from './pages/categories-tree/categories-tree.component';
import { CreateProductFormComponent } from './pages/create-product-form/create-product-form.component';
import { FaqsComponent } from './pages/faqs/faqs.component';
import { FaqComponent } from './pages/faq/faq.component';
import { ReportsComponent } from './pages/reports/reports.component';
import { ShopsComponent } from './pages/shops/shops.component';
import { TrendingComponent } from './pages/trending/trending.component';
import { PromotionsComponent } from './pages/promotions/promotions.component';
import { PromotionComponent } from './pages/promotion/promotion.component';
import { PromotionsListComponent } from './pages/promotions-list/promotions-list.component';
import { CreatePromotionFormComponent } from './pages/create-promotion-form/create-promotion-form.component';
import { EditPromotionFormComponent } from './pages/edit-promotion-form/edit-promotion-form.component';
import { AddressesComponent } from './pages/addresses/addresses.component';
import { AddressesTreeComponent } from './pages/addresses-tree/addresses-tree.component';
import { AddressComponent } from './pages/address/address.component';
import { ProductsReportComponent } from './pages/products-report/products-report.component';
import { ShopsCardsPageComponent } from './pages/shops/shops-cards-page.component';
import { ShopDetailTabsComponent } from './pages/shop-detail/shop-detail-tabs.component';

const routes: Routes = [
  {
    title: 'Produtos',
    path: 'products',
    component: ProductsComponent,
    children: [
      {
        title: 'Novo produto',
        path: 'new',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager, RoleEnum.Sales] },
        component: CreateProductFormComponent,
      },
      {
        title: 'Produto',
        path: ':id',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager, RoleEnum.Sales] },
        component: ProductComponent,
      },
      {
        title: 'Produtos',
        path: '',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager, RoleEnum.Sales] },
        component: ProductsListComponent,
      },
    ],
  },
  {
    title: 'Faqs',
    path: 'faqs',
    component: FaqsComponent,
    children: [
      {
        title: 'Create new faq',
        path: 'new',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager] },
        component: CreateFaqFormComponent,
      },
      {
        title: 'Faq',
        path: ':id',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager] },
        component: FaqComponent,
      },
      {
        title: 'Faqs',
        path: '',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager, RoleEnum.Sales] },
        component: FaqsListComponent,
      },
    ],
  },
    {
    title: 'Promoções',
    path: 'promotions',
    canActivate: [AuthRoleGuard],
    // como no menu: só admin e manager
    data: { roles: [RoleEnum.Admin, RoleEnum.Manager] },
    component: PromotionsComponent,
    children: [
      {
        title: 'Nova promoção',
        path: 'new',
        component: CreatePromotionFormComponent,
      },
      {
        title: 'Editar promoção',
        path: ':id/edit',
        component: EditPromotionFormComponent,
      },
      {
        title: 'Promoção',
        path: ':id',
        component: PromotionComponent,
      },
      {
        title: 'Promoções',
        path: '',
        component: PromotionsListComponent,
      },
    ],
  },
  {
    title: 'Categorias',
    path: 'categories',
    component: CategoriesComponent,
    children: [
      {
        title: 'Categorias',
        path: '',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager, RoleEnum.Sales] },
        component: CategoriesTreeComponent,
      },
      {
        title: 'Categoria',
        path: ':id',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager] },
        component: CategoryComponent,
      },
      {
        title: 'Tendências',
        path: ':id/trending',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager] },
        component: TrendingComponent,
      },
    ],
  },
  {
    title: 'Relatórios',
    path: 'reports',
    canActivate: [AuthRoleGuard],
    // como no menu (Exportar catálogo): só admin
    data: { roles: [RoleEnum.Admin] },
    component: ReportsComponent,
  },
  {
    title: 'Relatório de produtos',
    path: 'reports/products',
    canActivate: [AuthRoleGuard],
    data: { roles: [RoleEnum.Admin] },
    component: ProductsReportComponent,
  },
  {
    title: 'Lojas',
    path: 'shops',
    canActivate: [AuthRoleGuard],
    data: { roles: [RoleEnum.Admin] },
    component: ShopsCardsPageComponent,
  },
  {
    path: 'shops/:id',
    canActivate: [AuthRoleGuard],
    data: { roles: [RoleEnum.Admin] },
    component: ShopDetailTabsComponent,
  },
  {
    title: 'Moradas',
    path: 'addresses',
    component: AddressesComponent,
    children: [
      {
        title: 'Moradas',
        path: '',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager] },
        component: AddressesTreeComponent,
      },
      {
        title: 'Morada',
        path: ':id',
        canActivate: [AuthRoleGuard],
        data: { roles: [RoleEnum.Admin, RoleEnum.Manager] },
        component: AddressComponent,
      },
    ],
  },
  {
    path: '',
    redirectTo: 'products',
    pathMatch: 'full',
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CatalogRoutingModule {}
