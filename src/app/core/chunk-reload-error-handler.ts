import { ErrorHandler, Injectable } from '@angular/core';

const RELOAD_FLAG = 'chunk-reload-at';
/** Não recarrega em ciclo: no máximo uma vez por minuto */
const MIN_INTERVAL_MS = 60_000;

/**
 * Depois de um deploy, um separador aberto ainda tem o main.js antigo e pede chunks que já não existem
 * (o servidor devolve o index.html → "ChunkLoadError" / MIME text/html). Recarregar a página resolve.
 */
@Injectable()
export class ChunkReloadErrorHandler extends ErrorHandler {
  override handleError(error: unknown): void {
    const message = String((error as any)?.message ?? error ?? '');
    if (/ChunkLoadError|Loading chunk [\w-]+ failed|Failed to fetch dynamically imported module/i.test(message)) {
      let last = 0;
      try {
        last = Number(sessionStorage.getItem(RELOAD_FLAG) || 0);
      } catch {
        last = 0;
      }
      if (Date.now() - last > MIN_INTERVAL_MS) {
        try {
          sessionStorage.setItem(RELOAD_FLAG, String(Date.now()));
        } catch {
          // sem sessionStorage: recarrega na mesma (o intervalo evita ciclos só quando há storage)
        }
        window.location.reload();
        return;
      }
    }
    super.handleError(error);
  }
}
