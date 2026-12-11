import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ShopOrdersComponent } from './pages/shop-orders/shop-orders.component';
import { ShopProfileComponent } from './pages/shop-profile/shop-profile.component';

const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'encomendas' },
  { path: 'encomendas', title: 'Encomendas da loja', component: ShopOrdersComponent },
  { path: 'dados', title: 'Dados da loja', component: ShopProfileComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class MyShopRoutingModule {}
