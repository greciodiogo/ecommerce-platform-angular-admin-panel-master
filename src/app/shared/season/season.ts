/**
 * Épocas festivas do admin. Ligam e desligam sozinhas pela data (todos os anos),
 * sem precisar de mexer no código. Para pré-visualizar fora da época: ?epoca=natal (ou ?epoca=nenhuma).
 */
export type Season = 'christmas' | null;

export interface SeasonInfo {
  season: Season;
  /** frase curta para o cartão de boas-vindas */
  message: string;
}

/** Natal: 1 de dezembro a 6 de janeiro (Dia de Reis), inclusive. */
function isChristmas(d: Date): boolean {
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return m === 12 || (m === 1 && day <= 6);
}

function christmasMessage(d: Date): string {
  const m = d.getMonth() + 1;
  const day = d.getDate();
  if (m === 12 && (day === 24 || day === 25)) return 'Feliz Natal! Obrigado por fazeres parte da equipa Encontrar.';
  if ((m === 12 && day === 31) || m === 1) return 'Feliz Ano Novo! Que este ano traga muitas encomendas.';
  return 'Boas festas! Uma época cheia de encomendas para todos.';
}

function previewOverride(): string | null {
  try {
    return new URLSearchParams(window.location.search).get('epoca');
  } catch {
    return null;
  }
}

export function currentSeason(now: Date = new Date()): SeasonInfo {
  const forced = previewOverride();
  if (forced === 'nenhuma') return { season: null, message: '' };
  if (forced === 'natal' || isChristmas(now)) {
    return { season: 'christmas', message: christmasMessage(isChristmas(now) ? now : new Date(now.getFullYear(), 11, 10)) };
  }
  return { season: null, message: '' };
}
