import { Component, OnInit } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { PendingProduct, ProductApprovalService } from './product-approval.service';

/** Modal "Por aprovar": lista, seleção em massa, aprovar ou rejeitar com motivo. */
@Component({
  selector: 'app-product-approval-dialog',
  templateUrl: './product-approval-dialog.component.html',
  styleUrls: ['./product-approval-dialog.component.scss'],
})
export class ProductApprovalDialogComponent implements OnInit {
  tab: 'pending' | 'rejected' = 'pending';
  items: PendingProduct[] = [];
  visibleItems: PendingProduct[] = [];
  selected = new Set<number>();
  loading = true;
  saving = false;
  error = '';
  search = '';
  rejecting = false;
  reason = '';
  changed = false;

  constructor(
    public api: ProductApprovalService,
    private ref: MatDialogRef<ProductApprovalDialogComponent, boolean>,
    private snack: MatSnackBar,
  ) {}

  ngOnInit() {
    this.load();
  }

  load() {
    this.loading = true;
    this.error = '';
    this.selected.clear();
    this.rejecting = false;
    this.api.list(this.tab).subscribe({
      next: (r) => {
        this.items = r;
        this.loading = false;
        this.applySearch();
      },
      error: () => {
        this.loading = false;
        this.error = 'Não foi possível carregar os produtos.';
      },
    });
  }

  setTab(t: 'pending' | 'rejected') {
    this.tab = t;
    this.load();
  }

  applySearch() {
    const q = this.search.trim().toLowerCase();
    this.visibleItems = q ? this.items.filter((p) => `${p.name} ${p.shop?.name || ''} ${p.id}`.toLowerCase().includes(q)) : this.items;
  }

  get allSelected() {
    return this.visibleItems.length > 0 && this.visibleItems.every((p) => this.selected.has(p.id));
  }

  get someSelected() {
    return this.visibleItems.some((p) => this.selected.has(p.id)) && !this.allSelected;
  }

  toggleAll(on: boolean) {
    this.visibleItems.forEach((p) => (on ? this.selected.add(p.id) : this.selected.delete(p.id)));
  }

  toggle(p: PendingProduct) {
    this.selected.has(p.id) ? this.selected.delete(p.id) : this.selected.add(p.id);
  }

  approve() {
    const ids = [...this.selected];
    if (!ids.length) return;
    this.saving = true;
    this.api.approve(ids).subscribe({
      next: (r) => this.done(`${r.updated} ${r.updated === 1 ? 'produto aprovado' : 'produtos aprovados'}. Já aparecem no website e nas apps.`),
      error: () => this.fail(),
    });
  }

  reject() {
    const ids = [...this.selected];
    const why = this.reason.trim();
    if (!ids.length || !why) return;
    this.saving = true;
    this.api.reject(ids, why).subscribe({
      next: (r) => this.done(`${r.updated} ${r.updated === 1 ? 'produto rejeitado' : 'produtos rejeitados'}.`),
      error: () => this.fail(),
    });
  }

  private done(msg: string) {
    this.saving = false;
    this.changed = true;
    this.reason = '';
    this.snack.open(msg, '', { duration: 3500 });
    this.load();
  }

  private fail() {
    this.saving = false;
    this.error = 'A operação falhou. Tenta de novo.';
  }

  close() {
    this.ref.close(this.changed);
  }

  trackId = (_: number, p: PendingProduct) => p.id;
}
