import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { FormControl, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ShopMargin, ShopMarginService } from './shop-margin.service';

/** Margem de lucro da loja: vazia = usa a margem global. Ao mudar, pergunta se recalcula os produtos existentes. */
@Component({
  selector: 'app-shop-margin',
  templateUrl: './shop-margin.component.html',
  styleUrls: ['./shop-margin.component.scss'],
})
export class ShopMarginComponent implements OnChanges {
  @Input() shopId!: number;
  /** emitido depois de recalcular preços, para recarregar a lista de produtos */
  @Output() pricesChanged = new EventEmitter<void>();

  margin: ShopMargin | null = null;
  loadError = false;
  saving = false;
  /** à espera da escolha "recalcular ou só novos" */
  asking = false;

  pct = new FormControl<number | null>(null, [Validators.min(0), Validators.max(100)]);

  constructor(private api: ShopMarginService, private snackBar: MatSnackBar) {}

  ngOnChanges() {
    if (this.shopId) this.load();
  }

  load() {
    this.loadError = false;
    this.api.get(this.shopId).subscribe({
      next: (m) => this.apply(m),
      error: () => (this.loadError = true),
    });
  }

  private apply(m: ShopMargin) {
    this.margin = m;
    this.asking = false;
    this.pct.reset(m.commissionPct);
  }

  /** valor a gravar: vazio = global */
  private value(): number | null {
    const v = this.pct.value as any;
    return v === null || v === undefined || v === '' ? null : Math.round(Number(v) * 100) / 100;
  }

  get newEffective(): number {
    return this.value() ?? this.margin?.globalPct ?? 0;
  }

  get changesPrices(): boolean {
    return !!this.margin && this.newEffective !== this.margin.effectivePct;
  }

  example(base = 10000): number {
    return Math.round(base * (1 + this.newEffective / 100));
  }

  save() {
    if (!this.margin || this.pct.invalid) {
      this.pct.markAsTouched();
      return;
    }
    // a loja tem produtos e a margem em vigor muda → perguntar
    if (this.margin.products > 0 && this.changesPrices && !this.asking) {
      this.asking = true;
      return;
    }
    this.send(false);
  }

  send(recalculate: boolean) {
    this.saving = true;
    this.api.update(this.shopId, this.value(), recalculate).subscribe({
      next: (m) => {
        this.saving = false;
        this.apply(m);
        const n = m.updatedProducts ?? 0;
        this.snackBar.open(
          recalculate ? `Margem guardada · ${n} ${n === 1 ? 'preço atualizado' : 'preços atualizados'}` : 'Margem guardada · aplica-se a produtos novos ou editados',
          '',
          { duration: 4000 },
        );
        if (recalculate && n > 0) this.pricesChanged.emit();
      },
      error: (e) => {
        this.saving = false;
        this.snackBar.open(e?.status === 403 ? 'Sem permissão para alterar a margem.' : 'Não foi possível guardar a margem.', '', { duration: 4000 });
      },
    });
  }

  recalcExisting() {
    this.send(true);
  }

  discard() {
    if (this.margin) this.apply(this.margin);
  }
}
