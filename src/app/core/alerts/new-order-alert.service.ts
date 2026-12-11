import { Injectable, NgZone } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, Subject, Subscription, debounceTime, filter, firstValueFrom, merge } from 'rxjs';
import { NotificationsService, isNewOrderNotification } from '../../services/notification.service';
import { OrderClaimService } from '../../sales/services/order-claim.service';

export interface NewOrderAlert {
  id: number;
  number: string;
  name?: string;
  at: number;
}

const RING_KEY = 'enc:new-orders-ring';
const SNOOZE_KEY = 'enc:new-orders-snooze';
const KNOWN_KEY = 'enc:new-orders-known';
/** Repetição do som enquanto houver encomendas por assumir */
const RING_EVERY_MS = 60_000;
/** Só tocam as encomendas desta janela; as mais antigas ficam na fila e nos lembretes */
const RING_WINDOW_MS = 72 * 60 * 60 * 1000;
const SNOOZE_MS = 15 * 60 * 1000;
const POLL_MS = 60_000;

/**
 * Alarme das encomendas por assumir, em qualquer página do admin.
 * A lista vem do servidor (GET /orders/unclaimed): só pára quando alguém carrega em "Assumir",
 * e pára em todos os computadores ao mesmo tempo. Som a cada minuto (pode silenciar 15 min),
 * título do separador a piscar e alerta do computador para cada encomenda nova.
 */
@Injectable({ providedIn: 'root' })
export class NewOrderAlertService {
  readonly unseen$ = new BehaviorSubject<NewOrderAlert[]>([]);
  readonly snoozedUntil$ = new BehaviorSubject<number>(Number(localStorage.getItem(SNOOZE_KEY) || 0));
  readonly permission$ = new BehaviorSubject<NotificationPermission | 'unsupported'>(
    'Notification' in window ? Notification.permission : 'unsupported',
  );

  private started = false;
  private subs: Subscription[] = [];
  private audio?: AudioContext;
  private ringTimer?: ReturnType<typeof setInterval>;
  private titleTimer?: ReturnType<typeof setInterval>;
  private pollTimer?: ReturnType<typeof setInterval>;
  private refresh$ = new Subject<void>();
  private systemNotes = new Map<number, Notification>();

  constructor(
    private notifications: NotificationsService,
    private claims: OrderClaimService,
    private router: Router,
    private zone: NgZone,
  ) {}

  start() {
    if (this.started) return;
    this.started = true;

    const unlock = () => {
      this.ctx()?.resume().catch(() => undefined);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);

    // Qualquer sinal de mudança → perguntar ao servidor (agrupado)
    this.subs.push(
      merge(
        this.notifications.orderCreated$.pipe(filter(Boolean)),
        this.notifications.orderUpdated$.pipe(filter(Boolean)),
        this.notifications.incoming$.pipe(filter((n) => isNewOrderNotification(n))),
        this.notifications.reconnected$,
        this.refresh$,
      )
        .pipe(debounceTime(800))
        .subscribe(() => void this.load()),
    );
    this.zone.runOutsideAngular(() => {
      this.pollTimer = setInterval(() => this.zone.run(() => void this.load()), POLL_MS);
    });
    void this.load();
  }

  stop() {
    this.started = false;
    this.subs.forEach((s) => s.unsubscribe());
    this.subs = [];
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = undefined;
    this.clearTimers();
    this.unseen$.next([]);
  }

  /** Depois de assumir/abrir/cancelar: atualizar já */
  refresh() {
    this.refresh$.next();
  }

  get snoozed() {
    return this.snoozedUntil$.value > Date.now();
  }

  snooze() {
    const until = Date.now() + SNOOZE_MS;
    localStorage.setItem(SNOOZE_KEY, String(until));
    this.snoozedUntil$.next(until);
  }

  unsnooze() {
    localStorage.removeItem(SNOOZE_KEY);
    this.snoozedUntil$.next(0);
    this.chime();
  }

  async enableSystemAlerts() {
    if (!('Notification' in window)) return;
    const p = await Notification.requestPermission();
    this.permission$.next(p);
    if (p === 'granted') {
      new Notification('Alertas ativos', { body: 'Vai ser avisado aqui quando chegar uma encomenda nova.', icon: 'favicon.ico' });
    }
  }

  test() {
    this.ctx()?.resume().catch(() => undefined);
    this.chime();
  }

  // ------------------------------------------------------------------

  private async load() {
    if (!this.started) return;
    let list: NewOrderAlert[];
    try {
      const rows = await firstValueFrom(this.claims.unclaimed());
      const cutoff = Date.now() - RING_WINDOW_MS;
      list = (rows || [])
        .filter((r) => new Date(r.created).getTime() >= cutoff)
        .map((r) => ({ id: r.id, number: r.order_number || '#' + r.id, name: r.fullName, at: new Date(r.created).getTime() }))
        .sort((a, b) => b.at - a.at);
    } catch {
      return; // sem rede / sessão: mantém o que tinha
    }

    // Novas desde a última vez (neste browser): tocar já e alerta do computador
    const known = new Set<number>(this.readKnown());
    const fresh = list.filter((a) => !known.has(a.id));
    this.writeKnown(list.map((a) => a.id));
    if (fresh.length && this.readKnownInitialized()) {
      this.ringNow();
      fresh.forEach((a) => this.systemAlert(a));
    }
    this.markKnownInitialized();

    // Assumidas entretanto: fechar os alertas do computador
    for (const [id, n] of this.systemNotes) {
      if (!list.some((a) => a.id === id)) {
        n.close();
        this.systemNotes.delete(id);
      }
    }
    this.unseen$.next(list);
    this.onListChange(list);
  }

  private onListChange(list: NewOrderAlert[]) {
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
          document.title = on ? `(${n}) ${n === 1 ? 'Encomenda por assumir' : 'Encomendas por assumir'}! · ${clean}` : clean;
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

  private ringNow() {
    localStorage.setItem(RING_KEY, String(Date.now()));
    if (!this.snoozed) this.chime();
  }

  /** A cada minuto: só o separador que "ganha" o turno toca */
  private ringIfLeader() {
    if (!this.unseen$.value.length || this.snoozed) return;
    const last = Number(localStorage.getItem(RING_KEY) || 0);
    if (Date.now() - last < RING_EVERY_MS) return;
    localStorage.setItem(RING_KEY, String(Date.now()));
    this.chime();
  }

  private systemAlert(a: NewOrderAlert) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      const n = new Notification(`Nova encomenda ${a.number}`, {
        body: `${a.name ? a.name + ' · ' : ''}Abra o painel e assuma a encomenda.`,
        icon: 'favicon.ico',
        tag: `new-order-${a.id}`,
        requireInteraction: true,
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

  /** Campainha de 3 notas */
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

  private readKnown(): number[] {
    try {
      return JSON.parse(localStorage.getItem(KNOWN_KEY) || '[]');
    } catch {
      return [];
    }
  }

  private writeKnown(ids: number[]) {
    localStorage.setItem(KNOWN_KEY, JSON.stringify(ids.slice(0, 200)));
  }

  /** Na 1.ª carga deste browser não toca por encomendas que já existiam (só faixa e som periódico) */
  private readKnownInitialized() {
    return localStorage.getItem(KNOWN_KEY + ':init') === '1';
  }

  private markKnownInitialized() {
    localStorage.setItem(KNOWN_KEY + ':init', '1');
  }
}
