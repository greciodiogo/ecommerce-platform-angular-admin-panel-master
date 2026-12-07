import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type OnlinePaymentStatus = 'created' | 'pending' | 'accepted' | 'rejected' | 'expired' | 'error';

export interface OnlinePaymentTransaction {
  id: number;
  created: string;
  orderId: number;
  orderNumber?: string;
  customerName?: string;
  referenceId: string;
  providerTransactionId?: string | null;
  status: OnlinePaymentStatus;
  statusReason?: string | null;
  processor?: string | null;
  amount: string;
  currency: string;
  customer?: string | null;
  finalizedAt?: string | null;
  callbackCount: number;
  requestError?: string | null;
  needsReview: boolean;
  reviewReason?: string | null;
  resolvedAt?: string | null;
  resolvedBy?: string | null;
  resolutionNote?: string | null;
}

export interface OnlinePaymentFilters {
  status?: OnlinePaymentStatus | '';
  needsReview?: boolean;
  search?: string;
  page?: number;
  perPage?: number;
}

export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  perPage: number;
}

export const STATUS_LABELS: Record<OnlinePaymentStatus, string> = {
  created: 'A iniciar',
  pending: 'À espera do cliente',
  accepted: 'Pago',
  rejected: 'Rejeitado',
  expired: 'Expirado',
  error: 'Erro ao iniciar',
};

/** status_reason da WiPay (https://developer.wipay.ao/#status-codes) */
export const REASON_LABELS: Record<string, string> = {
  '2000': 'Sucesso',
  '3000': 'Conta inválida ou desactivada',
  '3001': 'Saldo insuficiente',
  '3002': 'Rejeitado pelo cliente',
  '3003': 'Tempo expirado',
  '3004': 'Confirmação inválida',
  '3005': 'PIN inválido',
  '3006': 'Valor abaixo do mínimo',
  '4000': 'Erro no processador',
  '4003': 'Processador indisponível',
  '4004': 'Transacção expirada',
  '9000': 'Erro desconhecido',
};

export const PROCESSOR_LABELS: Record<string, string> = {
  'emis-gpo': 'Multicaixa Express',
  gpo: 'Multicaixa Express',
  'emis-reference': 'Referência Multicaixa',
  ekwanza: 'e-Kwanza',
};

/** Pagamentos online (WiPay) guardados no Nest; rotas só para admin/manager */
@Injectable({ providedIn: 'root' })
export class OnlinePaymentsService {
  private readonly base = `${environment.apiUrl}/payments/admin`;

  constructor(private http: HttpClient) {}

  list(filters: OnlinePaymentFilters): Observable<Paginated<OnlinePaymentTransaction>> {
    let params = new HttpParams();
    if (filters.status) params = params.set('status', filters.status);
    if (filters.needsReview !== undefined) params = params.set('needsReview', String(filters.needsReview));
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    params = params.set('page', String(filters.page || 1)).set('perPage', String(filters.perPage || 25));
    return this.http.get<Paginated<OnlinePaymentTransaction>>(`${this.base}/transactions`, {
      params,
      withCredentials: true,
    });
  }

  forOrder(orderId: number): Observable<OnlinePaymentTransaction[]> {
    return this.http.get<OnlinePaymentTransaction[]>(`${this.base}/orders/${orderId}/transactions`, {
      withCredentials: true,
    });
  }

  reviewCount(): Observable<{ needsReview: number }> {
    return this.http.get<{ needsReview: number }>(`${this.base}/review-count`, { withCredentials: true });
  }

  resolve(id: number, note: string): Observable<OnlinePaymentTransaction> {
    return this.http.patch<OnlinePaymentTransaction>(
      `${this.base}/transactions/${id}/resolve`,
      { note },
      { withCredentials: true },
    );
  }
}
