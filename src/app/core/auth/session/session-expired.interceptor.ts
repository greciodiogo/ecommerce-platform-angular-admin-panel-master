import { Injectable, Injector } from '@angular/core';
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { SessionTimeoutService } from './session-timeout.service';

/** 401 do Nest a meio do trabalho = a sessão expirou no servidor: volta ao login e depois à mesma página */
@Injectable()
export class SessionExpiredInterceptor implements HttpInterceptor {
  constructor(private injector: Injector) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const isNest = req.url.startsWith(environment.apiUrl);
    const isAuthCall = /\/auth\/(login|logout|google)/.test(req.url);
    return next.handle(req).pipe(
      catchError((err: HttpErrorResponse) => {
        if (isNest && !isAuthCall && err.status === 401) {
          this.injector.get(SessionTimeoutService).expire('server');
        }
        return throwError(() => err);
      }),
    );
  }
}
