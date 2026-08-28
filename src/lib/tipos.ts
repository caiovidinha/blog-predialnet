/** Contrato do que a API devolve. Espelha o API-BLOG.md §2. */

export type StatusArtigo = 'rascunho' | 'publicado' | 'arquivado';

export interface Capa {
  url: string;
  alt?: string;
  largura?: number;
  altura?: number;
}

export interface SeoArtigo {
  titulo?: string;
  descricao?: string;
  noindex?: boolean;
}

/** Como a API entrega (snake_case). */
export interface ArtigoApi {
  id: number;
  slug: string;
  titulo: string;
  resumo: string;
  categoria: string;
  autor: string;
  corpo: string;
  capa: Capa | null;
  /** Imagem própria do card na listagem. Opcional: sem ela, o card usa `capa`. */
  capa_card?: Capa | null;
  destaque: boolean;
  status: StatusArtigo;
  publicado_em: string;
  atualizado_em?: string;
  tempo_leitura?: number;
  visualizacoes?: number;
  seo?: SeoArtigo | null;
}

/** Como o app usa (camelCase, com os buracos já preenchidos). */
export interface Artigo {
  id: number;
  slug: string;
  titulo: string;
  resumo: string;
  categoria: string;
  categoriaSlug: string;
  autor: string;
  corpo: string;
  capa: Capa | null;
  capaCard: Capa | null;
  destaque: boolean;
  status: StatusArtigo;
  publicadoEm: string;
  atualizadoEm: string;
  tempoLeitura: number;
  visualizacoes: number;
  seo: SeoArtigo | null;
}

export interface Categoria {
  slug: string;
  nome: string;
  descricao: string;
  total: number;
}

export interface Paginacao {
  pagina: number;
  por_pagina: number;
  total: number;
  total_paginas: number;
}
