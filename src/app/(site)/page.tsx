import CartaoArtigo from '@/components/CartaoArtigo';
import BarraLateral from '@/components/BarraLateral';
import BuscaArtigos from '@/components/BuscaArtigos';
import Link from 'next/link';
import { listarArtigos, listarCategorias, pegarDestaque, maisLidos } from '@/lib/api';

/**
 * Listagem do blog.
 *
 * Renderizada no servidor e cacheada por tag. Quando a API publica, chama
 * /api/revalidate e esta página passa a servir o conteúdo novo na próxima
 * visita — sem rebuild e sem deploy.
 */
export default async function Home() {
  const artigos = await listarArtigos();
  const categorias = await listarCategorias(artigos);
  const destaque = pegarDestaque(artigos);
  const populares = maisLidos(artigos, 5);
  const demais = artigos.filter((a) => a.slug !== destaque?.slug);

  return (
    <div className="px-6 sm:px-[8%] md:px-[12%] pt-10 pb-14 font-sans bg-chapa text-tinta">
      <p className="text-sm font-light text-[#6b6b6b] mb-1">Blog Predialnet</p>
      <h1 className="text-[1.65rem] md:text-3xl leading-8 mb-1 font-light tracking-[-0.01em]">
        Conteúdo pra você aproveitar melhor sua internet
      </h1>
      <p className="text-lg font-light leading-6 mb-6 md:mb-8">
        Dicas práticas, comparativos e explicações sem enrolação
      </p>

      {artigos.length === 0 ? (
        <div className="bg-white border border-borda rounded p-8 max-w-xl">
          <p className="text-sm font-light text-tinta-suave">
            Nenhum artigo publicado no momento. Se você esperava ver conteúdo aqui,
            pode ser indisponibilidade momentânea da API — tente recarregar em alguns
            instantes.
          </p>
        </div>
      ) : (
        <>
          {destaque && (
            <div className="mb-8">
              <CartaoArtigo artigo={destaque} destaque />
            </div>
          )}

          <div className="flex flex-wrap gap-2 mb-6">
            <span className="text-[13px] px-4 py-1.5 rounded-full border border-marca bg-marca text-white">
              Todos
            </span>
            {categorias.map((c) => (
              <Link
                key={c.slug}
                href={`/categoria/${c.slug}`}
                className="text-[13px] px-4 py-1.5 rounded-full border border-borda bg-white text-tinta-suave hover:border-marca hover:text-marca transition-colors"
              >
                {c.nome}
              </Link>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
            <BuscaArtigos artigos={demais} />
            <BarraLateral categorias={categorias} populares={populares} />
          </div>
        </>
      )}
    </div>
  );
}
