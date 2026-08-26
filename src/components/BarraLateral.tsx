'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { Artigo, Categoria } from '@/lib/tipos';

const API = process.env.NEXT_PUBLIC_API_BLOG ?? 'https://appgw.predialnet.com.br';

/**
 * Barra lateral: categorias, mais lidos e newsletter.
 *
 * Client component só por causa do formulário — a lista de categorias e os
 * mais lidos chegam prontos do servidor, então continuam legíveis por
 * buscadores mesmo sem JavaScript.
 */
export default function BarraLateral({
  categorias,
  populares,
  categoriaAtual,
}: {
  categorias: Categoria[];
  populares: Artigo[];
  categoriaAtual?: string;
}) {
  const [email, setEmail] = useState('');
  const [aviso, setAviso] = useState<{ texto: string; ok: boolean } | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function assinar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setAviso({ texto: 'Confira o endereço de e-mail.', ok: false });
      return;
    }

    setEnviando(true);
    setAviso({ texto: 'Enviando…', ok: true });

    try {
      const res = await fetch(`${API}/blog/newsletter`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), origem: 'blog' }),
      });

      // 409 = já inscrito. Para quem está do outro lado da tela, é sucesso.
      if (res.ok || res.status === 409) {
        const dados = await res.json().catch(() => ({}));
        setAviso({ texto: dados.mensagem || 'Pronto! Você está inscrito.', ok: true });
        setEmail('');
      } else if (res.status === 429) {
        setAviso({ texto: 'Muitas tentativas. Tente de novo em alguns minutos.', ok: false });
      } else {
        setAviso({ texto: 'Não foi possível inscrever agora. Tente mais tarde.', ok: false });
      }
    } catch {
      setAviso({ texto: 'Sem conexão com o servidor. Tente mais tarde.', ok: false });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <aside className="flex flex-col gap-5 lg:sticky lg:top-6">
      <nav className="bg-white border border-borda rounded p-5" aria-labelledby="cats-titulo">
        <h2 id="cats-titulo" className="text-base mb-3 text-tinta">Categorias</h2>
        <ul className="flex flex-col">
          <li>
            <Link
              href="/"
              aria-current={!categoriaAtual ? 'page' : undefined}
              className={`flex items-center justify-between py-2.5 border-b border-[#eee] text-sm hover:text-marca transition-colors ${
                !categoriaAtual ? 'text-marca font-semibold' : 'text-tinta'
              }`}
            >
              Todos os artigos
            </Link>
          </li>
          {categorias.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/categoria/${c.slug}`}
                aria-current={categoriaAtual === c.slug ? 'page' : undefined}
                className={`flex items-center justify-between py-2.5 border-b border-[#eee] last:border-0 text-sm hover:text-marca transition-colors ${
                  categoriaAtual === c.slug ? 'text-marca font-semibold' : 'text-tinta'
                }`}
              >
                <span>{c.nome}</span>
                <span className="text-xs text-tinta-fraca">{c.total}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {populares.length > 0 && (
        <section className="bg-white border border-borda rounded p-5" aria-labelledby="lidos-titulo">
          <h2 id="lidos-titulo" className="text-base mb-3 text-tinta">Mais lidos</h2>
          <ol className="flex flex-col">
            {populares.map((a, i) => (
              <li key={a.slug} className="flex gap-3 py-2.5 border-b border-[#eee] last:border-0">
                <span className="text-marca text-lg font-light w-5 shrink-0 leading-none pt-0.5" aria-hidden="true">
                  {i + 1}
                </span>
                <Link href={`/${a.slug}`} className="text-[13px] leading-snug text-tinta hover:text-marca transition-colors">
                  {a.titulo}
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="bg-[#f7e7e7] border border-[#f0d5d5] rounded p-5" aria-labelledby="news-titulo">
        <h2 id="news-titulo" className="text-base mb-2 text-tinta">Newsletter</h2>
        <p className="text-[13px] font-light text-tinta-suave mb-3 leading-relaxed">
          Receba dicas de internet e novidades da Predialnet no seu e-mail.
        </p>
        <form onSubmit={assinar} className="flex flex-col gap-2" noValidate>
          <label htmlFor="news-email" className="sr-only">Seu e-mail</label>
          <input
            id="news-email" type="email" autoComplete="email" placeholder="seu@email.com"
            value={email} onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2.5 border border-borda rounded-sm bg-white text-sm font-light text-tinta focus:outline-none focus:ring-2 focus:ring-marca"
          />
          <button
            type="submit" disabled={enviando}
            className="py-2.5 px-4 rounded-sm text-xs text-white bg-marca hover:opacity-80 transition-opacity disabled:opacity-50"
          >
            Assinar
          </button>
          <p role="status" aria-live="polite" className="text-xs font-light min-h-[1.25rem]"
             style={{ color: aviso ? (aviso.ok ? '#1a6b34' : '#8a0005') : undefined }}>
            {aviso?.texto ?? ''}
          </p>
        </form>
      </section>
    </aside>
  );
}
