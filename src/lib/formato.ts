/** Formatação compartilhada entre servidor e cliente. */

export function formatarData(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'America/Sao_Paulo',
    })
      .format(new Date(iso))
      .replace('.', '');
  } catch {
    return '';
  }
}

/** Texto puro do corpo, para meta description quando não há resumo. */
export function resumoDoCorpo(corpo: string, limite = 160): string {
  const texto = corpo.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (texto.length <= limite) return texto;
  return texto.slice(0, texto.lastIndexOf(' ', limite)) + '…';
}

export function contarPalavras(html: string): number {
  return html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
}
