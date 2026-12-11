import { Injectable, NgZone } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { filter } from 'rxjs/operators';
import { NotificationsService, isNewOrderNotification } from '../../services/notification.service';

export interface NewOrderAlert {
  id: number;
  number: string;
  name?: string;
  at: number;
}

const UNSEEN_KEY = 'enc:new-orders';
const ACK_KEY = 'enc:new-orders-ack';
const RING_KEY = 'enc:new-orders-ring';
const SOUND_KEY = 'enc:new-orders-sound';
/** Repetição do som enquanto houver encomendas novas por ver */
const RING_EVERY_MS = 60_000;

/**
 * Alertas de encomendas novas, em qualquer página do admin:
 * som que repete a cada minuto até alguém as ver, faixa no topo, título do separador a piscar
 * e alerta do computador que fica até ser clicado. Partilhado entre separadores (só um toca).
 */
@Injectable({ providedIn: 'root' })
export class NewOrderAlertService {
  readonly unseen$ = new BehaviorSubject<NewOrderAlert[]>(this.readUnseen());
  readonly soundOn$ = new BehaviorSubject<boolean>(localStorage.getItem(SOUND_KEY) !== 'off');
  readonly permission$ = new BehaviorSubject<NotificationPermission | 'unsupported'>(
    'Notification' in window ? Notification.permission : 'unsupported',
  );

  private started = false;
  private audio?: AudioContext;
  private ringTimer?: ReturnType<typeof setInterval>;
  private titleTimer?: ReturnType<typeof setInterval>;
  private systemNotes = new Map<number, Notification>();

  constructor(private notifications: NotificationsService, private router: Router, private zone: NgZone) {}

  start() {
    if (this.started) return;
    this.started = true;
    if (!localStorage.getItem(ACK_KEY)) localStorage.setItem(ACK_KEY, String(Date.now()));

    // O som só pode tocar depois de um clique na página (regra dos browsers): preparar no 1.º clique
    const unlock = () => {
      this.ctx()?.resume().catch(() => undefined);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);

    // Tempo real
    this.notifications.orderCreated$.pipe(filter(Boolean)).subscribe((o: any) => {
      if (o?.status && o.status !== 'pending') return;
      if (o?.payment?.paymentStatus === 'awaiting_payment') return; // ainda não pagou online
      this.add({ id: o.id, number: o.order_number || '#' + o.id, name: o.fullName, at: Date.now() }, true);
    });
    this.notifications.incoming$.subscribe((n) => {
      if (!isNewOrderNotification(n)) return;
      const id = Number(n.relatedEntityId ?? n.orderId);
      if (!id) return;
      this.add({ id, number: n.orderNumber || this.numberFrom(n.title) || '#' + id, at: Date.now() }, true);
    });
    // Ao abrir o admin ou depois de o socket voltar: o que chegou enquanto ninguém via
    this.notifications.notifications$.subscribe((list) => this.catchUp(list));

    // Ver a lista de encomendas = viu as novas; abrir uma encomenda = viu essa
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.onRoute());
    this.onRoute();

    // Outros separadores
    window.addEventListener('storage', (e) => {
      if (e.key === UNSEEN_KEY) this.zone.run(() => this.unseen$.next(this.readUnseen()));
    });

    this.unseen$.subscribe((list) => this.onUnseenChange(list));
  }

  stop() {
    this.started = false;
    this.clearTimers();
  }

  /** Marcar todas como vistas (botão "Ver" ou "Dispensar") */
  acknowledgeAll() {
    localStorage.setItem(ACK_KEY, String(Date.now()));
    this.systemNotes.forEach((n) => n.close());
    this.systemNotes.clear();
    this.write([]);
  }

  toggleSound() {
    const on = !this.soundOn$.value;
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
    this.soundOn$.next(on);
    if (on) this.chime();
  }

  /** Pedir permissão para alertas do computador (tem de vir de um clique) */
  async enableSystemAlerts() {
    if (!('Notification' in window)) return;
    const p = await Notification.requestPermission();
    this.permission$.next(p);
    if (p === 'granted') {
      new Notification('Alertas ativos', { body: 'Vai ser avisado aqui quando chegar uma encomenda nova.', icon: 'favicon.ico' });
    }
  }

  /** Som de teste */
  test() {
    this.ctx()?.resume().catch(() => undefined);
    this.chime();
  }

  // ------------------------------------------------------------------

  private add(a: NewOrderAlert, live: boolean) {
    const list = this.readUnseen();
    if (list.some((x) => x.id === a.id)) return;
    this.write([a, ...list].slice(0, 50));
    if (live) {
      this.ringNow();
      this.systemAlert(a);
    }
  }

  private catchUp(list: any[]) {
    const ack = Number(localStorage.getItem(ACK_KEY) || Date.now());
    const missed = (list || []).filter(
      (n) => isNewOrderNotification(n) && !n.isRead && new Date(n.createdAt).getTime() > ack,
    );
    const known = new Set(this.readUnseen().map((x) => x.id));
    for (const n of missed) {
      const id = Number(n.relatedEntityId ?? n.orderId);
      if (!id || known.has(id)) continue;
      this.add({ id, number: this.numberFrom(n.title) || '#' + id, at: new Date(n.createdAt).getTime() }, false);
    }
  }

  private onRoute() {
    const url = this.router.url.split('?')[0];
    if (url === '/sales/orders') {
      if (this.readUnseen().length) this.acknowledgeAll();
      return;
    }
    const m = url.match(/^\/sales\/orders\/(\d+)$/);
    if (m) {
      const id = Number(m[1]);
      const list = this.readUnseen();
      if (list.some((x) => x.id === id)) {
        this.systemNotes.get(id)?.close();
        this.write(list.filter((x) => x.id !== id));
      }
    }
  }

  private onUnseenChange(list: NewOrderAlert[]) {
    if (!list.length) {
      this.clearTimers();
      return;
    }
    this.zone.runOutsideAngular(() => {
      if (!this.ringTimer) this.ringTimer = setInterval(() => this.ringIfLeader(), 5_000);
      if (!this.titleTimer) {
        let on = false;
        this.titleTimer = setInterval(() => {
          const n = this.unseen$.value.length;
          const clean = document.title.replace(/^\(\d+\)[^·]*·\s*/, '');
          on = !on;
          document.title = on ? `(${n}) ${n === 1 ? 'Nova encomenda' : 'Novas encomendas'}! · ${clean}` : clean;
        }, 1500);
      }
    });
  }

  private clearTimers() {
    if (this.ringTimer) clearInterval(this.ringTimer);
    if (this.titleTimer) clearInterval(this.titleTimer);
    this.ringTimer = this.titleTimer = undefined;
    document.title = document.title.replace(/^\(\d+\)[^·]*·\s*/, '');
  }

  /** Toca já (encomenda acabada de chegar), marcando a hora para os outros separadores não repetirem */
  private ringNow() {
    localStorage.setItem(RING_KEY, String(Date.now()));
    if (this.soundOn$.value) this.chime();
  }

  /** Repetição a cada minuto: só o separador que "ganha" o turno toca */
  private ringIfLeader() {
    if (!this.unseen$.value.length || !this.soundOn$.value) return;
    const last = Number(localStorage.getItem(RING_KEY) || 0);
    if (Date.now() - last < RING_EVERY_MS) return;
    localStorage.setItem(RING_KEY, String(Date.now()));
    this.chime();
  }

  private systemAlert(a: NewOrderAlert) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      const n = new Notification(`Nova encomenda ${a.number}`, {
        body: `${a.name ? a.name + ' · ' : ''}Abra o painel para a aceitar.`,
        icon: 'favicon.ico',
        tag: `new-order-${a.id}`,
        requireInteraction: true, // fica no ecrã até alguém clicar
      });
      n.onclick = () => {
        window.focus();
        this.zone.run(() => this.router.navigate(['/sales/orders', a.id]));
        n.close();
      };
      this.systemNotes.set(a.id, n);
    } catch {
      /* alguns browsers só deixam via service worker */
    }
  }

  private ctx(): AudioContext | undefined {
    try {
      if (!this.audio) this.audio = new (window.AudioContext || (window as any).webkitAudioContext)();
      return this.audio;
    } catch {
      return undefined;
    }
  }

  /** Campainha de 3 notas (fácil de distinguir do resto) */
  private chime() {
    const ctx = this.ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime + 0.02;
    [659.25, 880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const t = t0 + i * 0.22;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.7, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  private numberFrom(title?: string) {
    const m = String(title || '').match(/#\s*([A-Za-z0-9/._-]+)/);
    return m ? m[1] : '';
  }

  private readUnseen(): NewOrderAlert[] {
    try {
      return JSON.parse(localStorage.getItem(UNSEEN_KEY) || '[]');
    } catch {
      return [];
    }
  }

  private write(list: NewOrderAlert[]) {
    localStorage.setItem(UNSEEN_KEY, JSON.stringify(list));
    this.zone.run(() => this.unseen$.next(list));
  }
}
