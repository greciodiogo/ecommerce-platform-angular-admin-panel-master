import { Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { APP_ENV } from '../env/app-env';

/**
 * Título do separador: "[TESTE] Página · Encontrar Admin" fora de produção.
 * pageTitle$ dá o título da página (sem prefixo) ao topo do layout.
 */
@Injectable({ providedIn: 'root' })
export class EncTitleStrategy extends TitleStrategy {
  readonly pageTitle$ = new BehaviorSubject<string>('');

  constructor(private readonly title: Title) {
    super();
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const page = this.buildTitle(snapshot) ?? '';
    this.pageTitle$.next(page);
    const prefix = APP_ENV === 'production' ? '' : APP_ENV === 'local' ? '[LOCAL] ' : '[TESTE] ';
    this.title.setTitle(`${prefix}${page ? page + ' · ' : ''}Encontrar Admin`);
  }
}
