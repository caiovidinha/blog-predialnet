import Link from 'next/link';
import type { Artigo } from '@/lib/tipos';
import { formatarData } from '@/lib/formato';

const GRADIENTE: Record<string, [string, string]> = {
  tecnologia: ['#8a0005', '#d20606'],
  dicas: ['#5c0104', '#a8171c'],
  planos: ['#7a0206', '#c23439'],
  cobertura: ['#4a0103', '#96070c'],
};

/**
 * Card de artigo.
 *
 * Sem capa, desenha uma ilustração por categoria em SVG inline — o card nunca
 * fica vazio e não custa uma requisição extra.
 *
 * O card inteiro é clicável pelo padrão "stretched link": o link do título
 * estica um ::after por cima de toda a área. Continua sendo UM link no HTML —
 * o leitor de tela anuncia o título, não uma caixa sem nome — e o cursor vira
 * mãozinha sobre o card todo, que é metade da dica de que dá para clicar. A
 * outra metade é o "Ler artigo" no rodapé do card.
 *
 * O selo de categoria sobe de camada (z-10) para continuar clicável por cima
 * da área esticada; é o único destino diferente dentro do card.
 *
 * A imagem aqui é a `capa` — o arquivo feito para o card e para o
 * compartilhamento em redes. A página do post usa outra imagem, a
 * `capaInterna`; são dois arquivos independentes, não dois recortes do mesmo.
 *
 * A proporção é fixa de propósito, ao contrário da página do post: numa grade,
 * imagens de alturas diferentes deixam os cards desalinhados.
 *
 * No destaque a imagem ocupa metade da linha e acompanha a altura do texto,
 * então lá o recorte fixo sai do caminho (md:aspect-auto).
 */
export default function CartaoArtigo({
  artigo,
  destaque = false,
}: {
  artigo: Artigo;
  destaque?: boolean;
}) {
  const imagem = artigo.capa;
  // 16:9 em toda parte; só o destaque solta a proporção no desktop, onde a
  // imagem divide a linha com o texto e acompanha a altura dele.
  const proporcao = `aspect-[16/9] ${destaque ? 'md:aspect-auto md:h-full' : ''}`;
  const cores = GRADIENTE[artigo.categoriaSlug] ?? ['#8a0005', '#d20606'];
  const gradId = `g-${artigo.slug}`;

  return (
    <article
      className={`group relative flex flex-col bg-white border border-borda rounded overflow-hidden transition-shadow hover:shadow-md ${
        destaque ? 'md:flex-row' : ''
      }`}
    >
      <div
        className={`block relative overflow-hidden bg-chapa-card ${destaque ? 'md:w-1/2 shrink-0' : ''}`}
      >
        {imagem ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imagem.url}
            alt=""
            width={imagem.largura ?? 1200}
            height={imagem.altura ?? 675}
            loading="lazy"
            decoding="async"
            className={`w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300 ${proporcao}`}
          />
        ) : (
          <svg viewBox="0 0 640 360" className={`w-full h-full block ${proporcao}`} aria-hidden="true">
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={cores[0]} />
                <stop offset="100%" stopColor={cores[1]} />
              </linearGradient>
            </defs>
            <rect width="640" height="360" fill={`url(#${gradId})`} />
            <g fill="none" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="2">
              <circle cx="320" cy="300" r="60" />
              <circle cx="320" cy="300" r="110" />
              <circle cx="320" cy="300" r="160" />
              <circle cx="320" cy="300" r="210" />
            </g>
            <circle cx="320" cy="300" r="9" fill="#ffffff" fillOpacity="0.9" />
          </svg>
        )}
      </div>

      <div className={`flex flex-col gap-2 p-5 flex-1 ${destaque ? 'md:justify-center md:p-8' : ''}`}>
        <Link
          href={`/categoria/${artigo.categoriaSlug}`}
          className="relative z-10 self-start text-[10px] uppercase tracking-widest font-semibold text-marca bg-[#f7e7e7] rounded-full px-3 py-1 hover:bg-[#f0d5d5] transition-colors"
        >
          {artigo.categoria}
        </Link>

        {destaque ? (
          <h2 className="text-xl md:text-2xl leading-tight tracking-[-0.01em] text-tinta">
            <Link
              href={`/${artigo.slug}`}
              className="transition-colors group-hover:text-marca after:absolute after:inset-0 after:content-['']"
            >
              {artigo.titulo}
            </Link>
          </h2>
        ) : (
          <h3 className="text-lg leading-snug tracking-[-0.01em] text-tinta">
            <Link
              href={`/${artigo.slug}`}
              className="transition-colors group-hover:text-marca after:absolute after:inset-0 after:content-['']"
            >
              {artigo.titulo}
            </Link>
          </h3>
        )}

        <p className="text-sm font-light text-tinta-suave leading-relaxed flex-1">{artigo.resumo}</p>

        <p className="flex items-center gap-2 text-xs text-tinta-fraca mt-1">
          <span>{artigo.autor}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={artigo.publicadoEm}>{formatarData(artigo.publicadoEm)}</time>
          <span aria-hidden="true">·</span>
          <span>{artigo.tempoLeitura} min de leitura</span>
        </p>

        <span
          aria-hidden="true"
          className="inline-flex items-center gap-1.5 self-start mt-2 text-sm text-marca"
        >
          Ler artigo
          <svg
            viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8"
            className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1"
          >
            <path d="M2 8h11M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </div>
    </article>
  );
}
