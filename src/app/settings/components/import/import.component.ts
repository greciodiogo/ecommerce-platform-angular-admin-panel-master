import { Component } from '@angular/core';
import { ImportExportService } from '../../services/import-export.service';

/**
 * Importação de dados (JSON / .tar.gz) — operação de risco.
 * "Limpar antes" apaga todos os dados da loja; por isso fica atrás de uma confirmação escrita.
 */
@Component({
  selector: 'app-import',
  templateUrl: './import.component.html',
  styleUrls: ['./import.component.scss'],
})
export class ImportComponent {
  open = false;
  file?: File;
  clear = false;
  noImport = false;
  confirmText = '';
  loading = false;
  done = false;
  error = '';

  constructor(private importExportService: ImportExportService) {}

  get needsWord() {
    return this.clear;
  }

  get canSubmit() {
    if (this.loading) return false;
    if (!this.file) return false;
    if (this.needsWord && this.confirmText.trim().toUpperCase() !== 'APAGAR') return false;
    return true;
  }

  onFiles(files: File[]) {
    this.file = files[0];
    this.done = false;
  }

  setClear(v: boolean) {
    this.clear = v;
    if (!v) this.noImport = false;
    this.confirmText = '';
  }

  async submit() {
    if (!this.canSubmit) return;
    this.loading = true;
    this.error = '';
    try {
      await this.importExportService.import(this.file!, this.clear, this.noImport);
      this.done = true;
      this.file = undefined;
      this.confirmText = '';
    } catch {
      this.error = 'A importação falhou. Verifica o ficheiro e tenta de novo.';
    } finally {
      this.loading = false;
    }
  }
}
