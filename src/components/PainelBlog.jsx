'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';

/**
 * Painel de edição do blog.
 *
 * A hospedagem é estática, então isto é uma aplicação client-side que conversa
 * com a API. Duas consequências que valem estar escritas:
 *
 * 1. A URL não divulgada NÃO é segurança. Toda proteção real está na API, que
 *    precisa validar o JWT em cada rota /blog/admin/*. Ver API-BLOG.md §9.
 * 2. O access token fica só em memória (não em localStorage), para não
 *    sobreviver a um XSS. O refresh vai em sessionStorage: morre ao fechar a
 *    aba, e é o melhor possível sem cookie httpOnly do appgw.
 *
 * Publicar aqui grava na API, que chama /api/revalidate e derruba o cache —
 * o artigo aparece no blog em segundos. Ver API-BLOG.md §6.
 */

const API = process.env.NEXT_PUBLIC_API_BLOG ?? 'https://appgw.predialnet.com.br';
const CHAVE_REFRESH = 'pn_blog_refresh';

const CATEGORIAS_PADRAO = ['Tecnologia', 'Dicas', 'Planos', 'Cobertura'];

const vazio = () => ({
  titulo: '',
  slug: '',
  resumo: '',
  categoria: 'Tecnologia',
  autor: 'Predialnet',
  corpo: '',
  capa: null,
  capa_interna: null,
  destaque: false,
  status: 'rascunho',
  publicado_em: null,
  seo: { titulo: '', descricao: '', noindex: false },
});

const slugify = (t) =>
  t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70);

const contarPalavras = (html) =>
  html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;

/* ══════════════════════════ acesso à API ══════════════════════════ */

function useApi(token, aoExpirar) {
  return useCallback(
    async (caminho, opcoes = {}) => {
      const headers = { ...(opcoes.headers || {}) };
      if (token) headers.Authorization = `Bearer ${token}`;
      if (opcoes.body && !(opcoes.body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
      }

      const res = await fetch(API + caminho, { ...opcoes, headers });

      if (res.status === 401) {
        aoExpirar();
        throw new Error('Sessão expirada. Entre novamente.');
      }
      if (res.status === 204) return null;

      const dados = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(dados.mensagem || `Erro ${res.status}`);
        err.campos = dados.campos;
        throw err;
      }
      return dados;
    },
    [token, aoExpirar]
  );
}

/* ══════════════════════════ login ══════════════════════════ */

function Login({ aoEntrar }) {
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    setErro('');
    setCarregando(true);
    try {
      const res = await fetch(`${API}/blog/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario, senha }),
      });
      const dados = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(dados.mensagem || 'Não foi possível entrar.');
      aoEntrar(dados);
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-6 font-sans">
      <form onSubmit={enviar} className="w-full max-w-sm bg-white border border-[#dcdcdc] rounded p-7 flex flex-col gap-4">
        <div>
          <p className="text-sm font-light text-[#6b6b6b]">Predialnet</p>
          <h1 className="text-2xl font-light tracking-[-0.01em] text-[#3d3838]">Painel do blog</h1>
        </div>

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-[#3d3838]">E-mail</span>
          <input
            type="email" required autoComplete="username" value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            className="px-3 py-2.5 border border-[#dcdcdc] rounded-sm font-light focus:outline-none focus:ring-2 focus:ring-[#8a0005]"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-[#3d3838]">Senha</span>
          <input
            type="password" required autoComplete="current-password" value={senha}
            onChange={(e) => setSenha(e.target.value)}
            className="px-3 py-2.5 border border-[#dcdcdc] rounded-sm font-light focus:outline-none focus:ring-2 focus:ring-[#8a0005]"
          />
        </label>

        {erro && (
          <p role="alert" className="text-sm text-[#8a0005] bg-[#f7e7e7] rounded-sm px-3 py-2">{erro}</p>
        )}

        <button
          type="submit" disabled={carregando}
          className="py-3 rounded-sm text-sm text-white bg-[#8a0005] hover:opacity-80 transition-opacity disabled:opacity-50"
        >
          {carregando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}

/* ══════════════════════════ editor de texto ══════════════════════════ */

const BOTOES = [
  { cmd: 'bold', rotulo: 'B', titulo: 'Negrito', classe: 'font-bold' },
  { cmd: 'italic', rotulo: 'I', titulo: 'Itálico', classe: 'italic' },
  { cmd: 'formatBlock', valor: 'h2', rotulo: 'H2', titulo: 'Subtítulo' },
  { cmd: 'formatBlock', valor: 'h3', rotulo: 'H3', titulo: 'Subtítulo menor' },
  { cmd: 'insertUnorderedList', rotulo: '• Lista', titulo: 'Lista com marcadores' },
  { cmd: 'insertOrderedList', rotulo: '1. Lista', titulo: 'Lista numerada' },
  { cmd: 'formatBlock', valor: 'blockquote', rotulo: '❝', titulo: 'Citação' },
  { cmd: 'formatBlock', valor: 'p', rotulo: '¶', titulo: 'Parágrafo normal' },
];

/**
 * Blocos que aceitam alinhamento. Todos estão na allowlist de tags da API
 * (API-BLOG.md §2.3) — o alinhamento vai como `style="text-align:…"` no
 * próprio bloco, e não num <div> extra, que o sanitizador removeria.
 */
const BLOCOS_ALINHAVEIS = 'p,h2,h3,h4,li,blockquote,figcaption,td,th';

const ALINHAMENTOS = [
  { valor: 'left', titulo: 'Alinhar à esquerda', linhas: [[1, 15], [1, 10], [1, 13], [1, 8]] },
  { valor: 'center', titulo: 'Centralizar', linhas: [[1, 15], [3, 13], [2, 14], [4, 12]] },
  { valor: 'right', titulo: 'Alinhar à direita', linhas: [[1, 15], [6, 15], [3, 15], [8, 15]] },
  { valor: 'justify', titulo: 'Justificar', linhas: [[1, 15], [1, 15], [1, 15], [1, 15]] },
];

function IconeAlinhar({ linhas }) {
  return (
    <svg viewBox="0 0 16 13" className="w-3.5 h-3" fill="none" stroke="currentColor"
      strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      {linhas.map(([x1, x2], i) => (
        <line key={i} x1={x1} x2={x2} y1={2 + i * 3} y2={2 + i * 3} />
      ))}
    </svg>
  );
}

function Editor({ valor, aoMudar }) {
  const ref = useRef(null);
  const inicializado = useRef(false);

  // só escreve no DOM na primeira carga ou quando o artigo troca —
  // reescrever a cada tecla jogaria o cursor para o início
  useEffect(() => {
    if (!ref.current) return;
    if (!inicializado.current || ref.current.innerHTML !== valor) {
      if (document.activeElement !== ref.current) {
        ref.current.innerHTML = valor || '<p><br></p>';
        inicializado.current = true;
      }
    }
  }, [valor]);

  const comando = (b) => {
    ref.current?.focus();
    document.execCommand(b.cmd, false, b.valor);
    aoMudar(ref.current.innerHTML);
  };

  /**
   * Alinha os blocos tocados pela seleção. Escreve o style no próprio
   * parágrafo em vez de usar execCommand('justifyCenter'), que envolveria o
   * texto num <div> — tag fora da allowlist, que a API descartaria.
   */
  const alinhar = (valorAlinhamento) => {
    const raiz = ref.current;
    if (!raiz) return;

    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;

    const todos = [...raiz.querySelectorAll(BLOCOS_ALINHAVEIS)];
    let alvos = todos.filter((b) => sel.containsNode(b, true));

    // Cursor sem seleção: containsNode não pega, então sobe pelos pais.
    if (!alvos.length) {
      let n = sel.getRangeAt(0).startContainer;
      if (n.nodeType === 3) n = n.parentNode;
      while (n && n !== raiz && !todos.includes(n)) n = n.parentNode;
      if (n && n !== raiz) alvos = [n];
    }
    if (!alvos.length) return;

    for (const bloco of alvos) {
      // 'left' é o padrão: remove a regra em vez de gravá-la, para não sujar
      // o HTML publicado com styles que não mudam nada.
      if (valorAlinhamento === 'left') bloco.style.removeProperty('text-align');
      else bloco.style.textAlign = valorAlinhamento;
      if (!bloco.getAttribute('style')) bloco.removeAttribute('style');
    }
    aoMudar(raiz.innerHTML);
  };

  const inserirLink = () => {
    const url = window.prompt('Endereço do link (https://…)');
    if (!url) return;
    if (!/^https?:\/\//i.test(url) && !url.startsWith('/')) {
      window.alert('Use um endereço começando com https:// ou uma rota interna com /');
      return;
    }
    ref.current?.focus();
    document.execCommand('createLink', false, url);
    aoMudar(ref.current.innerHTML);
  };

  return (
    <div className="border border-[#dcdcdc] rounded-sm bg-white overflow-hidden">
      <div className="flex flex-wrap gap-1 p-2 border-b border-[#eee] bg-[#fafafa]">
        {BOTOES.map((b, i) => (
          <button
            key={i} type="button" title={b.titulo} onClick={() => comando(b)}
            onMouseDown={(e) => e.preventDefault()}
            className={`px-2.5 py-1.5 text-xs rounded-sm border border-[#dcdcdc] bg-white hover:border-[#8a0005] hover:text-[#8a0005] transition-colors ${b.classe || ''}`}
          >
            {b.rotulo}
          </button>
        ))}
        <button
          type="button" title="Inserir link" onClick={inserirLink}
          onMouseDown={(e) => e.preventDefault()}
          className="px-2.5 py-1.5 text-xs rounded-sm border border-[#dcdcdc] bg-white hover:border-[#8a0005] hover:text-[#8a0005] transition-colors"
        >
          🔗 Link
        </button>

        <span aria-hidden="true" className="w-px self-stretch my-0.5 bg-[#dcdcdc] mx-1" />

        {ALINHAMENTOS.map((a) => (
          <button
            key={a.valor} type="button" title={a.titulo} aria-label={a.titulo}
            onClick={() => alinhar(a.valor)}
            onMouseDown={(e) => e.preventDefault()}
            className="px-2.5 py-1.5 rounded-sm border border-[#dcdcdc] bg-white text-[#3d3838] hover:border-[#8a0005] hover:text-[#8a0005] transition-colors"
          >
            <IconeAlinhar linhas={a.linhas} />
          </button>
        ))}
      </div>

      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        onInput={(e) => aoMudar(e.currentTarget.innerHTML)}
        onBlur={(e) => aoMudar(e.currentTarget.innerHTML)}
        className="painel-editor min-h-[380px] p-5 font-light text-[#3d3838] focus:outline-none"
      />

      <p className="px-4 py-2 border-t border-[#eee] bg-[#fafafa] text-xs text-[#8b807b]">
        {contarPalavras(valor)} palavras · ~{Math.max(1, Math.round(contarPalavras(valor) / 200))} min de leitura
      </p>
    </div>
  );
}

/* ══════════════════════════ formulário do artigo ══════════════════════════ */

const inputCls =
  'px-3 py-2.5 border border-[#dcdcdc] rounded-sm font-light text-sm focus:outline-none focus:ring-2 focus:ring-[#8a0005] w-full';

/**
 * Um campo do formulário.
 *
 * Fica FORA de FormArtigo de propósito. Definida dentro, seria uma função nova
 * a cada render — para o React, um tipo de componente diferente — e o input
 * era desmontado e remontado a cada tecla, perdendo o foco no 1º caractere.
 *
 * E o rótulo só vira <label> quando existe um id para amarrar. Antes o <label>
 * envolvia tudo sem "for": um label sem "for" adota o primeiro controle que
 * encontra dentro, e no campo de conteúdo isso era o botão "B" da barra do
 * editor — clicar para escrever mandava o foco (e o clique) para o negrito.
 */
function Campo({ label, erro, children, dica, id }) {
  return (
    <div className="flex flex-col gap-1.5">
      {id ? (
        <label htmlFor={id} className="text-sm text-[#3d3838]">{label}</label>
      ) : (
        <span className="text-sm text-[#3d3838]">{label}</span>
      )}
      {children}
      {dica && !erro && <span className="text-xs text-[#8b807b]">{dica}</span>}
      {erro && <span className="text-xs text-[#8a0005]">{erro}</span>}
    </div>
  );
}

/** Uma imagem do artigo: prévia, upload e texto alternativo. */
function CampoImagem({ titulo, ajuda, valor, idAlt, aoEnviar, aoMudarAlt }) {
  return (
    <div className="flex flex-col gap-3">
      <span className="text-sm text-[#3d3838]">{titulo}</span>

      {valor?.url && (
        <img src={valor.url} alt="" className="w-full rounded-sm border border-[#eee]" />
      )}

      <input
        type="file" accept="image/jpeg,image/png,image/webp,image/avif"
        onChange={(e) => aoEnviar(e.target.files?.[0])}
        className="text-xs file:mr-2 file:py-2 file:px-3 file:rounded-sm file:border file:border-[#dcdcdc] file:bg-white file:text-xs"
      />

      {valor?.url ? (
        <Campo label="Texto alternativo" id={idAlt} dica="Descreva a imagem para leitores de tela e para o Google">
          <input
            id={idAlt} value={valor.alt || ''}
            onChange={(e) => aoMudarAlt(e.target.value)}
            className={inputCls}
          />
        </Campo>
      ) : (
        <p className="text-xs text-[#8b807b]">{ajuda}</p>
      )}
    </div>
  );
}

function FormArtigo({ artigo, categorias, api, aoSalvar, aoVoltar, avisar }) {
  const [dados, setDados] = useState(artigo);
  const [salvando, setSalvando] = useState(false);
  const [erros, setErros] = useState({});
  const [slugTocado, setSlugTocado] = useState(!!artigo.slug);

  const set = (campo, valor) => setDados((d) => ({ ...d, [campo]: valor }));

  const mudarTitulo = (t) => {
    setDados((d) => ({ ...d, titulo: t, slug: slugTocado ? d.slug : slugify(t) }));
  };

  const validar = () => {
    const e = {};
    if (!dados.titulo.trim()) e.titulo = 'Obrigatório.';
    if (!dados.slug.trim()) e.slug = 'Obrigatório.';
    if (!dados.resumo.trim()) e.resumo = 'Obrigatório — é o texto do card e da descrição na busca.';
    else if (dados.resumo.length > 200) e.resumo = 'Máximo de 200 caracteres.';
    if (contarPalavras(dados.corpo) < 20) e.corpo = 'O artigo está muito curto.';
    setErros(e);
    return Object.keys(e).length === 0;
  };

  const salvar = async (publicar) => {
    if (!validar()) {
      avisar('Confira os campos destacados.', 'erro');
      return;
    }
    setSalvando(true);
    try {
      const corpo = {
        ...dados,
        tempo_leitura: Math.max(1, Math.round(contarPalavras(dados.corpo) / 200)),
      };

      const salvo = dados.id
        ? await api(`/blog/admin/artigos/${dados.id}`, { method: 'PUT', body: JSON.stringify(corpo) })
        : await api('/blog/admin/artigos', { method: 'POST', body: JSON.stringify(corpo) });

      if (publicar) {
        await api(`/blog/admin/artigos/${salvo.id}/publicar`, {
          method: 'POST',
          body: JSON.stringify({ publicado_em: new Date().toISOString() }),
        });
        avisar('Publicado. Já está no ar.', 'ok');
      } else {
        avisar('Rascunho salvo.', 'ok');
      }
      aoSalvar();
    } catch (e) {
      if (e.campos) setErros(e.campos);
      avisar(e.message, 'erro');
    } finally {
      setSalvando(false);
    }
  };

  const enviarImagem = async (arquivo, campo) => {
    if (!arquivo) return;
    if (arquivo.size > 8 * 1024 * 1024) {
      avisar('A imagem passa de 8 MB.', 'erro');
      return;
    }
    const fd = new FormData();
    fd.append('arquivo', arquivo);
    try {
      const r = await api('/blog/admin/upload', { method: 'POST', body: fd });
      set(campo, { url: r.url, alt: dados[campo]?.alt || '', largura: r.largura, altura: r.altura });
      avisar('Imagem enviada.', 'ok');
    } catch (e) {
      avisar(e.message, 'erro');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <button onClick={aoVoltar} className="text-sm text-[#8a0005] hover:opacity-75">← Voltar à lista</button>
        <div className="flex gap-2">
          <button
            onClick={() => salvar(false)} disabled={salvando}
            className="py-2.5 px-5 rounded-sm text-xs border border-[#dcdcdc] bg-white hover:border-[#8a0005] hover:text-[#8a0005] transition-colors disabled:opacity-50"
          >
            {salvando ? 'Salvando…' : 'Salvar rascunho'}
          </button>
          <button
            onClick={() => salvar(true)} disabled={salvando}
            className="py-2.5 px-5 rounded-sm text-xs text-white bg-[#8a0005] hover:opacity-80 transition-opacity disabled:opacity-50"
          >
            Publicar
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start">
        <div className="flex flex-col gap-4">
          <Campo label="Título" erro={erros.titulo} id="campo-titulo">
            <input
              id="campo-titulo" value={dados.titulo} onChange={(e) => mudarTitulo(e.target.value)}
              className={`${inputCls} text-lg`} placeholder="Wi-Fi 6 vale a pena?"
            />
          </Campo>

          <Campo label="Resumo" id="campo-resumo" erro={erros.resumo} dica={`${dados.resumo.length}/200 — aparece no card e na busca do Google`}>
            <textarea
              id="campo-resumo" value={dados.resumo} onChange={(e) => set('resumo', e.target.value)}
              rows={2} maxLength={220} className={inputCls}
            />
          </Campo>

          <Campo label="Conteúdo" erro={erros.corpo}>
            <Editor valor={dados.corpo} aoMudar={(v) => set('corpo', v)} />
          </Campo>
        </div>

        <div className="flex flex-col gap-4">
          <div className="bg-white border border-[#dcdcdc] rounded p-4 flex flex-col gap-4">
            <Campo label="Endereço (slug)" id="campo-slug" erro={erros.slug} dica={`/blog/${dados.slug || '…'}`}>
              <input
                id="campo-slug" value={dados.slug}
                onChange={(e) => { setSlugTocado(true); set('slug', slugify(e.target.value)); }}
                className={inputCls}
              />
            </Campo>

            <Campo label="Categoria" id="campo-categoria">
              <select id="campo-categoria" value={dados.categoria} onChange={(e) => set('categoria', e.target.value)} className={inputCls}>
                {(categorias.length ? categorias.map((c) => c.nome) : CATEGORIAS_PADRAO).map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </Campo>

            <Campo label="Autor" id="campo-autor">
              <input id="campo-autor" value={dados.autor} onChange={(e) => set('autor', e.target.value)} className={inputCls} />
            </Campo>

            <label className="flex items-center gap-2.5 text-sm cursor-pointer">
              <input
                type="checkbox" checked={dados.destaque}
                onChange={(e) => set('destaque', e.target.checked)}
                className="w-4 h-4 accent-[#8a0005]"
              />
              <span>Destacar no topo do blog</span>
            </label>
          </div>

          <div className="bg-white border border-[#dcdcdc] rounded p-4 flex flex-col gap-5">
            <CampoImagem
              titulo="Imagem de capa — card e compartilhamento"
              ajuda="É a imagem do card na listagem e a que aparece ao compartilhar no WhatsApp e no Facebook. Recortada em 16:9 para a grade de cards ficar alinhada. Sem ela, o site gera uma ilustração por categoria."
              valor={dados.capa}
              idAlt="campo-capa-alt"
              aoEnviar={(f) => enviarImagem(f, 'capa')}
              aoMudarAlt={(v) => set('capa', { ...dados.capa, alt: v })}
            />

            <hr className="border-0 border-t border-[#eee]" />

            <CampoImagem
              titulo="Imagem interna — do post"
              ajuda="Opcional, e independente da capa: outro arquivo, não um recorte dela. Aparece no topo do post, no tamanho original — se for mais baixa, o topo do post fica mais baixo. Sem ela, o post reaproveita a capa."
              valor={dados.capa_interna}
              idAlt="campo-capa-interna-alt"
              aoEnviar={(f) => enviarImagem(f, 'capa_interna')}
              aoMudarAlt={(v) => set('capa_interna', { ...dados.capa_interna, alt: v })}
            />
          </div>

          <details className="bg-white border border-[#dcdcdc] rounded p-4">
            <summary className="text-sm cursor-pointer text-[#3d3838]">SEO (opcional)</summary>
            <div className="flex flex-col gap-3 mt-3">
              <Campo label="Título na busca" id="campo-seo-titulo" dica="Deixe vazio para usar o título do artigo">
                <input
                  id="campo-seo-titulo" value={dados.seo?.titulo || ''}
                  onChange={(e) => set('seo', { ...dados.seo, titulo: e.target.value })}
                  className={inputCls}
                />
              </Campo>
              <Campo label="Descrição na busca" id="campo-seo-descricao" dica="Deixe vazio para usar o resumo">
                <textarea
                  rows={2} id="campo-seo-descricao" value={dados.seo?.descricao || ''}
                  onChange={(e) => set('seo', { ...dados.seo, descricao: e.target.value })}
                  className={inputCls}
                />
              </Campo>
              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox" checked={dados.seo?.noindex || false}
                  onChange={(e) => set('seo', { ...dados.seo, noindex: e.target.checked })}
                  className="w-4 h-4 accent-[#8a0005]"
                />
                <span>Não indexar no Google</span>
              </label>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════ lista ══════════════════════════ */

const SELO = {
  publicado: 'text-[#1a6b34] bg-[#e6f1e9]',
  rascunho: 'text-[#8a0005] bg-[#f7e7e7]',
  arquivado: 'text-[#666] bg-[#eee]',
};

function Lista({ artigos, carregando, aoEditar, aoNovo, aoExcluir, filtro, setFiltro, busca, setBusca }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-light tracking-[-0.01em] text-[#3d3838]">Artigos</h1>
        <button
          onClick={aoNovo}
          className="py-2.5 px-5 rounded-sm text-xs text-white bg-[#8a0005] hover:opacity-80 transition-opacity"
        >
          + Novo artigo
        </button>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        {['todos', 'publicado', 'rascunho', 'arquivado'].map((f) => (
          <button
            key={f} onClick={() => setFiltro(f)}
            className={`text-[13px] px-4 py-1.5 rounded-full border transition-colors ${
              filtro === f
                ? 'border-[#8a0005] bg-[#8a0005] text-white'
                : 'border-[#dcdcdc] bg-white text-[#666] hover:border-[#8a0005] hover:text-[#8a0005]'
            }`}
          >
            {f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
        <input
          value={busca} onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar…"
          className="ml-auto px-3 py-2 border border-[#dcdcdc] rounded-sm text-sm font-light focus:outline-none focus:ring-2 focus:ring-[#8a0005]"
        />
      </div>

      {carregando ? (
        <p className="text-sm font-light text-[#666] py-8">Carregando…</p>
      ) : artigos.length === 0 ? (
        <div className="bg-white border border-[#dcdcdc] rounded p-8 text-center">
          <p className="text-sm font-light text-[#666]">Nenhum artigo por aqui.</p>
        </div>
      ) : (
        <div className="bg-white border border-[#dcdcdc] rounded overflow-hidden">
          {artigos.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-[#eee] last:border-0 hover:bg-[#fafafa]">
              <div className="flex-1 min-w-[200px]">
                <button onClick={() => aoEditar(a)} className="text-left text-sm text-[#3d3838] hover:text-[#8a0005] transition-colors">
                  {a.titulo || '(sem título)'}
                </button>
                <p className="text-xs text-[#8b807b] mt-0.5">
                  {a.categoria} · /blog/{a.slug}
                </p>
              </div>
              <span className={`text-[10px] uppercase tracking-widest font-semibold px-2.5 py-1 rounded-full ${SELO[a.status] || SELO.rascunho}`}>
                {a.status}
              </span>
              <button onClick={() => aoEditar(a)} className="text-xs text-[#8a0005] hover:opacity-75 px-2">Editar</button>
              <button onClick={() => aoExcluir(a)} className="text-xs text-[#666] hover:text-[#8a0005] px-2">Arquivar</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════ raiz ══════════════════════════ */

export default function PainelBlog() {
  const [token, setToken] = useState(null);
  const [usuario, setUsuario] = useState(null);
  const [tela, setTela] = useState('lista');
  const [editando, setEditando] = useState(null);
  const [artigos, setArtigos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [filtro, setFiltro] = useState('todos');
  const [busca, setBusca] = useState('');
  const [aviso, setAviso] = useState(null);

  const sair = useCallback(() => {
    setToken(null);
    setUsuario(null);
    try { sessionStorage.removeItem(CHAVE_REFRESH); } catch {}
  }, []);

  const api = useApi(token, sair);

  const avisar = useCallback((texto, tipo = 'ok') => {
    setAviso({ texto, tipo });
    setTimeout(() => setAviso(null), 4000);
  }, []);

  const entrar = (dados) => {
    setToken(dados.access_token);
    setUsuario(dados.usuario);
    try { sessionStorage.setItem(CHAVE_REFRESH, dados.refresh_token); } catch {}
  };

  // tenta retomar a sessão com o refresh guardado na aba
  useEffect(() => {
    let refresh = null;
    try { refresh = sessionStorage.getItem(CHAVE_REFRESH); } catch {}
    if (!refresh) return;

    fetch(`${API}/blog/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refresh }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(entrar)
      .catch(() => { try { sessionStorage.removeItem(CHAVE_REFRESH); } catch {} });
  }, []);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    try {
      const [a, c] = await Promise.all([
        // corpo=true é obrigatório: sem ele a API devolve o artigo SEM o texto
        // (ver API-BLOG.md §3), o editor abriria vazio e salvar apagaria o post.
        api(`/blog/admin/artigos?status=${filtro}&busca=${encodeURIComponent(busca)}&por_pagina=100&corpo=true`),
        api('/blog/categorias').catch(() => ({ categorias: [] })),
      ]);
      setArtigos(a.artigos || []);
      setCategorias(c.categorias || []);
    } catch (e) {
      avisar(e.message, 'erro');
    } finally {
      setCarregando(false);
    }
  }, [api, token, filtro, busca, avisar]);

  useEffect(() => {
    if (!token) return;
    const t = setTimeout(carregar, busca ? 300 : 0);
    return () => clearTimeout(t);
  }, [token, filtro, busca, carregar]);

  const excluir = async (a) => {
    if (!window.confirm(`Arquivar "${a.titulo}"? Ele sai do ar imediatamente.`)) return;
    try {
      await api(`/blog/admin/artigos/${a.id}`, { method: 'DELETE' });
      avisar('Artigo arquivado.', 'ok');
      carregar();
    } catch (e) {
      avisar(e.message, 'erro');
    }
  };

  if (!token) return <Login aoEntrar={entrar} />;

  return (
    <div className="px-6 sm:px-[8%] md:px-[10%] py-8 font-sans bg-[#fafafa] min-h-screen">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-[#dcdcdc]">
        <div className="flex items-baseline gap-3">
          <span className="text-sm font-light text-[#6b6b6b]">Predialnet</span>
          <span className="text-xs text-[#8b807b]">Painel do blog</span>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <a href="/" target="_blank" rel="noopener noreferrer" className="text-[#666] hover:text-[#8a0005]">Ver blog ↗</a>
          <span className="text-[#8b807b]">{usuario?.nome || usuario?.email}</span>
          <button onClick={sair} className="text-[#8a0005] hover:opacity-75">Sair</button>
        </div>
      </div>

      {aviso && (
        <p
          role="status"
          className={`mb-5 text-sm px-4 py-2.5 rounded-sm ${
            aviso.tipo === 'erro' ? 'text-[#8a0005] bg-[#f7e7e7]' : 'text-[#1a6b34] bg-[#e6f1e9]'
          }`}
        >
          {aviso.texto}
        </p>
      )}

      {tela === 'lista' ? (
        <Lista
          artigos={artigos} carregando={carregando}
          filtro={filtro} setFiltro={setFiltro} busca={busca} setBusca={setBusca}
          aoNovo={() => { setEditando(vazio()); setTela('editor'); }}
          aoEditar={(a) => {
            // Se o corpo não veio, abrir o editor vazio faria um "salvar"
            // sobrescrever o artigo com texto em branco. Melhor recusar.
            if (typeof a.corpo !== 'string') {
              avisar('Não consegui carregar o texto deste artigo. Recarregue a página antes de editar.', 'erro');
              return;
            }
            setEditando({ ...vazio(), ...a });
            setTela('editor');
          }}
          aoExcluir={excluir}
        />
      ) : (
        <FormArtigo
          artigo={editando} categorias={categorias} api={api} avisar={avisar}
          aoVoltar={() => setTela('lista')}
          aoSalvar={() => { setTela('lista'); carregar(); }}
        />
      )}
    </div>
  );
}
