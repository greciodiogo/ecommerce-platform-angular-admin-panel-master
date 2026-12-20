export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmButton?: string;
  /** Pede um texto (ex.: motivo). Com isto o diálogo fecha com `{ text }` em vez de `true`. */
  textLabel?: string;
  textPlaceholder?: string;
  /** Botão de confirmar com estilo de perigo */
  danger?: boolean;
}

export interface ConfirmDialogTextResult {
  text: string;
}
