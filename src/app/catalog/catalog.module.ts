import { MissingPhotosDialogComponent } from './components/missing-photos-dialog/missing-photos-dialog.component';
import { CategoryPickerComponent } from './categorization/category-picker.component';
import { AssignCategoryDialogComponent } from './categorization/assign-category-dialog.component';
import { ProductCategoriesComponent } from './categorization/product-categories.component';
import { ProductApprovalDialogComponent } from './approval/product-approval-dialog.component';
import { PromotionFormComponent } from './components/promotion-form/promotion-form.component';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { CatalogRoutingModule } from './catalog-routing.module';
import { CategoriesComponent } from './pages/categories/categories.component';
import { StoreModule } from '@ngrx/store';

import * as fromCatalog from './store/reducers';
import { ProductsComponent } from './pages/products/products.component';
import { EffectsModule } from '@ngrx/effects';
import {
  AddressesEffects,
  AttributeTypesEffects,
  CategoriesEffects,
  FaqsEffects,
  ProductRatingsEffects,
  ProductsEffects,
  ShopsEffects,
  PromotionsEffects,
} from './store/effects';
import { ProductsListComponent } from './pages/products-list/products-list.component';
import { FaqsListComponent } from './pages/faqs-list/faqs-list.component';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatSortModule } from '@angular/material/sort';
import { SharedModule } from '../shared/shared.module';
import { ProductPhotoComponent } from './components/product-photo/product-photo.component';
import { MatIconModule } from '@angular/material/icon';
import { ProductDetailsComponent } from './components/product-details/product-details.component';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MaterialFileInputModule } from 'ngx-custom-material-file-input';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ProductPhotosInputComponent } from './components/product-photos-input/product-photos-input.component';
import { ProductComponent } from './pages/product/product.component';
import { MatTabsModule } from '@angular/material/tabs';
import { ProductAttributesComponent } from './components/product-attributes/product-attributes.component';
import { MatDividerModule } from '@angular/material/divider';
import { AttributeTypeCreateDialogComponent } from './components/attribute-type-create-dialog/attribute-type-create-dialog.component';
import { MatDialogModule } from '@angular/material/dialog';
import { MatListModule } from '@angular/material/list';
import { ProductAttributesAddFormComponent } from './components/product-attributes-add-form/product-attributes-add-form.component';
import { ProductAttributeItemComponent } from './components/product-attribute-item/product-attribute-item.component';
// import { CreateProductFormComponent } from './pages/create-product-form/create-product-form.component';
import { NewProductPhotosInputComponent } from './components/new-product-photos-input/new-product-photos-input.component';
import { CategoriesTreeComponent } from './pages/categories-tree/categories-tree.component';
import { MatTreeModule } from '@angular/material/tree';
import { CategoryComponent } from './pages/category/category.component';
import { CategoryDetailsComponent } from './components/category-details/category-details.component';
import { CategoryProductsComponent } from './components/category-products/category-products.component';
import { NgxMatSelectSearchModule } from 'ngx-mat-select-search';
import { ProductCardComponent } from './components/product-card/product-card.component';
import { CategoriesProductsAddFormComponent } from './components/categories-products-add-form/categories-products-add-form.component';
import { AuthModule } from '../core/auth/auth.module';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatChipsModule } from '@angular/material/chips';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { ProductRatingsComponent } from './components/product-ratings/product-ratings.component';
import { ProductRatingDetailsComponent } from './components/product-rating-details/product-rating-details.component';
import { CreateFaqFormComponent } from './pages/create-faq-form/create-faq-form.component';
import { CreateProductFormComponent } from './pages/create-product-form/create-product-form.component';
import { FaqsComponent } from './pages/faqs/faqs.component';
import { FaqComponent } from './pages/faq/faq.component';
import { FaqDetailsComponent } from './components/faq-details/faq-details.component';
import { ReportsComponent } from './pages/reports/reports.component';
import { ShopsComponent } from './pages/shops/shops.component';
import { ShopsListComponent } from './pages/shops-list/shops-list.component';
import { CreateShopFormComponent } from './pages/create-shop-form/create-shop-form.component';
import { ShopDetailComponent } from './pages/shop-detail/shop-detail.component';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { DashboardEffects } from '../sales/store/effects';
import { TrendingComponent } from './pages/trending/trending.component';
import { PromotionsListComponent } from './pages/promotions-list/promotions-list.component';
import { PromotionsComponent } from './pages/promotions/promotions.component';
import { PromotionComponent } from './pages/promotion/promotion.component';
import { CreatePromotionFormComponent } from './pages/create-promotion-form/create-promotion-form.component';
import { NgxMatIntlTelInputComponent } from 'ngx-mat-intl-tel-input';
import { AddressesTreeComponent } from './pages/addresses-tree/addresses-tree.component';
import { AddressDetailsComponent } from './components/address-details/address-details.component';
import { AddressesComponent } from './pages/addresses/addresses.component';
import { AddressComponent } from './pages/address/address.component';
import { CategoryPhotoInputComponent } from './components/category-photo-input/category-photo-input.component';
import { CategoryIconComponent } from './components/category-icon/category-icon.component';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { ProductsReportComponent } from './pages/products-report/products-report.component';
import { ShopsCardsPageComponent } from './pages/shops/shops-cards-page.component';
import { ShopDetailTabsComponent } from './pages/shop-detail/shop-detail-tabs.component';
import { ShopMarginComponent } from './pages/shop-detail/shop-margin.component';
import { PromotionDetailsComponent } from './components/promotion-details/promotion-details.component';
import { PromotionProductsComponent } from './components/promotion-products/promotion-products.component';
import { AddProductDialogComponent } from './components/add-product-dialog/add-product-dialog.component';
import { EditPromotionFormComponent } from './pages/edit-promotion-form/edit-promotion-form.component';

@NgModule({
  declarations: [
    ProductApprovalDialogComponent,
    CategoriesComponent,
    ProductsComponent,
    CreateFaqFormComponent,
    ProductsListComponent,
    FaqsComponent,
    FaqsListComponent,
    ProductPhotoComponent,
    ProductDetailsComponent,
    FaqDetailsComponent,
    ProductPhotosInputComponent,
    ProductComponent,
    FaqComponent,
    ProductAttributesComponent,
    AttributeTypeCreateDialogComponent,
    ProductAttributesAddFormComponent,
    ProductAttributeItemComponent,
    CreateProductFormComponent,
    NewProductPhotosInputComponent,
    CategoriesTreeComponent,
    CategoryComponent,
    CategoryDetailsComponent,
    CategoryPhotoInputComponent,
    CategoryIconComponent,
    CategoryProductsComponent,
    ProductCardComponent,
    CategoriesProductsAddFormComponent,
    ProductRatingsComponent,
    ProductRatingDetailsComponent,
    ReportsComponent,
    ShopsComponent,
    ShopsListComponent,
    CreateShopFormComponent,
    ShopDetailComponent,
    TrendingComponent,
    PromotionsListComponent,
    PromotionsComponent,
    PromotionComponent,
    CreatePromotionFormComponent,
    EditPromotionFormComponent,
    AddressesComponent,
    AddressesTreeComponent,
    AddressDetailsComponent,
    AddressComponent,
    ProductsReportComponent,
    ShopsCardsPageComponent,
    ShopDetailTabsComponent,
    CategoryPickerComponent,
    AssignCategoryDialogComponent,
    MissingPhotosDialogComponent,
    ProductCategoriesComponent,
    ShopMarginComponent,
    PromotionDetailsComponent,
    PromotionFormComponent,
    PromotionProductsComponent,
    AddProductDialogComponent,
  ],
  imports: [
    CommonModule,
    CatalogRoutingModule,
    StoreModule.forFeature(fromCatalog.catalogFeatureKey, fromCatalog.reducers),
    EffectsModule.forFeature([
      ProductsEffects,
      FaqsEffects,
      ShopsEffects,
      CategoriesEffects,
      AttributeTypesEffects,
      ProductRatingsEffects,
      DashboardEffects,
      AddressesEffects,
      PromotionsEffects,
    ]),
    MatCardModule,
    MatTableModule,
    MatSortModule,
    SharedModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatCardModule,
    MatSelectModule,
    MaterialFileInputModule,
    ReactiveFormsModule,
    FormsModule,
    MatButtonModule,
    MatTooltipModule,
    MatTabsModule,
    MatDividerModule,
    MatDialogModule,
    MatListModule,
    MatTreeModule,
    NgxMatSelectSearchModule,
    AuthModule,
    MatPaginatorModule,
    MatChipsModule,
    MatAutocompleteModule,
    DragDropModule,
    MatSnackBarModule,
    NgxMatIntlTelInputComponent,
    MatProgressBarModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatCheckboxModule,
  ],
  exports: [ProductPhotoComponent, AddressComponent],
})
export class CatalogModule {}
