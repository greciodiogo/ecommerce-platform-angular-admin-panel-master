import { Component, OnInit } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  AdminPaymentMethod,
  OnlineHealth,
  PaymentChannel,
  PaymentMethodsAdminService,
  WIPAY_METHOD_NAME,
} from '../../services/payment-methods-admin.service';
import { CashoutsService } from '../../services/cashouts.service';
import { UserPermissionsService } from '../../../core/permissions/user-permissions.service';

interface MethodForm {
  name: string;
  description: string;
  price: string;
}

/** Métodos de pagamento: ligar/desligar por canal (website, apps) com efeito imediato */
@Component({
  selector: 'app-payment-methods',
  templateUrl: './payment-methods.component.html',
  styleUrls: ['./payment-methods.component.scss'],
})
export class PaymentMethodsComponent implements OnInit {
  readonly columns = ['method', 'price', 'web', 'app', 'actions'];

  methods: AdminPaymentMethod[] = [];
  loading = false;
  error = '';
  /** Integração WiPay ligada no servidor (WIPAY_ENABLED) */
  wipayServerEnabled?: boolean;
  /** Pausa automática por falhas seguidas da WiPay */
  health?: OnlineHealth;
  resetting = false;
  resetError = '';

  /** id:canal a gravar */
  saving = new Set<string>();
  rowError: Record<number, string> = {};

  editingId: number | null = null;
  editForm: MethodForm = { name: '', description: '', price: '' };
  editError = '';
  editSaving = false;

  adding = false;
  addForm: MethodForm = { name: '', description: '', price: '0' };
  addError = '';
  addSaving = false;

  /** Botões por permissão (enforce) ou perfil admin (modo sombra) */
  canEdit$ = this.userPermissions.can$('PaymentMethods.updatePaymentMethod', ['admin']);
  canAdd$ = this.userPermissions.can$('PaymentMethods.createPaymentMethod', ['admin']);

  constructor(
    private api: PaymentMethodsAdminService,
    private cashouts: CashoutsService,
    private userPermissions: UserPermissionsService,
  ) {}

  ngOnInit() {
    void this.load();
    this.loadHealth();
    this.cashouts.summary().subscribe({
      next: (s) => (this.wipayServerEnabled = s.enabled),
      error: () => (this.wipayServerEnabled = undefined),
    });
  }

  async load() {
    this.loading = true;
    this.error = '';
    try {
      this.methods = await firstValueFrom(this.api.list());
    } catch (err: any) {
      this.error =
        err?.status === 404
          ? 'A API ainda não tem esta funcionalidade (atualize o servidor).'
          : 'Não foi possível carregar os métodos de pagamento.';
    } finally {
      this.loading = false;
    }
  }

  loadHealth() {
    this.api.onlineHealth().subscribe({ next: (h) => (this.health = h), error: () => (this.health = undefined) });
  }

  get paused() {
    return !!this.health?.pausedUntil && new Date(this.health.pausedUntil).getTime() > Date.now();
  }

  async resetHealth() {
    this.resetting = true;
    this.resetError = '';
    try {
      this.health = await firstValueFrom(this.api.resetOnlineHealth());
    } catch {
      this.resetError = 'Não foi possível reativar. Tente novamente.';
    } finally {
      this.resetting = false;
    }
  }

  trackById = (_: number, m: AdminPaymentMethod) => m.id;

  isWipay(m: AdminPaymentMethod) {
    return (m.name || '').toLowerCase() === WIPAY_METHOD_NAME;
  }

  label(m: AdminPaymentMethod) {
    return this.isWipay(m) ? 'Pagamento online (WiPay)' : m.name;
  }

  isSaving(m: AdminPaymentMethod, channel: PaymentChannel) {
    return this.saving.has(`${m.id}:${channel}`);
  }

  get activeWeb() {
    return this.methods.filter((m) => m.enabledWeb && (!this.isWipay(m) || (this.wipayServerEnabled !== false && !this.paused))).length;
  }

  get activeApp() {
    return this.methods.filter((m) => m.enabledApp && !this.isWipay(m)).length;
  }

  async toggle(m: AdminPaymentMethod, channel: PaymentChannel, value: boolean) {
    const key = `${m.id}:${channel}`;
    const previous = m[channel];
    m[channel] = value; // otimista
    this.saving.add(key);
    delete this.rowError[m.id];
    try {
      const saved = await firstValueFrom(this.api.setStatus(m.id, { [channel]: value }));
      m.enabledWeb = saved.enabledWeb;
      m.enabledApp = saved.enabledApp;
    } catch (err: any) {
      m[channel] = previous;
      this.rowError[m.id] =
        err?.status === 401 || err?.status === 403
          ? 'Sem permissão para alterar.'
          : 'Não foi possível gravar. Tente novamente.';
    } finally {
      this.saving.delete(key);
    }
  }

  startEdit(m: AdminPaymentMethod) {
    this.editingId = m.id;
    this.editError = '';
    this.editForm = { name: m.name, description: m.description || '', price: String(m.price ?? 0) };
  }

  async saveEdit(m: AdminPaymentMethod) {
    const body = this.validate(this.editForm);
    if (typeof body === 'string') {
      this.editError = body;
      return;
    }
    this.editSaving = true;
    this.editError = '';
    try {
      const saved = await firstValueFrom(this.api.update(m.id, body));
      Object.assign(m, saved);
      this.editingId = null;
    } catch {
      this.editError = 'Não foi possível gravar. Tente novamente.';
    } finally {
      this.editSaving = false;
    }
  }

  async saveNew() {
    const body = this.validate(this.addForm);
    if (typeof body === 'string') {
      this.addError = body;
      return;
    }
    this.addSaving = true;
    this.addError = '';
    try {
      await firstValueFrom(this.api.create(body));
      this.adding = false;
      this.addForm = { name: '', description: '', price: '0' };
      await this.load();
    } catch {
      this.addError = 'Não foi possível criar o método. Tente novamente.';
    } finally {
      this.addSaving = false;
    }
  }

  private validate(f: MethodForm): { name: string; description: string; price: number } | string {
    const name = f.name.trim();
    if (!name) return 'Indique o nome.';
    const price = Number(String(f.price).replace(',', '.'));
    if (!Number.isFinite(price) || price < 0) return 'Taxa inválida: use um número igual ou maior que zero.';
    return { name, description: f.description.trim(), price };
  }
}
