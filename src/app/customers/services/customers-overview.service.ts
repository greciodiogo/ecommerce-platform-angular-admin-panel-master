import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface CustomerSummary {
  id: number;
  email: string;
  firstName: string | null;
  lastName: string | null;
  registered: string;
  defaultPhone: string | null;
  defaultAddress: string | null;
  defaultCity: string | null;
  ordersCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
  lastOrderPhone: string | null;
  lastOrderCity: string | null;
  isBlocked?: boolean;
}

export interface CustomerOrderRow {
  id: number;
  orderNumber: string | null;
  created: string;
  status: string;
  source: string | null;
  itemsCount: number;
  total: number;
  paymentMethod: string | null;
  paymentStatus?: string | null;
  city: string | null;
  address: string | null;
  contactPhone: string | null;
}

export interface CustomerOverview {
  user: {
    id: number;
    email: string;
    firstName: string | null;
    lastName: string | null;
    registered: string;
    role: string;
    defaultPhone: string | null;
    defaultAddress: string | null;
    defaultCity: string | null;
    profilePhotoUrl: string | null;
    isDeleted: boolean;
    isBlocked?: boolean;
    blockedReason?: string | null;
    blockedAt?: string | null;
  };
  stats: { ordersCount: number; totalSpent: number; averageOrder: number; lastOrderAt: string | null; firstOrderAt: string | null };
  orders: CustomerOrderRow[];
  addresses: { address: string; city: string | null; uses: number; lastUsed: string }[];
  phones: { phone: string; uses: number; lastUsed: string }[];
  ratings: { id: number; rating: number; comment: string | null; created: string; productId: number; productName: string }[];
  wishlist: { id: number; name: string; price: number }[];
  cart: { id: number; name: string; price: number; quantity: number; updated: string }[];
  devices: { deviceType: string; deviceName: string | null; isActive: boolean; lastSeen: string }[];
}

/** Resultado com indicação de se a API já tem os endpoints novos (estatísticas completas). */
export interface WithStats<T> {
  data: T;
  full: boolean;
}

/**
 * Visão de clientes (GET /users/customers/overview e /users/:id/overview).
 * Enquanto a API não tiver estes endpoints (404), usa os dados básicos de /users.
 */
@Injectable({ providedIn: 'root' })
export class CustomersOverviewService {
  private readonly base = `${environment.apiUrl}/users`;

  constructor(private http: HttpClient) {}

  list(): Observable<WithStats<CustomerSummary[]>> {
    return this.http.get<CustomerSummary[]>(`${this.base}/customers/overview`, { withCredentials: true }).pipe(
      map((data) => ({ data, full: true })),
      catchError((e: HttpErrorResponse) =>
        e.status === 404
          ? this.http.get<any[]>(`${this.base}`, { params: { role: 'customers' }, withCredentials: true }).pipe(
              map((users) => ({ data: users.map((u) => this.basicSummary(u)), full: false })),
            )
          : throwError(() => e),
      ),
    );
  }

  detail(id: number): Observable<WithStats<CustomerOverview>> {
    return this.http.get<CustomerOverview>(`${this.base}/${id}/overview`, { withCredentials: true }).pipe(
      map((data) => ({ data, full: true })),
      catchError((e: HttpErrorResponse) =>
        e.status === 404 && !String(e.error?.message ?? '').includes('user not found')
          ? this.http.get<any>(`${this.base}/${id}`, { withCredentials: true }).pipe(map((u) => ({ data: this.basicOverview(u), full: false })))
          : throwError(() => e),
      ),
    );
  }

  private basicSummary(u: any): CustomerSummary {
    return {
      id: u.id,
      email: u.email,
      firstName: u.firstName ?? null,
      lastName: u.lastName ?? null,
      registered: u.registered,
      defaultPhone: u.default_phone ?? u.defaultPhone ?? null,
      defaultAddress: u.default_address ?? u.defaultAddress ?? null,
      defaultCity: u.default_city ?? u.defaultCity ?? null,
      ordersCount: 0,
      totalSpent: 0,
      lastOrderAt: null,
      lastOrderPhone: null,
      lastOrderCity: null,
    };
  }

  private basicOverview(u: any): CustomerOverview {
    const s = this.basicSummary(u);
    return {
      user: { ...s, role: u.role, profilePhotoUrl: u.profile_photo_url ?? null, isDeleted: !!u.is_deleted },
      stats: { ordersCount: 0, totalSpent: 0, averageOrder: 0, lastOrderAt: null, firstOrderAt: null },
      orders: [],
      addresses: [],
      phones: [],
      ratings: [],
      wishlist: [],
      cart: [],
      devices: [],
    };
  }

  /** Bloquear / desbloquear a conta (só admin). */
  setBlocked(id: number, blocked: boolean, reason?: string): Observable<unknown> {
    return this.http.patch(`${this.base}/${id}/block`, { blocked, reason: reason || undefined }, { withCredentials: true });
  }
}
