import { Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { AddressApiService } from '../../../core/api/api/address-api.service';
import * as AddressesActions from '../actions/addresses.actions';
import { exhaustMap, map, catchError } from 'rxjs/operators';
import { forkJoin, of } from 'rxjs';
import { Address } from '../../../core/api/model/address';

/** A API Nest devolve { success, data }; aceita também o formato antigo (sem envelope). */
function unwrap<T>(response: any): T {
  return response && typeof response === 'object' && 'data' in response && 'success' in response
    ? response.data
    : response;
}

@Injectable()
export class AddressesEffects {
  constructor(private actions$: Actions, private addressApi: AddressApiService) {}

  loadAddresses$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AddressesActions.loadAddresses),
      exhaustMap(() =>
        // Sem isZone a API só devolve bairros (is_zone=false); as zonas (pais da árvore) vêm à parte
        forkJoin([
          this.addressApi.getAddresses(undefined, undefined, 'true'),
          this.addressApi.getAddresses(),
        ]).pipe(
          map(([zones, others]) => {
            const byId = new Map<number, Address>();
            [...(unwrap<Address[]>(zones) || []), ...(unwrap<Address[]>(others) || [])].forEach((a) =>
              byId.set(a.id, a),
            );
            return AddressesActions.loadAddressesSuccess({ addresses: [...byId.values()] });
          }),
          catchError(({ error }) =>
            of(AddressesActions.loadAddressesFailure({ error: error.message })),
          ),
        ),
      ),
    ),
  );

  getAddress$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AddressesActions.getAddress),
      exhaustMap(({ addressId }) =>
        this.addressApi.getAddress(addressId).pipe(
          map((address) => AddressesActions.getAddressSuccess({ address: unwrap<Address>(address) })),
          catchError(({ error }) =>
            of(AddressesActions.getAddressFailure({ error: error.message })),
          ),
        ),
      ),
    ),
  );

  createAddress$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AddressesActions.createAddress),
      exhaustMap(({ data }) =>
        this.addressApi.createAddress(data).pipe(
          map((address) => AddressesActions.createAddressSuccess({ address: unwrap<Address>(address) })),
          catchError(({ error }) =>
            of(AddressesActions.createAddressFailure({ error: error.message })),
          ),
        ),
      ),
    ),
  );

  updateAddress$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AddressesActions.updateAddress),
      exhaustMap(({ addressId, data }) =>
        this.addressApi.updateAddress(addressId, data).pipe(
          map((address) =>
            AddressesActions.updateAddressSuccess({ addressId, address: unwrap<Address>(address) }),
          ),
          catchError(({ error }) =>
            of(AddressesActions.updateAddressFailure({ error: error.message })),
          ),
        ),
      ),
    ),
  );

  deleteAddress$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AddressesActions.deleteAddress),
      exhaustMap(({ addressId }) =>
        this.addressApi.deleteAddress(addressId).pipe(
          map(() => AddressesActions.deleteAddressSuccess({ addressId })),
          catchError(({ error }) =>
            of(AddressesActions.deleteAddressFailure({ error: error.message })),
          ),
        ),
      ),
    ),
  );
} 