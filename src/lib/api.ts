import 'server-only';
import type { Artigo, ArtigoApi, Categoria } from './tipos';
import seed from './seed.json';

/**
 * Acesso à API do blog, do lado do servidor.
 *
 * A diferença central em relação ao site principal (Astro estático): aqui as
 * páginas são renderizadas no servidor com cache por TAG. Quando a API publica
 * um artigo, ela chama /api/revalidate, que invalida a tag — e a próxima
 * visita já recebe o conteúdo novo. Sem rebuild, sem deploy.
 *
 * O `revalidate` por tempo é só a rede de segurança, para o caso de o webhook
 * falhar. Ver API-BLOG.md §6.
 */

export const API = process.env.NEXT_PUBLIC_API_BLOG ?? 'https://appgw.predialnet.com.br';
export const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://blog.predialnet.com.br';
export const SITE_PRINCIPAL =
  process.env.NEXT_PUBLIC_SITE_PRINCIPAL ?? 'https://www.predialnet.com.br';

/** Tags de cache. A API invalida estas ao publicar. */
export const TAG_ARTIGOS = 'artigos';
export const TAG_CATEGORIAS = 'categorias';

/**
 * Conteúdo de exemplo para desenvolvimento.
 *
 * Quando ligado, SUBSTITUI a API: nada é buscado na rede. Antes isto era só
 * fallback de erro, o que deixou de valer quando a API entrou no ar — ela
 * responde 200 com lista vazia, o catch nunca roda e o blog fica sem nada.
 *
 * Fica DESLIGADO por padrão: em produção, servir seed no lugar de conteúdo
 * real esconderia uma indisponibilidade em vez de expô-la. Ligue só em
 * desenvolvimento, com USAR_SEED_LOCAL=true no .env.local.
 */
const USAR_SEED = process.env.USAR_SEED_LOCAL === 'true';

/** Rede de segurança: revalida sozinho a cada 5 min se o webhook falhar. */
const REVALIDATE_SEGUNDOS = 300;

/** Artigos do seed, normalizados e ordenados como os que vêm da API. */
function artigosDoSeed(): Artigo[] {
  return (seed.artigos as ArtigoApi[])
    .filter((a) => a.status === 'publicado')
    .map(normalizar)
    .sort((a, b) => +new Date(b.publicadoEm) - +new Date(a.publicadoEm));
}

export const slugify = (t: string) =>
  t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function normalizar(a: ArtigoApi): Artigo {
  const corpo = a.corpo ?? '';
  const palavras = corpo.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;

  return {
    id: a.id,
    slug: a.slug,
    titulo: a.titulo,
    resumo: a.resumo ?? '',
    categoria: a.categoria ?? 'Geral',
    categoriaSlug: slugify(a.categoria ?? 'Geral'),
    autor: a.autor || 'Predialnet',
    corpo,
    capa: a.capa ?? null,
    capaInterna: a.capa_interna ?? null,
    destaque: !!a.destaque,
    status: a.status ?? 'publicado',
    publicadoEm: a.publicado_em,
    atualizadoEm: a.atualizado_em ?? a.publicado_em,
    tempoLeitura: a.tempo_leitura ?? Math.max(1, Math.round(palavras / 200)),
    visualizacoes: a.visualizacoes ?? 0,
    seo: a.seo ?? null,
  };
}

async function buscar<T>(
  caminho: string,
  params: Record<string, string | number | boolean> = {},
  tag: string
): Promise<T> {
  const url = new URL(API + caminho);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));

  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    next: { tags: [tag], revalidate: REVALIDATE_SEGUNDOS },
  });

  if (!res.ok) throw new Error(`${caminho} respondeu ${res.status}`);
  return res.json() as Promise<T>;
}

/**
 * Todos os artigos publicados, com corpo.
 *
 * Devolve lista vazia se a API estiver fora — a página trata isso e mostra um
 * aviso, em vez de derrubar o blog inteiro com um erro 500.
 */
export async function listarArtigos(): Promise<Artigo[]> {
  if (USAR_SEED) return artigosDoSeed();

  try {
    const todos: ArtigoApi[] = [];
    let pagina = 1;
    let totalPaginas = 1;

    do {
      const dados = await buscar<{ artigos: ArtigoApi[]; paginacao?: { total_paginas: number } }>(
        '/blog/artigos',
        { pagina, por_pagina: 100, corpo: true },
        TAG_ARTIGOS
      );
      todos.push(...(dados.artigos ?? []));
      totalPaginas = dados.paginacao?.total_paginas ?? 1;
      pagina++;
    } while (pagina <= totalPaginas && pagina < 50);

    return todos
      .map(normalizar)
      .sort((a, b) => +new Date(b.publicadoEm) - +new Date(a.publicadoEm));
  } catch (e) {
    console.error('[blog] falha ao listar artigos:', (e as Error).message);
    return [];
  }
}

export async function buscarArtigo(slug: string): Promise<Artigo | null> {
  if (USAR_SEED) return artigosDoSeed().find((a) => a.slug === slug) ?? null;

  try {
    const a = await buscar<ArtigoApi>(`/blog/artigos/${encodeURIComponent(slug)}`, {}, TAG_ARTIGOS);
    return normalizar(a);
  } catch {
    return null;
  }
}

export async function listarCategorias(artigos?: Artigo[]): Promise<Categoria[]> {
  if (USAR_SEED) return seed.categorias as Categoria[];

  try {
    const dados = await buscar<{ categorias: Categoria[] }>('/blog/categorias', {}, TAG_CATEGORIAS);
    if (dados.categorias?.length) return dados.categorias;
    throw new Error('sem categorias');
  } catch {
    // deriva das próprias categorias dos artigos
    if (!artigos?.length) return [];
    const mapa = new Map<string, Categoria>();
    for (const a of artigos) {
      const atual = mapa.get(a.categoriaSlug);
      if (atual) atual.total++;
      else mapa.set(a.categoriaSlug, { slug: a.categoriaSlug, nome: a.categoria, descricao: '', total: 1 });
    }
    return [...mapa.values()].sort((x, y) => y.total - x.total);
  }
}

export function pegarDestaque(artigos: Artigo[]): Artigo | null {
  return artigos.find((a) => a.destaque) ?? artigos[0] ?? null;
}

export function maisLidos(artigos: Artigo[], n = 5): Artigo[] {
  const temMetrica = artigos.some((a) => a.visualizacoes > 0);
  const lista = temMetrica ? [...artigos].sort((a, b) => b.visualizacoes - a.visualizacoes) : artigos;
  return lista.slice(0, n);
}
