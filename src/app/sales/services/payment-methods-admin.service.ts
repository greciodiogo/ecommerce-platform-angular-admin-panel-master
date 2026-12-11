import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface AdminPaymentMethod {
  id: number;
  name: string;
  description: string;
  price: number;
  /** Disponível no website (Nest) */
  enabledWeb: boolean;
  /** Disponível nas apps (Core) */
  enabledApp: boolean;
}

export type PaymentChannel = 'enabledWeb' | 'enabledApp';

/** Métodos de pagamento com o estado por canal (website / apps) */
@Injectable({ providedIn: 'root' })
export class PaymentMethodsAdminService {
  private readonly base = `${environment.apiUrl}/payment-methods`;

  constructor(private http: HttpClient) {}

  list(): Observable<AdminPaymentMethod[]> {
    return this.http.get<AdminPaymentMethod[]>(`${this.base}/all`, { withCredentials: true });
  }

  setStatus(id: number, status: Partial<Record<PaymentChannel, boolean>>): Observable<AdminPaymentMethod> {
    return this.http.patch<AdminPaymentMethod>(`${this.base}/${id}/status`, status, { withCredentials: true });
  }

  create(body: { name: string; description: string; price: number }): Observable<AdminPaymentMethod> {
    return this.http.post<AdminPaymentMethod>(this.base, body, { withCredentials: true });
  }

  update(id: number, body: { name: string; description: string; price: number }): Observable<AdminPaymentMethod> {
    return this.http.put<AdminPaymentMethod>(`${this.base}/${id}`, body, { withCredentials: true });
  }
}

/** Nome do método da WiPay em payment_methods */
export const WIPAY_METHOD_NAME = 'wipay';
