import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface UnclaimedOrder {
  id: number;
  order_number?: string;
  fullName?: string;
  created: string;
}

/** Assumir encomendas (quem da equipa está a validar com o cliente e a loja) */
@Injectable({ providedIn: 'root' })
export class OrderClaimService {
  private readonly base = `${environment.apiUrl}/orders`;

  constructor(private http: HttpClient) {}

  unclaimed(): Observable<UnclaimedOrder[]> {
    return this.http.get<UnclaimedOrder[]>(`${this.base}/unclaimed`, { withCredentials: true });
  }

  claim(id: number, takeOver = false): Observable<any> {
    return this.http.post(`${this.base}/${id}/claim`, { takeOver }, { withCredentials: true });
  }

  release(id: number): Observable<any> {
    return this.http.post(`${this.base}/${id}/release`, {}, { withCredentials: true });
  }
}
