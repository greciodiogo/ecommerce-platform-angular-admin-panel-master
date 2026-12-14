import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import { environment } from 'src/environments/environment';

export interface CategoryOption {
  id: number;
  name: string;
  /** caminho completo, ex.: "Cuidados Pessoais › Higiene" */
  path: string;
  parentId: number | null;
  /** montras (Trending, Novidades), espelho v2 e serviços: não aparecem no seletor */
  curated: boolean;
}

export interface CategorySuggestion {
  categoryId: number;
  path: string;
  score: number;
}

/** Comparação sem acentos nem maiúsculas */
export const plain = (s: string) =>
  (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

/** "A › B › C" → "B › C" (curto para chips) */
export const shortPath = (path: string) => path.split(' › ').slice(-2).join(' › ');

@Injectable({ providedIn: 'root' })
export class CategorizationService {
  private readonly base = `${environment.apiUrl}/categorization`;
  private categories$?: Observable<CategoryOption[]>;

  constructor(private http: HttpClient) {}

  categories(): Observable<CategoryOption[]> {
    this.categories$ ??= this.http.get<CategoryOption[]>(`${this.base}/categories`, { withCredentials: true }).pipe(shareReplay(1));
    return this.categories$;
  }

  suggestions(): Observable<Record<number, CategorySuggestion[]>> {
    return this.http.get<Record<number, CategorySuggestion[]>>(`${this.base}/suggestions`, { withCredentials: true });
  }

  assign(productIds: number[], categoryIds: number[]): Observable<{ links: number }> {
    return this.http.post<{ links: number }>(`${this.base}/assign`, { productIds, categoryIds }, { withCredentials: true });
  }

  productCategories(productId: number): Observable<CategoryOption[]> {
    return this.http.get<CategoryOption[]>(`${this.base}/products/${productId}`, { withCredentials: true });
  }

  setProductCategories(productId: number, categoryIds: number[]): Observable<CategoryOption[]> {
    return this.http.put<CategoryOption[]>(`${this.base}/products/${productId}`, { categoryIds }, { withCredentials: true });
  }
}
