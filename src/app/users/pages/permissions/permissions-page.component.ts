import { UserPermissionsService } from '../../../core/permissions/user-permissions.service';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Store } from '@ngrx/store';
import { selectUser } from '../../../core/auth/store';

interface CatalogEntry {
  key: string;
  area: string;
  label: string;
  tech: string;
  defaultRoles: string[];
  superAdminOnly?: boolean;
}

interface Profile {
  id: number;
  key: string;
  name: string;
  baseRole: string;
  builtin: boolean;
  permissions: string[];
  users: number;
}
interface UserRow {
  id: number;
  email: string;
  firstName?: string;
  lastName?: string;
  role: string;
}

const BASE_ROLES = [
  { value: 'admin', label: 'Administrador' },
  { value: 'manager', label: 'Gestor' },
  { value: 'sales', label: 'Lojista' },
  { value: 'shoper', label: 'Estafeta' },
  { value: 'customer', label: 'Cliente' },
];
const ROLE_LABEL: Record<string, string> = { disabled: 'Desativado' };

/**
 * "Perfis e permissões": grelha perfis × permissões editável sem deploy, criação de perfis novos
 * e exceções por utilizador (dar ou tirar uma permissão a uma pessoa sem mudar o perfil todo).
 */
@Component({
  selector: 'app-permissions-page',
  templateUrl: './permissions-page.component.html',
  styleUrls: ['./permissions-page.component.scss'],
})
export class PermissionsPageComponent implements OnInit {
  readonly baseRoles = BASE_ROLES;
  tab: 'perfis' | 'utilizadores' = 'perfis';
  loading = true;
  error = '';
  mode = '';
  catalog: CatalogEntry[] = [];
  areas: { area: string; items: CatalogEntry[] }[] = [];
  profiles: Profile[] = [];
  /** profileId → conjunto editado */
  edit: Record<number, Set<string>> = {};
  dirty = new Set<number>();
  saving = false;
  filter = '';
  /** áreas abertas na grelha (fechadas por omissão; ao filtrar abrem todas) */
  open = new Set<string>();
  newName = '';
  newBase = 'manager';

  // exceções por utilizador
  users: UserRow[] = [];
  userQuery = '';
  selectedUser: UserRow | null = null;
  userProfileId: number | null = null;
  userOverrides = new Map<string, boolean>();
  userEffective = new Set<string>();
  userSaving = false;

  private api = `${environment.apiUrl}/permissions`;
  constructor(private http: HttpClient, private snack: MatSnackBar, private dialog: MatDialog, private store: Store, private userPermissions: UserPermissionsService) {
    this.store.select(selectUser).subscribe((u) => (this.isSuper = !!(u as { superAdmin?: boolean } | null)?.superAdmin));
  }

  /** só o super admin vê e muda os bloqueios */
  isSuper = false;

  async toggleLock(c: CatalogEntry) {
    const locked = !c.superAdminOnly;
    try {
      await this.setLock(c, locked);
      this.snack.open(locked ? 'Agora só o super admin' : 'Aberto: ninguém tem acesso até marcares os perfis', '', { duration: 3500 });
    } catch {
      this.snack.open('Não foi possível mudar o bloqueio', '', { duration: 3500 });
    }
  }

  anyLocked(items: CatalogEntry[]): boolean {
    return items.some((c) => c.superAdminOnly);
  }

  /** Cadeado da área inteira: se houver alguma linha fechada abre todas; senão fecha todas */
  async toggleAreaLock(items: CatalogEntry[]) {
    const locked = !this.anyLocked(items);
    this.saving = true;
    try {
      for (const c of items) if (!!c.superAdminOnly !== locked) await this.setLock(c, locked);
      this.snack.open(locked ? 'Área reservada ao super admin' : 'Área aberta: ninguém tem acesso até marcares os perfis', '', { duration: 3500 });
    } catch {
      this.snack.open('Não foi possível mudar o bloqueio de toda a área', '', { duration: 3500 });
    }
    this.saving = false;
    this.userPermissions.refresh();
  }

  private async setLock(c: CatalogEntry, locked: boolean) {
    await firstValueFrom(this.http.put(`${this.api}/locks`, { permission: c.key, locked }, { withCredentials: true }));
    c.superAdminOnly = locked;
    // ao abrir, a API tira a permissão a todos os perfis: a grelha começa vazia
    if (!locked) {
      for (const p of this.profiles) {
        p.permissions = p.permissions.filter((k) => k !== c.key);
        this.edit[p.id]?.delete(c.key);
      }
    }
  }

  async ngOnInit() {
    await this.load();
  }

  async load() {
    this.loading = true;
    this.error = '';
    try {
      const opts = { withCredentials: true };
      const [catalog, profiles, me] = await Promise.all([
        firstValueFrom(this.http.get<CatalogEntry[]>(`${this.api}/catalog`, opts)),
        firstValueFrom(this.http.get<Profile[]>(`${this.api}/profiles`, opts)),
        firstValueFrom(this.http.get<{ mode: string }>(`${this.api}/me`, opts)),
      ]);
      this.mode = me.mode;
      this.catalog = catalog;
      this.profiles = profiles.filter((p) => p.key !== 'disabled');
      this.edit = {};
      this.profiles.forEach((p) => (this.edit[p.id] = new Set(p.permissions)));
      this.dirty.clear();
      this.groupAreas();
    } catch {
      this.error = 'Não foi possível carregar os perfis e permissões.';
    }
    this.loading = false;
  }

  groupAreas() {
    const q = this.filter.trim().toLowerCase();
    const map = new Map<string, CatalogEntry[]>();
    for (const c of this.catalog) {
      if (q && !`${c.area} ${c.label} ${c.tech} ${c.key}`.toLowerCase().includes(q)) continue;
      if (!map.has(c.area)) map.set(c.area, []);
      map.get(c.area)!.push(c);
    }
    this.areas = [...map.entries()].map(([area, items]) => ({ area, items }));
  }

  isOpen(area: string) {
    return !!this.filter.trim() || this.open.has(area);
  }

  toggleOpen(area: string) {
    this.open.has(area) ? this.open.delete(area) : this.open.add(area);
  }

  has(p: Profile, key: string) {
    return this.edit[p.id]?.has(key);
  }

  toggle(p: Profile, key: string) {
    const s = this.edit[p.id];
    s.has(key) ? s.delete(key) : s.add(key);
    this.dirty.add(p.id);
  }

  toggleArea(p: Profile, items: CatalogEntry[]) {
    items = items.filter((i) => !i.superAdminOnly);
    const s = this.edit[p.id];
    const all = items.every((i) => s.has(i.key));
    items.forEach((i) => (all ? s.delete(i.key) : s.add(i.key)));
    this.dirty.add(p.id);
  }

  allSuper(items: CatalogEntry[]) {
    return items.every((i) => i.superAdminOnly);
  }

  areaState(p: Profile, items: CatalogEntry[]): 'all' | 'some' | 'none' {
    const n = items.filter((i) => this.edit[p.id]?.has(i.key)).length;
    return n === items.length ? 'all' : n ? 'some' : 'none';
  }

  isDefault(p: Profile, c: CatalogEntry) {
    return p.builtin && c.defaultRoles.includes(p.key);
  }

  async save() {
    this.saving = true;
    try {
      for (const id of this.dirty) {
        await firstValueFrom(
          this.http.put(`${this.api}/profiles/${id}/permissions`, { permissions: [...this.edit[id]] }, { withCredentials: true }),
        );
      }
      this.snack.open('Guardado. Quem estiver com o admin aberto vê a mudança em até 1 minuto, sem sair.', 'OK', { duration: 5000 });
      this.userPermissions.refresh();
      await this.load();
    } catch {
      this.snack.open('Não foi possível guardar', '', { duration: 3500 });
    }
    this.saving = false;
  }

  discard() {
    this.profiles.forEach((p) => (this.edit[p.id] = new Set(p.permissions)));
    this.dirty.clear();
  }

  async createProfile() {
    if (!this.newName.trim()) return;
    try {
      await firstValueFrom(
        this.http.post(`${this.api}/profiles`, { name: this.newName.trim(), baseRole: this.newBase }, { withCredentials: true }),
      );
      this.newName = '';
      this.snack.open('Perfil criado (com as permissões do perfil de base)', '', { duration: 3000 });
      await this.load();
    } catch {
      this.snack.open('Não foi possível criar o perfil', '', { duration: 3500 });
    }
  }

  deleteProfile(p: Profile) {
    if (p.builtin) return;
    this.dialog
      .open(ConfirmDialogComponent, {
        data: {
          title: 'Apagar perfil',
          message: `Apagar o perfil «${p.name}»? ${p.users} pessoa(s) voltam ao perfil de base (${this.baseLabel(p.baseRole)}).`,
          confirmButton: 'Apagar',
        },
      })
      .afterClosed()
      .subscribe((ok) => ok && this.doDeleteProfile(p));
  }

  private async doDeleteProfile(p: Profile) {
    try {
      await firstValueFrom(this.http.delete(`${this.api}/profiles/${p.id}`, { withCredentials: true }));
      this.snack.open(`Perfil «${p.name}» apagado`, '', { duration: 2500 });
      await this.load();
    } catch {
      this.snack.open('Não foi possível apagar', '', { duration: 3500 });
    }
  }

  baseLabel(role: string) {
    return BASE_ROLES.find((b) => b.value === role)?.label || ROLE_LABEL[role] || role;
  }

  // ---- exceções por utilizador ----
  async openUsersTab() {
    this.tab = 'utilizadores';
    if (this.users.length) return;
    // a equipa (sem clientes), num só pedido
    const list = await firstValueFrom(
      this.http.get<UserRow[]>(`${environment.apiUrl}/users?role=exclude-customers`, { withCredentials: true }),
    ).catch(() => [] as UserRow[]);
    this.users = list.filter((u) => u.role !== 'customer').sort((a, b) => (a.email || '').localeCompare(b.email || ''));
  }

  get filteredUsers(): UserRow[] {
    const q = this.userQuery.trim().toLowerCase();
    return this.users
      .filter((u) => !q || `${u.email} ${u.firstName || ''} ${u.lastName || ''}`.toLowerCase().includes(q))
      .slice(0, 30);
  }

  async selectUser(u: UserRow) {
    this.selectedUser = u;
    const r = await firstValueFrom(
      this.http.get<{ profileId: number | null; overrides: { permission: string; allowed: boolean }[]; effective: string[]; role: string }>(
        `${this.api}/users/${u.id}`,
        { withCredentials: true },
      ),
    );
    this.userProfileId = r.profileId ?? this.profiles.find((p) => p.builtin && p.key === r.role)?.id ?? null;
    this.userOverrides = new Map(r.overrides.map((o) => [o.permission, o.allowed]));
    this.userEffective = new Set(r.effective);
  }

  userFilter = '';
  onlyExceptions = false;

  get userAreas(): { area: string; items: CatalogEntry[] }[] {
    const q = this.userFilter.trim().toLowerCase();
    const map = new Map<string, CatalogEntry[]>();
    for (const c of this.catalog) {
      if (q && !`${c.area} ${c.label} ${c.tech}`.toLowerCase().includes(q)) continue;
      if (this.onlyExceptions && !this.userOverrides.has(c.key)) continue;
      if (!map.has(c.area)) map.set(c.area, []);
      map.get(c.area)!.push(c);
    }
    return [...map.entries()].map(([area, items]) => ({ area, items }));
  }

  isUserOpen(area: string) {
    return !!this.userFilter.trim() || this.onlyExceptions || this.open.has(area);
  }

  areaExceptions(items: CatalogEntry[]) {
    return items.filter((i) => this.userOverrides.has(i.key)).length;
  }

  profileAllows(key: string): boolean {
    const p = this.profiles.find((x) => x.id === this.userProfileId);
    return !!p && p.permissions.includes(key);
  }

  overrideOf(key: string): 'perfil' | 'dar' | 'tirar' {
    const o = this.userOverrides.get(key);
    return o === undefined ? 'perfil' : o ? 'dar' : 'tirar';
  }

  setOverride(key: string, v: 'perfil' | 'dar' | 'tirar') {
    if (v === 'perfil') this.userOverrides.delete(key);
    else this.userOverrides.set(key, v === 'dar');
  }

  async saveUser() {
    if (!this.selectedUser) return;
    this.userSaving = true;
    try {
      await firstValueFrom(
        this.http.put(
          `${this.api}/users/${this.selectedUser.id}`,
          {
            profileId: this.userProfileId,
            overrides: [...this.userOverrides.entries()].map(([permission, allowed]) => ({ permission, allowed })),
          },
          { withCredentials: true },
        ),
      );
      this.snack.open('Utilizador atualizado', '', { duration: 2500 });
      await this.selectUser(this.selectedUser);
    } catch {
      this.snack.open('Não foi possível guardar', '', { duration: 3500 });
    }
    this.userSaving = false;
    this.userPermissions.refresh();
  }
}
