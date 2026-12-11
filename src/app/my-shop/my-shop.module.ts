import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { SharedModule } from '../shared/shared.module';
import { MyShopRoutingModule } from './my-shop-routing.module';
import { ShopOrdersComponent } from './pages/shop-orders/shop-orders.component';
import { ShopProfileComponent } from './pages/shop-profile/shop-profile.component';

@NgModule({
  declarations: [ShopOrdersComponent, ShopProfileComponent],
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressBarModule, SharedModule, MyShopRoutingModule],
})
export class MyShopModule {}
