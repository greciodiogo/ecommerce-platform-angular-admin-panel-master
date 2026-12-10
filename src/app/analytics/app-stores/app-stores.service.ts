import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import { AppStoresOverview, Platform, PlatformMetrics, StoreReview } from './app-stores.model';

const empty = (platform: Platform, missing: string[]): PlatformMetrics => ({
  status: { platform, connected: false, missing },
  totals: {},
  daily: [],
  countries: [],
  versions: [],
});

/** Quando o Nest ainda não tem o módulo (404), a página mostra "não ligado" em vez de números inventados. */
export const NOT_DEPLOYED: AppStoresOverview = {
  from: '',
  to: '',
  android: empty('android', ['Módulo de lojas no servidor', 'Service account do Google Play', 'Bucket de relatórios da Play']),
  ios: empty('ios', ['Módulo de lojas no servidor', 'Chave da App Store Connect API (.p8)', 'Vendor Number']),
};

@Injectable({ providedIn: 'root' })
export class AppStoresService {
  private readonly base = `${environment.apiUrl}/app-stores`;

  constructor(private http: HttpClient) {}

  overview(from: string, to: string): Observable<{ data: AppStoresOverview; deployed: boolean }> {
    return this.http.get<AppStoresOverview>(`${this.base}/overview`, { params: { from, to }, withCredentials: true }).pipe(
      map((data) => ({ data, deployed: true })),
      catchError((e: HttpErrorResponse) => (e.status === 404 ? of({ data: NOT_DEPLOYED, deployed: false }) : throwError(() => e))),
    );
  }

  reviews(filter: { platform?: Platform | ''; unanswered?: boolean; rating?: number | null }): Observable<StoreReview[]> {
    const params: any = {};
    if (filter.platform) params.platform = filter.platform;
    if (filter.unanswered) params.unanswered = 'true';
    if (filter.rating) params.rating = String(filter.rating);
    return this.http.get<StoreReview[]>(`${this.base}/reviews`, { params, withCredentials: true }).pipe(
      catchError((e: HttpErrorResponse) => (e.status === 404 ? of([]) : throwError(() => e))),
    );
  }

  reply(r: StoreReview, text: string) {
    return this.http.post<StoreReview>(`${this.base}/reviews/${r.platform}/${encodeURIComponent(r.id)}/reply`, { text }, { withCredentials: true });
  }

  sync() {
    return this.http.post<{ started: boolean }>(`${this.base}/sync`, {}, { withCredentials: true });
  }
}
