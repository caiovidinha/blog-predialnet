'use client';

import { useState, useMemo } from 'react';
import CartaoArtigo from './CartaoArtigo';
import type { Artigo } from '@/lib/tipos';

const normalizar = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/**
 * Grade de artigos com busca.
 *
 * Os artigos chegam prontos do servidor e são renderizados no HTML — a busca
 * apenas filtra o que já está lá. Sem JavaScript, o visitante (e o buscador)
 * ainda vê a lista completa.
 */
export default function BuscaArtigos({
  artigos,
  destacadoSlug,
}: {
  artigos: Artigo[];
  destacadoSlug?: string;
}) {
  const [termo, setTermo] = useState('');
  const t = normalizar(termo.trim());
  const buscando = t.length > 0;

  const filtrados = useMemo(() => {
    // Sem busca, a grade não repete o artigo que já está em destaque acima.
    // Buscando, procura em TODOS — senão o destaque seria o único artigo do
    // blog impossível de encontrar pela busca.
    if (!buscando) return artigos.filter((a) => a.slug !== destacadoSlug);
    return artigos.filter((a) =>
      normalizar(`${a.titulo} ${a.resumo} ${a.categoria}`).includes(t)
    );
  }, [artigos, t, buscando, destacadoSlug]);

  return (
    <div>
      <label htmlFor="busca" className="sr-only">Buscar nos artigos</label>
      <input
        id="busca"
        type="search"
        value={termo}
        onChange={(e) => setTermo(e.target.value)}
        placeholder="Buscar nos artigos…"
        autoComplete="off"
        className="w-full mb-5 px-4 py-2.5 border border-borda rounded-sm bg-white text-sm font-light focus:outline-none focus:ring-2 focus:ring-marca"
      />

      {filtrados.length === 0 ? (
        <p className="text-sm font-light text-tinta-suave py-8 text-center">
          {buscando
            ? 'Nenhum artigo encontrado para essa busca.'
            : 'Por enquanto, só o artigo em destaque acima.'}
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtrados.map((a) => (
            <CartaoArtigo key={a.slug} artigo={a} />
          ))}
        </div>
      )}
    </div>
  );
}
