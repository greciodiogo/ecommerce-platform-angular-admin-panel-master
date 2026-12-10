import { Component } from '@angular/core';
import { ImportOrder, ImportPreview, ImportResult, ImportRow, OrderImportService } from '../../services/order-import.service';

type Step = 'upload' | 'preview' | 'done';

@Component({
  selector: 'app-order-import',
  templateUrl: './order-import.component.html',
  styleUrls: ['./order-import.component.scss'],
})
export class OrderImportComponent {
  step: Step = 'upload';
  fileName = '';
  rows: ImportRow[] = [];
  preview: ImportPreview | null = null;
  result: ImportResult | null = null;
  busy = false;
  downloading = false;
  error = '';
  onlyErrors = false;

  constructor(private importer: OrderImportService) {}

  get visibleOrders(): ImportOrder[] {
    const list = this.preview?.orders ?? [];
    return this.onlyErrors ? list.filter((o) => !this.isValid(o)) : list;
  }

  isValid(o: ImportOrder) {
    return !o.errors.length && o.items.every((i) => !i.errors.length);
  }

  async downloadTemplate() {
    this.downloading = true;
    this.error = '';
    try {
      await this.importer.downloadTemplate();
    } catch (e: any) {
      this.error = e?.status === 401 || e?.status === 403
        ? 'Sem permissão: a importação é só para administradores e gestores.'
        : 'Não foi possível gerar o template. Tente novamente.';
    } finally {
      this.downloading = false;
    }
  }

  /** Ficheiro vindo da dropzone. */
  onDropFiles(files: File[]) {
    if (files[0]) this.handleFile(files[0]);
  }

  async onFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    await this.handleFile(file);
  }

  private async handleFile(file: File) {
    this.error = '';
    this.fileName = file.name;
    this.busy = true;
    try {
      this.rows = await this.importer.readFile(file);
      this.validate();
    } catch (e: any) {
      this.busy = false;
      this.error = e?.message || 'Não foi possível ler o ficheiro.';
    }
  }

  /** O servidor recalcula tudo (stock do ficheiro inteiro, totais) sempre que as linhas mudam */
  validate() {
    this.busy = true;
    this.importer.preview(this.rows).subscribe({
      next: (p) => {
        this.preview = p;
        this.step = 'preview';
        this.busy = false;
      },
      error: (e) => {
        this.busy = false;
        this.error = e?.status === 400
          ? 'O ficheiro tem dados num formato inesperado. Use o template.'
          : 'Não foi possível validar o ficheiro. Tente novamente.';
      },
    });
  }

  removeRow(row: number) {
    this.rows = this.rows.filter((r) => r.row !== row);
    this.afterRemoval();
  }

  removeOrder(o: ImportOrder) {
    this.rows = this.rows.filter((r) => !o.rows.includes(r.row));
    this.afterRemoval();
  }

  removeInvalid() {
    const bad = new Set((this.preview?.orders ?? []).filter((o) => !this.isValid(o)).flatMap((o) => o.rows));
    this.rows = this.rows.filter((r) => !bad.has(r.row));
    this.afterRemoval();
  }

  private afterRemoval() {
    if (!this.rows.length) {
      this.reset();
      return;
    }
    this.validate();
  }

  confirm() {
    if (!this.preview || this.preview.summary.invalid > 0) return;
    this.busy = true;
    this.error = '';
    this.importer.import(this.rows).subscribe({
      next: (res) => {
        this.result = res;
        this.step = 'done';
        this.busy = false;
      },
      error: (e) => {
        this.busy = false;
        if (e?.status === 422 && e.error?.preview) {
          this.preview = e.error.preview;
          this.error = 'Os dados mudaram entretanto (ex.: stock). Reveja as linhas assinaladas.';
        } else {
          this.error = 'A importação falhou. Nenhuma encomenda foi criada; tente novamente.';
        }
      },
    });
  }

  reset() {
    this.step = 'upload';
    this.rows = [];
    this.preview = null;
    this.result = null;
    this.fileName = '';
    this.onlyErrors = false;
  }

  rowOf(o: ImportOrder, row: number): ImportRow | undefined {
    return this.rows.find((r) => r.row === row);
  }
}
