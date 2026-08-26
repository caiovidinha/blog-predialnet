import type { MetadataRoute } from 'next';
import { listarArtigos, listarCategorias, SITE } from '@/lib/api';

/**
 * Sitemap gerado a partir da API — sempre em dia, sem passo manual.
 * Revalidado junto com as tags, então artigos novos entram sozinhos.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const artigos = await listarArtigos();
  const categorias = await listarCategorias(artigos);

  const maisRecente = artigos[0]?.atualizadoEm ?? new Date().toISOString();

  return [
    { url: SITE, lastModified: new Date(maisRecente), changeFrequency: 'daily', priority: 1 },
    ...categorias.map((c) => ({
      url: `${SITE}/categoria/${c.slug}`,
      lastModified: new Date(maisRecente),
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
    ...artigos.map((a) => ({
      url: `${SITE}/${a.slug}`,
      lastModified: new Date(a.atualizadoEm),
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
  ];
}
