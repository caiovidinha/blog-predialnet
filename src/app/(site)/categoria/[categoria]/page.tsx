import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import CartaoArtigo from '@/components/CartaoArtigo';
import BarraLateral from '@/components/BarraLateral';
import { listarArtigos, listarCategorias, maisLidos, SITE, SITE_PRINCIPAL } from '@/lib/api';

/**
 * Página de categoria.
 *
 * Cada tema com URL, title e description próprios — em vez de uma listagem só
 * disputando todos os assuntos ao mesmo tempo.
 */

export async function generateStaticParams() {
  const artigos = await listarArtigos();
  const categorias = await listarCategorias(artigos);
  return categorias.map((c) => ({ categoria: c.slug }));
}

async function achar(slug: string) {
  const artigos = await listarArtigos();
  const categorias = await listarCategorias(artigos);
  const categoria = categorias.find((c) => c.slug === slug);
  return { categoria, categorias, artigos };
}

export async function generateMetadata(
  { params }: { params: Promise<{ categoria: string }> }
): Promise<Metadata> {
  const { categoria: slug } = await params;
  const { categoria } = await achar(slug);
  if (!categoria) return { title: 'Categoria não encontrada' };

  const descricao =
    categoria.descricao ||
    `Artigos da Predialnet sobre ${categoria.nome.toLowerCase()}: dicas, comparativos e explicações sobre internet fibra óptica.`;

  return {
    title: categoria.nome,
    description: descricao,
    alternates: { canonical: `${SITE}/categoria/${categoria.slug}` },
  };
}

export default async function PaginaCategoria(
  { params }: { params: Promise<{ categoria: string }> }
) {
  const { categoria: slug } = await params;
  const { categoria, categorias, artigos } = await achar(slug);
  if (!categoria) notFound();

  const daCategoria = artigos.filter((a) => a.categoriaSlug === categoria.slug);
  const populares = maisLidos(artigos, 5);

  const descricao =
    categoria.descricao ||
    `Artigos da Predialnet sobre ${categoria.nome.toLowerCase()}: dicas, comparativos e explicações sobre internet fibra óptica.`;

  return (
    <div className="px-6 sm:px-[8%] md:px-[12%] pt-8 pb-14 font-sans bg-chapa text-tinta">
      <nav aria-label="Você está em" className="text-xs font-light text-tinta-fraca mb-6 flex flex-wrap gap-1.5">
        <a href={SITE_PRINCIPAL} className="hover:text-marca transition-colors">Predialnet</a>
        <span aria-hidden="true">/</span>
        <Link href="/" className="hover:text-marca transition-colors">Blog</Link>
        <span aria-hidden="true">/</span>
        <span className="text-tinta">{categoria.nome}</span>
      </nav>

      <p className="text-sm font-light text-[#6b6b6b] mb-1">Blog Predialnet</p>
      <h1 className="text-[1.65rem] md:text-3xl leading-8 mb-2 font-light tracking-[-0.01em]">
        {categoria.nome}
      </h1>
      <p className="text-base font-light leading-6 mb-8 max-w-[62ch] text-tinta-suave">{descricao}</p>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
        <div>
          {daCategoria.length === 0 ? (
            <p className="text-sm font-light text-tinta-suave py-8">
              Ainda não há artigos nesta categoria.
              <Link href="/" className="text-marca underline ml-1">Ver todos os artigos</Link>
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {daCategoria.map((a) => (
                <CartaoArtigo key={a.slug} artigo={a} />
              ))}
            </div>
          )}
        </div>

        <BarraLateral categorias={categorias} populares={populares} categoriaAtual={categoria.slug} />
      </div>
    </div>
  );
}
