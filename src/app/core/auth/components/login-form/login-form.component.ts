import { Component, OnDestroy } from '@angular/core';
import * as LoginActions from '../../store/actions/login.actions';
import { Store } from '@ngrx/store';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Observable, Subscription } from 'rxjs';
import { map } from 'rxjs/operators';
import { selectLoginError, selectLoginLoading } from '../../store';
import { EXPIRED_KEY } from '../../session/session-timeout.service';

/** Traduz o erro da API para uma mensagem útil (sem revelar se o email existe). */
function friendly(msg: unknown): string | null {
  if (msg == null) return null;
  // a API devolve message como lista (ex.: ['unauthorized'])
  const m = (Array.isArray(msg) ? msg.join(' ') : String(msg)).toLowerCase();
  if (m.includes('bloqueada')) return 'Esta conta está bloqueada. Fala com um administrador.';
  if (m.includes('disabled') || m.includes('desativ')) return 'Esta conta está desativada. Fala com um administrador.';
  if (m.includes('demasiadas tentativas')) return Array.isArray(msg) ? msg.join(' ') : String(msg);
  if (m.includes('too many') || m.includes('throttl')) return 'Demasiadas tentativas. Espera um minuto e tenta de novo.';
  if (m.includes('http failure') || m.includes('unknown error') || m.includes('network')) return 'Sem ligação ao servidor. Verifica a internet e tenta de novo.';
  return 'Email ou palavra-passe incorretos.';
}

@Component({
  selector: 'app-login-form',
  templateUrl: './login-form.component.html',
  styleUrls: ['./login-form.component.scss'],
})
export class LoginFormComponent implements OnDestroy {
  loginForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });
  error$: Observable<string | null> = this.store.select(selectLoginError).pipe(map(friendly));
  loading$: Observable<boolean> = this.store.select(selectLoginLoading);
  showPassword = false;
  tried = false;
  capsLock = false;
  /** Porque voltou ao login (sessão expirada) */
  expiredNotice: string | null = null;
  /** Falhas de credenciais nesta visita: a partir de 2 mostra ajuda (contacto e Partner) */
  failures = 0;
  readonly supportWhatsapp = 'https://wa.me/244935016838';
  private sub: Subscription;

  constructor(private store: Store) {
    try {
      const reason = sessionStorage.getItem(EXPIRED_KEY);
      sessionStorage.removeItem(EXPIRED_KEY);
      this.expiredNotice =
        reason === 'idle'
          ? 'A sessão terminou por inatividade. Entre de novo para continuar onde estava.'
          : reason === 'max'
          ? 'A sessão atingiu a duração máxima (12 h). Entre de novo para continuar onde estava.'
          : reason === 'server'
          ? 'A sessão expirou. Entre de novo para continuar onde estava.'
          : null;
    } catch {
      this.expiredNotice = null;
    }
    // ao falhar, limpa a palavra-passe para se voltar a escrever
    this.sub = this.store.select(selectLoginError).subscribe((e) => {
      if (e == null) return;
      this.loginForm.controls.password.reset('');
      this.tried = false; // sem "Indica a palavra-passe" logo a seguir ao erro
      const m = friendly(e) || '';
      if (m.startsWith('Email ou palavra-passe') || m.startsWith('Demasiadas')) this.failures++;
    });
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
  }

  invalid(name: 'email' | 'password') {
    const c = this.loginForm.controls[name];
    return c.invalid && (c.touched || this.tried);
  }

  checkCaps(e: KeyboardEvent) {
    this.capsLock = !!e.getModifierState && e.getModifierState('CapsLock');
  }

  login() {
    this.tried = true;
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }
    const v = this.loginForm.getRawValue();
    this.store.dispatch(LoginActions.login({ data: { email: v.email.trim().toLowerCase(), password: v.password } }));
  }
}
