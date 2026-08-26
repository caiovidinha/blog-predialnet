/**
 * O painel é ferramenta de trabalho, não página do blog: sai do cabeçalho e
 * do rodapé para ganhar a tela inteira.
 */
export default function LayoutPainel({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-chapa">{children}</div>;
}
