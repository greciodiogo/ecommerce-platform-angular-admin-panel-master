import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface ShopMargin {
  shopId: number;
  /** margem própria da loja; null = usa a global */
  commissionPct: number | null;
  globalPct: number;
  effectivePct: number;
  products: number;
  productsOffMargin: number;
  updatedProducts?: number;
}

@Injectable({ providedIn: 'root' })
export class ShopMarginService {
  constructor(private http: HttpClient) {}

  get(shopId: number): Observable<ShopMargin> {
    return this.http.get<ShopMargin>(`${environment.apiUrl}/shops/${shopId}/margin`, { withCredentials: true });
  }

  update(shopId: number, commissionPct: number | null, recalculate: boolean): Observable<ShopMargin> {
    return this.http.patch<ShopMargin>(
      `${environment.apiUrl}/shops/${shopId}/margin`,
      { commissionPct, recalculate },
      { withCredentials: true },
    );
  }
}
