import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import CartaoArtigo from '@/components/CartaoArtigo';
import { buscarArtigo, listarArtigos, SITE, SITE_PRINCIPAL } from '@/lib/api';
import { formatarData, resumoDoCorpo, contarPalavras } from '@/lib/formato';

/**
 * Página do artigo.
 *
 * Pré-gerada para os artigos que existem no build e revalidada por tag quando
 * a API publica. Artigos criados depois entram sozinhos: `dynamicParams`
 * (padrão true) renderiza sob demanda na primeira visita e cacheia dali em
 * diante. É isto que dá o "tempo real".
 */

export async function generateStaticParams() {
  const artigos = await listarArtigos();
  return artigos.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const { slug } = await params;
  const artigo = await buscarArtigo(slug);
  if (!artigo) return { title: 'Artigo não encontrado' };

  const descricao = artigo.seo?.descricao || artigo.resumo || resumoDoCorpo(artigo.corpo);
  const url = `${SITE}/${artigo.slug}`;

  return {
    title: artigo.seo?.titulo || artigo.titulo,
    description: descricao,
    alternates: { canonical: url },
    robots: artigo.seo?.noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      type: 'article',
      url,
      title: artigo.titulo,
      description: descricao,
      publishedTime: artigo.publicadoEm,
      modifiedTime: artigo.atualizadoEm,
      section: artigo.categoria,
      images: artigo.capa ? [{ url: artigo.capa.url }] : undefined,
    },
  };
}

export default async function PaginaArtigo(
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const artigo = await buscarArtigo(slug);
  if (!artigo) notFound();

  const todos = await listarArtigos();
  const mesmaCategoria = todos.filter(
    (a) => a.slug !== artigo.slug && a.categoriaSlug === artigo.categoriaSlug
  );
  const outros = todos.filter(
    (a) => a.slug !== artigo.slug && a.categoriaSlug !== artigo.categoriaSlug
  );
  const relacionados = [...mesmaCategoria, ...outros].slice(0, 3);

  const url = `${SITE}/${artigo.slug}`;
  const descricao = artigo.seo?.descricao || artigo.resumo || resumoDoCorpo(artigo.corpo);
  const imagemDoPost = artigo.capaInterna ?? artigo.capa;

  const blogPosting = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    headline: artigo.titulo,
    description: descricao,
    articleSection: artigo.categoria,
    inLanguage: 'pt-BR',
    datePublished: artigo.publicadoEm,
    dateModified: artigo.atualizadoEm,
    wordCount: contarPalavras(artigo.corpo),
    author: { '@type': 'Organization', name: artigo.autor, url: SITE_PRINCIPAL },
    publisher: { '@id': `${SITE_PRINCIPAL}/#organization` },
    isPartOf: { '@id': `${SITE}/#blog` },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    ...(artigo.capa ? { image: artigo.capa.url } : {}),
  };

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Predialnet', item: SITE_PRINCIPAL },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: SITE },
      { '@type': 'ListItem', position: 3, name: artigo.categoria, item: `${SITE}/categoria/${artigo.categoriaSlug}` },
      { '@type': 'ListItem', position: 4, name: artigo.titulo, item: url },
    ],
  };

  return (
    <div className="px-6 sm:px-[8%] md:px-[12%] pt-8 pb-14 font-sans bg-chapa text-tinta">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(blogPosting) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />

      <nav aria-label="Você está em" className="text-xs font-light text-tinta-fraca mb-6 flex flex-wrap gap-1.5">
        <a href={SITE_PRINCIPAL} className="hover:text-marca transition-colors">Predialnet</a>
        <span aria-hidden="true">/</span>
        <Link href="/" className="hover:text-marca transition-colors">Blog</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/categoria/${artigo.categoriaSlug}`} className="hover:text-marca transition-colors">
          {artigo.categoria}
        </Link>
      </nav>

      {/* 680px ≈ 72 caracteres nesta fonte: dentro da faixa confortável de
          leitura, e agora é a MESMA borda para título, capa, texto e rodapé. */}
      <article className="max-w-[680px] mx-auto">
        <header className="mb-6">
          <Link
            href={`/categoria/${artigo.categoriaSlug}`}
            className="inline-block text-[10px] uppercase tracking-widest font-semibold text-marca bg-[#f7e7e7] rounded-full px-3 py-1 mb-4 hover:bg-[#f0d5d5] transition-colors"
          >
            {artigo.categoria}
          </Link>

          <h1 className="text-[1.75rem] md:text-4xl leading-tight tracking-[-0.02em] font-light mb-4">
            {artigo.titulo}
          </h1>

          <p className="flex flex-wrap items-center gap-2 text-sm text-tinta-fraca">
            <span>{artigo.autor}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={artigo.publicadoEm}>{formatarData(artigo.publicadoEm)}</time>
            <span aria-hidden="true">·</span>
            <span>{artigo.tempoLeitura} min de leitura</span>
          </p>
        </header>

        {/* Imagem da página do post: arquivo próprio, exibido no tamanho
            original. Sem ela, cai na capa — que é a imagem do card. */}
        {imagemDoPost && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imagemDoPost.url}
            alt={imagemDoPost.alt ?? ''}
            width={imagemDoPost.largura ?? 1200}
            height={imagemDoPost.altura ?? 675}
            fetchPriority="high"
            decoding="async"
            className="w-full rounded mb-8 border border-borda"
          />
        )}

        {/* O HTML vem sanitizado pela API — ver API-BLOG.md §2.3 */}
        <div className="corpo-artigo" dangerouslySetInnerHTML={{ __html: artigo.corpo }} />

        <footer className="mt-10 pt-6 border-t border-borda">
          <p className="text-sm font-light text-tinta-suave mb-4">
            A Predialnet é provedora de internet por fibra óptica em Niterói, São Gonçalo,
            Itaboraí e Rio de Janeiro, no mercado desde 1998.
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href={`${SITE_PRINCIPAL}/#Plans`}
              className="inline-block py-3 px-6 rounded-sm text-xs text-white bg-marca hover:opacity-80 transition-opacity"
            >
              Ver planos de internet
            </a>
            <Link
              href="/"
              className="inline-block py-3 px-6 rounded-sm text-xs border border-borda bg-white text-tinta hover:border-marca hover:text-marca transition-colors"
            >
              Voltar ao blog
            </Link>
          </div>
        </footer>
      </article>

      {relacionados.length > 0 && (
        <section className="mt-14 max-w-[1100px] mx-auto" aria-labelledby="rel-titulo">
          <h2 id="rel-titulo" className="text-[1.4rem] md:text-2xl leading-8 mb-5 font-light tracking-[-0.01em]">
            Continue lendo
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {relacionados.map((a) => (
              <CartaoArtigo key={a.slug} artigo={a} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
