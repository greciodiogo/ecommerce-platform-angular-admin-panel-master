import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Paginated } from './online-payments.service';

export type CashoutKind = 'withdrawal' | 'refund';
export type CashoutStatus = 'requested' | 'accepted' | 'rejected' | 'failed' | 'error' | 'unknown';

export interface Cashout {
  id: number;
  created: string;
  kind: CashoutKind;
  referenceId: string;
  providerCashoutId?: string | null;
  orderId?: number | null;
  orderNumber?: string;
  paymentTransactionId?: number | null;
  paymentReference?: string;
  amount: string;
  iban: string;
  beneficiaryName?: string | null;
  status: CashoutStatus;
  statusReason?: string | null;
  statusMessage: string;
  statusAt?: string | null;
  requestError?: string | null;
  callbackCount: number;
  requestedBy?: string | null;
  note?: string | null;
}

export interface CashoutSummary {
  enabled: boolean;
  companyIban?: string;
  companyAccountName?: string;
  dailyLimit: string;
  usedToday: string;
  remainingToday: string;
  unknownCount: number;
}

export interface RefundInfo {
  paymentTransactionId: number;
  paymentReference: string;
  orderId: number;
  paid: string;
  refunded: string;
  inProgress: string;
  refundable: string;
}

export const CASHOUT_STATUS_LABELS: Record<CashoutStatus, string> = {
  requested: 'A processar',
  accepted: 'Enviado',
  rejected: 'Rejeitado pelo banco',
  failed: 'Falhou',
  error: 'Recusado pela WiPay',
  unknown: 'Sem resposta',
};

export const CASHOUT_KIND_LABELS: Record<CashoutKind, string> = {
  withdrawal: 'Levantamento (empresa)',
  refund: 'Reembolso a cliente',
};

/** Mensagens de erro do Nest em português */
export function cashoutErrorMessage(err: any): string {
  if (err?.status === 401 || err?.status === 403) return 'Sem permissão: só administradores podem movimentar dinheiro.';
  if (err?.status === 503) return 'Os levantamentos WiPay não estão disponíveis neste ambiente.';
  const raw = ([] as string[]).concat(err?.error?.message || []).join(' ');
  if (/daily cashout limit/.test(raw)) return `Limite diário excedido (${raw.replace(/.*: /, '')}).`;
  if (/refundable amount/.test(raw)) return `Valor acima do que ainda se pode reembolsar ${raw.replace(/.*\(/, '(')}.`;
  if (/invalid IBAN/.test(raw)) return 'IBAN inválido: tem de ser AO06 seguido de 21 dígitos, com dígitos de controlo válidos.';
  if (/beneficiary name/.test(raw)) return 'Indique o nome do titular da conta.';
  if (/amount must be/.test(raw)) return 'Valor inválido: use um número maior que zero, com até 2 casas decimais.';
  if (/only accepted/.test(raw)) return 'Só se reembolsam pagamentos online confirmados.';
  return raw || 'Não foi possível concluir. Tente novamente.';
}

/** Levantamentos WiPay (cashouts) guardados no Nest */
@Injectable({ providedIn: 'root' })
export class CashoutsService {
  private readonly base = `${environment.apiUrl}/payments/admin/cashouts`;

  constructor(private http: HttpClient) {}

  summary(): Observable<CashoutSummary> {
    return this.http.get<CashoutSummary>(`${this.base}/summary`, { withCredentials: true });
  }

  list(filters: { kind?: CashoutKind | ''; status?: CashoutStatus | ''; search?: string; page?: number; perPage?: number }): Observable<Paginated<Cashout>> {
    let params = new HttpParams();
    if (filters.kind) params = params.set('kind', filters.kind);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    params = params.set('page', String(filters.page || 1)).set('perPage', String(filters.perPage || 25));
    return this.http.get<Paginated<Cashout>>(this.base, { params, withCredentials: true });
  }

  forOrder(orderId: number): Observable<Cashout[]> {
    return this.http.get<Cashout[]>(`${this.base}/orders/${orderId}`, { withCredentials: true });
  }

  refundInfo(paymentTransactionId: number): Observable<RefundInfo> {
    return this.http.get<RefundInfo>(`${this.base}/refund-info/${paymentTransactionId}`, { withCredentials: true });
  }

  withdraw(amount: string, note?: string): Observable<Cashout> {
    return this.http.post<Cashout>(`${this.base}/withdrawals`, { amount, note }, { withCredentials: true });
  }

  refund(body: { paymentTransactionId: number; amount: string; iban: string; beneficiaryName: string; note?: string }): Observable<Cashout> {
    return this.http.post<Cashout>(`${this.base}/refunds`, body, { withCredentials: true });
  }

  resolve(id: number, status: 'accepted' | 'rejected' | 'failed', note: string): Observable<Cashout> {
    return this.http.patch<Cashout>(`${this.base}/${id}/resolve`, { status, note }, { withCredentials: true });
  }
}
