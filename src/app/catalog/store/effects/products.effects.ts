import { Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { CategoriesActions, ProductsActions } from '../actions';
import { ProductsApiService } from '../../../core/api';
import { concatMap, exhaustMap, map, mergeMap } from 'rxjs/operators';
import { catchError, combineLatest, of, switchMap } from 'rxjs';

@Injectable()
export class ProductsEffects {
  constructor(
    private actions$: Actions,
    private productsApi: ProductsApiService,
  ) {}

  loadProducts$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(ProductsActions.loadProducts),
      // switchMap: se os filtros mudarem a meio do carregamento, vale o último pedido
      switchMap((action) =>
        this.productsApi
          .getProducts(
            action.filters?.id,
            action.filters?.name,
            action.filters?.shopName,
            action.filters?.minStock,
            action.filters?.maxStock,
            action.filters?.minPrice,
            action.filters?.maxPrice,
          )
          .pipe(
            map((products) =>
              ProductsActions.loadProductsSuccess({ products }),
            ),
            catchError(({ error }) =>
              of(ProductsActions.loadProductsFailure({ error: Array.isArray(error?.message) ? error.message.join(', ') : error?.message })),
            ),
          ),
      ),
    );
  });

  // loadProductPhotos$ removido: as fotos passam a carregar-se pelo URL, só as visíveis (ver ProductPhotoComponent).

  loadProductsByShopId$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(ProductsActions.loadProductsByShopId),
      exhaustMap(({ shopId }) =>
        this.productsApi.getProductsByShopId(shopId).pipe(
          map((products) => ProductsActions.loadProductsByShopIdSuccess({ shopId, products })),
          catchError(({ error }) =>
            of(ProductsActions.loadProductsByShopIdFailure({ error: Array.isArray(error?.message) ? error.message.join(', ') : error?.message })),
          ),
        ),
      ),
    );
  });

  addProduct$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(ProductsActions.addProduct),
      concatMap(({ data }) =>
        this.productsApi.createProduct(data).pipe(
          map((product) => ProductsActions.addProductSuccess({ product })),
          catchError(({ error }) =>
            of(ProductsActions.addProductFailure({ error: Array.isArray(error?.message) ? error.message.join(', ') : error?.message })),
          ),
        ),
      ),
    );
  });

  updateProduct$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(ProductsActions.updateProduct),
      concatMap(({ id, data }) =>
        this.productsApi.updateProduct(id, data).pipe(
          map((product) =>
            ProductsActions.updateProductSuccess({ id, product }),
          ),
          catchError(({ error }) =>
            of(ProductsActions.updateProductFailure({ error: Array.isArray(error?.message) ? error.message.join(', ') : error?.message })),
          ),
        ),
      ),
    );
  });

  deleteProduct$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(ProductsActions.deleteProduct),
      concatMap(({ id }) =>
        this.productsApi.deleteProduct(id).pipe(
          map(() => ProductsActions.deleteProductSuccess({ id })),
          catchError(({ error }) =>
            of(ProductsActions.deleteProductFailure({ error: Array.isArray(error?.message) ? error.message.join(', ') : error?.message })),
          ),
        ),
      ),
    );
  });

  updateProductAttributes$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(ProductsActions.updateProductAttributes),
      switchMap(({ id, data }) =>
        this.productsApi.updateProductAttributes(id, data).pipe(
          map(({ attributes }) =>
            ProductsActions.updateProductAttributesSuccess({ id, attributes }),
          ),
          catchError(({ error }) =>
            of(
              ProductsActions.updateProductAttributesFailure({
                error: Array.isArray(error?.message) ? error.message.join(', ') : error?.message,
              }),
            ),
          ),
        ),
      ),
    );
  });

  addProductPhoto$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(ProductsActions.addProductPhoto),
      concatMap(({ productId, data }) =>
        this.productsApi.addProductPhoto(productId, data).pipe(
          map((product) =>
            ProductsActions.addProductPhotoSuccess({
              productId: product.id,
              data,
              product,
              photosOrder: product.photosOrder,
            }),
          ),
          catchError(({ error }) =>
            of(
              ProductsActions.addProductPhotoFailure({ error: Array.isArray(error?.message) ? error.message.join(', ') : error?.message }),
            ),
          ),
        ),
      ),
    );
  });

  deleteProductPhoto$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(ProductsActions.deleteProductPhoto),
      concatMap(({ productId, photoId }) =>
        this.productsApi.deleteProductPhoto(productId, photoId).pipe(
          map((product) =>
            ProductsActions.deleteProductPhotoSuccess({
              productId,
              photoId,
              photosOrder: product.photosOrder,
            }),
          ),
          catchError(({ error }) =>
            of(
              ProductsActions.deleteProductPhotoFailure({
                error: Array.isArray(error?.message) ? error.message.join(', ') : error?.message,
              }),
            ),
          ),
        ),
      ),
    );
  });
}
