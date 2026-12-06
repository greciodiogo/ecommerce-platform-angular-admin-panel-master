import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

/** URL base da API Core (encontrarCore / portal-api). O build de staging troca este valor. */
export const CORE_API_URL = 'https://portal-api.encontrarshopping.com';

const TOKEN_KEY = 'core_api_token';

/** Roles do Admin que têm acesso às rotas protegidas do Core (ex.: FAQs). */
export const CORE_ROLES = ['admin', 'manager'];

/**
 * Login no Core em paralelo com o login no Nest.
 * O Nest usa cookie de sessão; o Core exige JWT (Authorization: Bearer).
 */
@Injectable({ providedIn: 'root' })
export class CoreAuthService {
  constructor(private http: HttpClient) {}

  get token(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  /** Pede um JWT ao Core com as mesmas credenciais. Nunca falha: devolve true/false. */
  login(email: string, password: string): Observable<boolean> {
    return this.http
      // O Core procura o email exatamente como está na BD (minúsculas); o Nest ignora maiúsculas
      .post<any>(`${CORE_API_URL}/api/auth/login`, { email: email.trim().toLowerCase(), password })
      .pipe(
        map((res) => {
          const token = res?.data?.token?.token;
          if (token) {
            localStorage.setItem(TOKEN_KEY, token);
            return true;
          }
          return false;
        }),
        catchError(() => of(false)),
      );
  }

  clear(): void {
    localStorage.removeItem(TOKEN_KEY);
  }
}
