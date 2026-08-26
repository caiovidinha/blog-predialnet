import type { Metadata } from 'next';
import PainelBlog from '@/components/PainelBlog';

/**
 * Painel de edição.
 *
 * Rota não divulgada, fora do sitemap e bloqueada no robots.txt — o que evita
 * aparecer na busca, mas NÃO é segurança. A proteção real está na API, que
 * valida o JWT em toda rota /blog/admin/*. Ver API-BLOG.md §9.
 */
export const metadata: Metadata = {
  title: 'Painel do blog',
  robots: { index: false, follow: false },
};

export default function PaginaPainel() {
  return <PainelBlog />;
}
