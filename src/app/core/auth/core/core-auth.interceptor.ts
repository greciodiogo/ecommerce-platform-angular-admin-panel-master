import { Injectable } from '@angular/core';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { Store } from '@ngrx/store';
import { CORE_API_URL, CoreAuthService } from './core-auth.service';
import { logout } from '../store/actions/auth.actions';

/** Junta o JWT do Core aos pedidos para o portal-api. Token inválido/expirado → novo login. */
@Injectable()
export class CoreAuthInterceptor implements HttpInterceptor {
  constructor(private coreAuth: CoreAuthService, private store: Store) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const token = this.coreAuth.token;
    const isCore = req.url.startsWith(CORE_API_URL);
    const isLogin = req.url.startsWith(`${CORE_API_URL}/api/auth/login`);
    if (!isCore || isLogin || !token) {
      return next.handle(req);
    }
    const authReq = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
    return next.handle(authReq).pipe(
      catchError((err: HttpErrorResponse) => {
        if (err.status === 401) {
          this.coreAuth.clear();
          this.store.dispatch(logout());
        }
        return throwError(() => err);
      }),
    );
  }
}
