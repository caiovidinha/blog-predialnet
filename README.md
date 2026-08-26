# Blog Predialnet

Blog da Predialnet em Next.js, publicado em **blog.predialnet.com.br**.
Consome a API do `appgw.predialnet.com.br` — contrato completo em
[`API-BLOG.md`](./API-BLOG.md).

---

## Por que um projeto separado

O site principal (`site-predialnet`, em Astro) é estático e hospedado em
Apache. Publicar um artigo lá exigia rebuild e upload manual — o oposto do que
se espera de um blog.

Aqui as páginas são renderizadas no servidor com cache marcado por tag. Quando
a API publica um artigo, ela chama `/api/revalidate`, o cache cai e o conteúdo
novo aparece na visita seguinte. **Sem build, sem deploy.**

### O trade-off do subdomínio, dito com todas as letras

O Google trata subdomínio como entidade parcialmente separada.
`predialnet.com.br/blog` concentraria autoridade no domínio principal;
`blog.predialnet.com.br` começa a construir a dele. Como o objetivo do blog é
justamente empurrar autoridade para as páginas comerciais do site, isso é um
custo real.

O que foi feito para mitigar:

- **Mesma entidade no schema.** O `Organization` do blog usa o mesmo `@id` do
  site principal (`https://www.predialnet.com.br/#organization`). Para o
  Google, é a mesma empresa.
- **Cross-linking em todas as páginas.** Cabeçalho, rodapé e o CTA ao fim de
  cada artigo apontam para o site; a home do site aponta para os artigos.
- **Marca e design idênticos** — mesmas fontes, cores e estrutura.

**Se um dia puderem mexer no Apache**, dá para ter as duas coisas: um
`ProxyPass /blog` para este app entrega tempo real *e* consolidação em
subpasta. Nada no código precisa mudar além de `NEXT_PUBLIC_SITE_URL` e do
`basePath` no `next.config.mjs`.

```apache
# Apache do site principal, se um dia for possível
ProxyPreserveHost On
ProxyPass        /blog  http://127.0.0.1:3100/blog
ProxyPassReverse /blog  http://127.0.0.1:3100/blog
```

---

## Rodando localmente

```bash
npm install
cp .env.example .env.local     # já vem com USAR_SEED_LOCAL=true
npm run dev                    # http://localhost:3100
```

A API ainda não existe, então o `.env.local` vem com `USAR_SEED_LOCAL=true`:
o blog roda com os 7 artigos de exemplo de `src/lib/seed.json`.
**Deixe `false` em produção** — servir conteúdo de exemplo esconderia uma
queda real da API em vez de expô-la.

---

## Variáveis de ambiente

| Variável | Para quê |
|---|---|
| `NEXT_PUBLIC_API_BLOG` | URL da API. Padrão: `https://appgw.predialnet.com.br` |
| `NEXT_PUBLIC_SITE_URL` | Endereço público do blog. Usado em canonical, sitemap e Open Graph |
| `NEXT_PUBLIC_SITE_PRINCIPAL` | Site principal, para os links de volta e o schema |
| `REVALIDATE_SECRET` | Segredo do webhook de revalidação. Gere com `openssl rand -hex 32` |
| `USAR_SEED_LOCAL` | `true` só em desenvolvimento |

---

## Estrutura

```
src/
  app/
    layout.tsx                 raiz: html, fontes, schema da entidade
    (site)/                    route group das páginas públicas
      layout.tsx               cabeçalho + rodapé
      page.tsx                 listagem
      [slug]/page.tsx          artigo
      categoria/[categoria]/   página por categoria
    painel/                    editor (sem cabeçalho/rodapé)
    api/revalidate/route.ts    webhook chamado pela API
    sitemap.ts  robots.ts  not-found.tsx
  components/
    Cabecalho  Rodape  CartaoArtigo  BarraLateral  BuscaArtigos  PainelBlog
  lib/
    api.ts       acesso à API, cache por tag, fallback
    tipos.ts     contrato de dados
    formato.ts   datas e texto
    seed.json    conteúdo de exemplo (desenvolvimento)
```

O painel fica num route group à parte justamente para **não** herdar cabeçalho
e rodapé: é ferramenta de trabalho, não página do blog.

---

## Deploy — Vercel

Precisa de um runtime Node: não roda em hospedagem estática.

### 1. Subir o repositório

O projeto já tem `git init` feito e os arquivos no stage, mas **sem commit** —
o primeiro commit fica com vocês:

```bash
git commit -m "Blog Predialnet em Next.js"
git remote add origin git@github.com:SUA-ORG/blog-predialnet.git
git push -u origin master
```

### 2. Importar na Vercel

Novo projeto → importar o repositório. A Vercel detecta Next.js sozinha; não
precisa mexer em build command nem output directory.

O `vercel.json` já define a região **gru1** (São Paulo), para o servidor ficar
perto dos leitores e do `appgw`.

### 3. Variáveis de ambiente

Em *Settings → Environment Variables*, para **Production** e **Preview**:

| Variável | Valor |
|---|---|
| `NEXT_PUBLIC_API_BLOG` | `https://appgw.predialnet.com.br` |
| `NEXT_PUBLIC_SITE_URL` | `https://blog.predialnet.com.br` |
| `NEXT_PUBLIC_SITE_PRINCIPAL` | `https://www.predialnet.com.br` |
| `REVALIDATE_SECRET` | gerar com `openssl rand -hex 32` — o mesmo valor vai para a API |
| `USAR_SEED_LOCAL` | `false` |

> `USAR_SEED_LOCAL=false` em produção não é detalhe. Com `true`, uma queda da
> API seria mascarada por conteúdo de exemplo em vez de aparecer.

### 4. Domínio

*Settings → Domains* → adicionar `blog.predialnet.com.br`.

A Vercel mostra o registro a criar no DNS de vocês — normalmente:

```
CNAME   blog   cname.vercel-dns.com
```

**Não mexe em nada do Apache do site principal.** O certificado HTTPS a Vercel
emite sozinha depois que o DNS propaga.

### 5. Passar o segredo para a API

O time do appgw precisa do `REVALIDATE_SECRET` para chamar o webhook ao
publicar. Ver [`MUDANCAS-API.md`](./MUDANCAS-API.md).

### Sobre ISR na Vercel

A revalidação por tag funciona nativamente, sem configuração. Uma observação:
o cache é por região — como só usamos `gru1`, isso não gera inconsistência.

---

## Checklist de produção

- [ ] `USAR_SEED_LOCAL=false`
- [ ] `REVALIDATE_SECRET` com valor forte, igual ao configurado na API
- [ ] `NEXT_PUBLIC_SITE_URL=https://blog.predialnet.com.br`
- [ ] HTTPS ativo no subdomínio
- [ ] CORS da API liberado para `https://blog.predialnet.com.br` (API-BLOG.md §8)
- [ ] Webhook de revalidação testado:
      `curl -X POST .../api/revalidate -H "X-Revalidate-Secret: ..."`
- [ ] `blog.predialnet.com.br/sitemap.xml` enviado ao Search Console
      **como propriedade separada** — subdomínio não herda a do site principal
- [ ] Credenciais do painel criadas na API

---

## O que o blog faz de SEO

- **Renderização no servidor** — o texto do artigo chega pronto no HTML.
- **`BlogPosting`** por artigo, com `wordCount`, `articleSection`,
  `datePublished` e `dateModified`.
- **`BreadcrumbList`** começando no site principal, não no blog — reforça que
  o blog é parte do site.
- **Página por categoria**, cada uma com title, description e canonical
  próprios.
- **Sitemap gerado da API**, sempre em dia, revalidado junto com o conteúdo.
- **Busca sem servidor**: filtra os artigos já presentes no HTML. Sem
  JavaScript, a lista completa continua legível.
- **Capa ilustrada por categoria** quando o artigo não tem imagem — o card
  nunca fica vazio e não custa requisição.

---

## Segurança do painel

O painel fica em `/painel`, fora do sitemap e bloqueado no `robots.txt`.
**Isso não é segurança** — quem descobrir a URL chega na tela de login.

A proteção real está na API: validação de JWT em toda rota `/blog/admin/*`,
rate limit no login e **sanitização do HTML do artigo na escrita**. Este
último é o mais sério: o corpo do artigo é inserido na página sem
reprocessamento, então um XSS armazenado teria acesso à sessão de quem
estiver logado no painel. Detalhes em [`API-BLOG.md`](./API-BLOG.md) §9.

No front, o access token fica só em memória e o refresh em `sessionStorage`,
que morre ao fechar a aba.
