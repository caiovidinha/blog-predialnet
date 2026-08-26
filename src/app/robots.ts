import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/api';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // O painel não é segurança por obscuridade — só não faz sentido
        // aparecer na busca. A proteção está na API (API-BLOG.md §9).
        disallow: ['/painel', '/api/'],
      },
    ],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
