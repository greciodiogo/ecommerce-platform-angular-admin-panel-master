import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Store } from '@ngrx/store';
import { Subscription } from 'rxjs';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { selectSettingsListTransformed, SettingsActions } from '../../store';

interface Meta {
  label: string;
  hint: string;
  group: string;
  warn?: string;
}

/** Nomes e explicações em português (o nome técnico fica na BD). */
const META: Record<string, Meta> = {
  Currency: { label: 'Moeda', hint: 'Moeda de todos os preços.', group: 'Loja', warn: 'Mudar a moeda muda o formato dos preços em todo o admin.' },
  Countries: { label: 'Países de entrega', hint: 'Para onde se pode entregar.', group: 'Loja' },
  'Convert images to JPEG': { label: 'Converter imagens para JPEG', hint: 'Fotos enviadas são guardadas em JPEG (ficam mais leves).', group: 'Imagens' },
  'Thumbnail size': { label: 'Tamanho das miniaturas', hint: 'Em píxeis. Usado nas listas do website, das apps e do admin.', group: 'Imagens' },
  'Product ratings': { label: 'Avaliações de produtos', hint: 'Os clientes podem avaliar produtos.', group: 'Avaliações' },
  'Product rating photos': { label: 'Fotos nas avaliações', hint: 'Os clientes podem juntar fotos às avaliações.', group: 'Avaliações' },
  splash_enabled: { label: 'Splash animado ativo', hint: 'Mostra a animação ao abrir a app.', group: 'Splash da app' },
  splash_color: { label: 'Cor de fundo do splash', hint: 'Cor do ecrã de abertura da app.', group: 'Splash da app' },
  splash_version: { label: 'Versão do splash', hint: 'Mudar obriga a app a descarregar a animação de novo.', group: 'Splash da app' },
  splash_animation_url: { label: 'Animação (Lottie)', hint: 'Endereço do ficheiro da animação.', group: 'Splash da app' },
  splash_audio_url: { label: 'Áudio da animação', hint: 'Endereço do som da abertura.', group: 'Splash da app' },
  Comissão: {
    label: 'Comissão (%)',
    hint: 'Margem somada ao preço do lojista.',
    group: 'Personalizadas',
    warn: 'Só o encontrarCore usa este valor. O Nest (admin e website) usa 10% fixo: mudar aqui não muda os preços que já se calculam lá.',
  },
};

const GROUP_ORDER = ['Loja', 'Imagens', 'Avaliações', 'Splash da app', 'Outras', 'Personalizadas'];

@Component({
  selector: 'app-settings',
  templateUrl: './settings.component.html',
  styleUrls: ['./settings.component.scss'],
})
export class SettingsComponent implements OnInit, OnDestroy {
  settings: any[] = [];
  draft: Record<number, any> = {};
  original: Record<number, any> = {};
  saving = false;
  /** Calculado só quando a lista muda: um getter criava arrays novos a cada ciclo e o *ngFor
   *  recriava tudo (incl. o seletor com ~250 países) sem parar, o que travava o navegador. */
  groups: { name: string; items: any[] }[] = [];
  private sub?: Subscription;

  constructor(private store: Store, private dialog: MatDialog, private snackBar: MatSnackBar) {}

  ngOnInit() {
    this.sub = this.store.select(selectSettingsListTransformed).subscribe((list) => {
      this.settings = list || [];
      this.settings.forEach((s) => {
        const v = Array.isArray(s.value) ? [...s.value] : s.value;
        if (!(s.id in this.draft) || this.same(this.draft[s.id], this.original[s.id])) this.draft[s.id] = v;
        this.original[s.id] = v;
      });
      this.groups = this.buildGroups();
    });
    this.store.dispatch(SettingsActions.loadSettings());
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  meta(s: any): Meta {
    return META[s.name] ?? { label: s.name, hint: s.description || '', group: s.builtin ? 'Outras' : 'Personalizadas' };
  }

  private buildGroups() {
    const by = new Map<string, any[]>();
    this.settings.forEach((s) => {
      const g = this.meta(s).group;
      by.set(g, [...(by.get(g) || []), s]);
    });
    return GROUP_ORDER.filter((g) => by.has(g)).map((g) => ({ name: g, items: by.get(g)! }));
  }

  trackGroup = (_: number, g: { name: string }) => g.name;
  trackSetting = (_: number, s: any) => s.id;

  private same(a: any, b: any): boolean {
    return JSON.stringify(a) === JSON.stringify(b);
  }

  changed(s: any): boolean {
    return !this.same(this.draft[s.id], this.original[s.id]);
  }

  get dirtyCount(): number {
    return this.settings.filter((s) => this.changed(s)).length;
  }

  isBool(s: any) {
    return s.type === 'boolean' || (s.name === 'splash_enabled' && (s.value === 'true' || s.value === 'false'));
  }

  isColorSetting(s: any) {
    return /color/i.test(s.name);
  }

  isColor(s: any) {
    return /color/i.test(s.name) && /^#[0-9a-f]{3,8}$/i.test(String(this.draft[s.id] ?? ''));
  }

  setBool(s: any, v: boolean) {
    this.draft[s.id] = v ? 'true' : 'false';
  }

  invalid(s: any): boolean {
    const v = this.draft[s.id];
    if (s.type === 'number') return v === '' || v == null || isNaN(Number(v)) || Number(v) < 0;
    if (/color/i.test(s.name)) return !/^#[0-9a-f]{6}$/i.test(String(v));
    return false;
  }

  discard() {
    this.settings.forEach((s) => (this.draft[s.id] = Array.isArray(this.original[s.id]) ? [...this.original[s.id]] : this.original[s.id]));
  }

  /** Grava só o que mudou, quando se carrega em Guardar (antes gravava a cada tecla). */
  save() {
    const changed = this.settings.filter((s) => this.changed(s));
    if (!changed.length || changed.some((s) => this.invalid(s))) return;
    changed.forEach((s) => {
      const v = this.draft[s.id];
      this.store.dispatch(SettingsActions.updateSetting({ settingId: s.id, data: { value: Array.isArray(v) ? v.join(',') : String(v) } }));
      this.original[s.id] = Array.isArray(v) ? [...v] : v;
    });
    this.snackBar.open(`${changed.length} definição(ões) guardada(s)`, '', { duration: 2500 });
  }

  delete(s: any) {
    this.dialog
      .open(ConfirmDialogComponent, { data: { title: 'Eliminar definição', message: `Eliminar «${s.name}»?`, confirmButton: 'Eliminar' } })
      .afterClosed()
      .subscribe((ok) => ok && this.store.dispatch(SettingsActions.deleteSetting({ settingId: s.id })));
  }
}
