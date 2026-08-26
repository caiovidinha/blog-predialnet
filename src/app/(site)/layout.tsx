import Cabecalho from '@/components/Cabecalho';
import Rodape from '@/components/Rodape';

/**
 * Layout das páginas públicas do blog.
 *
 * Está num route group para que o /painel fique de fora: o painel é
 * ferramenta de trabalho e não deve carregar cabeçalho e rodapé do site.
 * O grupo não aparece na URL — /(site)/page.tsx continua servindo em "/".
 */
export default function LayoutSite({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#conteudo" className="sr-only focus:not-sr-only">Pular para o conteúdo</a>
      <Cabecalho />
      <main id="conteudo">{children}</main>
      <Rodape />
    </>
  );
}
