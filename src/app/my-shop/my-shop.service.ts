import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface ShopOrderItem {
  productId: number;
  name: string;
  quantity: number;
  value: number;
}

export interface ShopOrder {
  id: number;
  order_number: string;
  created: string;
  status: string;
  units: number;
  value: number;
  items: ShopOrderItem[];
}

export interface BusinessHour {
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
  isActive: boolean;
}

export interface MyShop {
  id: number;
  shopName: string;
  nif: string;
  alvara: string;
  contactPhone: string;
  address: string | null;
  email: string;
  hours: BusinessHour[];
}

export interface MyShopSummary {
  shop: { id: number; name: string };
  month: { orders: number; units: number; value: number };
  toReceive: number;
  payableStatuses: string[];
  toPrepare: number;
  products: { total: number; active: number; pending: number; rejected: number; units: number; stockValue: number };
  lowStockLimit: number;
  lowStock: { id: number; name: string; stock: number }[];
  recentOrders: ShopOrder[];
}

/** Área da loja (perfil sales) */
@Injectable({ providedIn: 'root' })
export class MyShopService {
  private readonly base = `${environment.apiUrl}/my-shop`;

  constructor(private http: HttpClient) {}

  summary(): Observable<MyShopSummary> {
    return this.http.get<MyShopSummary>(`${this.base}/summary`, { withCredentials: true });
  }

  orders(filters: { status?: string; from?: string; to?: string }): Observable<ShopOrder[]> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => v && (params = params.set(k, v)));
    return this.http.get<ShopOrder[]>(`${this.base}/orders`, { params, withCredentials: true });
  }

  profile(): Observable<MyShop> {
    return this.http.get<MyShop>(this.base, { withCredentials: true });
  }

  update(data: Partial<Pick<MyShop, 'contactPhone' | 'address' | 'hours'>>): Observable<MyShop> {
    return this.http.patch<MyShop>(this.base, data, { withCredentials: true });
  }
}

/**
 * Mensagem para erros da área da loja. Um 404 só quer dizer "sem loja" quando a API o diz;
 * se a rota não existe (servidor ainda sem esta versão) mostra outra coisa.
 */
export function shopErrorMessage(e: any, fallback: string): string {
  if (e?.status !== 404) return fallback;
  const m = e?.error?.message;
  const text = (Array.isArray(m) ? m.join(' ') : String(m || '')).toLowerCase();
  if (text.includes('loja') || text.includes('shop')) return 'A sua conta ainda não está associada a uma loja.';
  return 'Esta página ainda não está disponível no servidor. Tente mais tarde.';
}
