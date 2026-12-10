import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from 'src/environments/environment';

export interface PendingProduct {
  id: number;
  name: string;
  price: number;
  purchasePrice: number;
  stock: number;
  visible: boolean;
  created: string;
  shop: { id: number; name: string } | null;
  photoId: number | null;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  rejectionReason: string | null;
}

/** API /products-approval do Nest (admin e manager). */
@Injectable({ providedIn: 'root' })
export class ProductApprovalService {
  private readonly base = `${environment.apiUrl}/products-approval`;
  /** Nº de produtos por aprovar (para o botão da página de produtos). */
  readonly pending$ = new BehaviorSubject<number>(0);

  constructor(private http: HttpClient) {}

  refreshCount() {
    this.http.get<{ pending: number }>(`${this.base}/count`, { withCredentials: true }).subscribe({
      next: (r) => this.pending$.next(r.pending),
      error: () => this.pending$.next(0),
    });
  }

  list(status: 'pending' | 'rejected' = 'pending'): Observable<PendingProduct[]> {
    return this.http.get<PendingProduct[]>(this.base, { params: { status }, withCredentials: true });
  }

  approve(ids: number[]) {
    return this.http.post<{ updated: number }>(`${this.base}/approve`, { ids }, { withCredentials: true }).pipe(tap(() => this.refreshCount()));
  }

  reject(ids: number[], reason: string) {
    return this.http.post<{ updated: number }>(`${this.base}/reject`, { ids, reason }, { withCredentials: true }).pipe(tap(() => this.refreshCount()));
  }

  photoUrl(p: PendingProduct) {
    return p.photoId ? `${environment.apiUrl}/products/${p.id}/photos/${p.photoId}?thumbnail=true` : '';
  }
}
