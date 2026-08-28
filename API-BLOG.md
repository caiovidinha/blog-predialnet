# API do Blog — especificação para `appgw.predialnet.com.br`

Documento de referência para implementar o backend do blog da Predialnet.
O front-end (Next.js, em `blog.predialnet.com.br`) já está escrito contra
estes contratos.

**Base URL:** `https://appgw.predialnet.com.br`
**Formato:** JSON em todas as requisições e respostas (`Content-Type: application/json`),
exceto o upload de imagem (`multipart/form-data`).
**Encoding:** UTF-8.
**Datas:** ISO 8601 com timezone (`2026-08-26T14:30:00-03:00`).

> **Mudou desde a primeira versão deste documento.** O blog era uma seção do
> site estático em Astro, e publicar exigia rebuild. Agora é um projeto Next.js
> separado, com renderização no servidor: publicar dispara uma revalidação e o
> artigo entra no ar em segundos. A [seção 6](#6-revalidação-em-tempo-real) foi
> reescrita e é a mudança mais importante para quem implementa a API.

---

## Índice

1. [Como o blog consome esta API](#1-como-o-blog-consome-esta-api)
2. [Modelo de dados](#2-modelo-de-dados)
3. [Endpoints públicos](#3-endpoints-públicos)
4. [Autenticação do painel](#4-autenticação-do-painel)
5. [Endpoints do painel](#5-endpoints-do-painel)
6. [Revalidação em tempo real](#6-revalidação-em-tempo-real)
7. [Erros](#7-erros)
8. [CORS](#8-cors)
9. [Segurança — leia antes de implementar](#9-segurança--leia-antes-de-implementar)
10. [Checklist de implementação](#10-checklist-de-implementação)

---

## 1. Como o blog consome esta API

O blog é uma aplicação **Next.js renderizada no servidor**, hospedada em
`blog.predialnet.com.br`. As páginas são geradas no servidor e guardadas em
cache marcado por *tag*; quando o conteúdo muda, a API avisa e o cache cai.

| Momento | Quem chama | O que chama | Por quê |
|---|---|---|---|
| **Render / revalidação** | Servidor do Next | `GET /blog/artigos`, `GET /blog/artigos/:slug`, `GET /blog/categorias` | Monta o HTML da página. O visitante e o Google recebem o texto pronto. |
| **Runtime** (navegador do visitante) | JavaScript da página | `POST /blog/newsletter` | Única chamada pública no navegador. Busca e filtros trabalham sobre os dados já embutidos no HTML. |
| **Runtime** (navegador do editor) | Painel `/painel` | Todos os `/blog/admin/*` | O painel é uma aplicação client-side. |
| **Ao publicar** | **A API** | `POST https://blog.predialnet.com.br/api/revalidate` | Derruba o cache do blog. É o que torna a publicação imediata. |

Repare na última linha: **a API precisa chamar o blog**, não só responder a
ele. Sem isso o artigo só aparece quando o cache expira sozinho, em até 5
minutos. Veja a [seção 6](#6-revalidação-em-tempo-real).

### Comportamento quando a API está fora

O blog **não quebra**: as funções de leitura devolvem lista vazia e a página
mostra um aviso de indisponibilidade. Nenhum erro 500, nenhuma página branca.

Existe um conteúdo de exemplo em `src/lib/seed.json`, usado apenas quando
`USAR_SEED_LOCAL=true`. Isso é para desenvolvimento — em produção fica
desligado, porque servir conteúdo falso esconderia uma queda real em vez de
expô-la.

---

## 2. Modelo de dados

### 2.1 Artigo

```jsonc
{
  "id": 12,
  "slug": "wifi6-vale-a-pena",              // único, [a-z0-9-], gerado do título
  "titulo": "Wi-Fi 6 vale a pena?",
  "resumo": "O que muda na prática...",      // 120–200 caracteres, usado no card e na meta description
  "categoria": "Tecnologia",                 // deve existir em /blog/categorias
  "autor": "Predialnet",
  "corpo": "<p>Primeiro parágrafo...</p>",   // HTML sanitizado — ver 2.3
  "capa": {                                  // imagem do card e do compartilhamento, 16:9
    "url": "https://appgw.predialnet.com.br/blog/midia/wifi6.jpg",
    "alt": "Roteador Wi-Fi 6 sobre uma mesa",
    "largura": 1200,
    "altura": 675
  },
  "capa_interna": {                          // OPCIONAL — imagem do post, arquivo próprio. Ver 2.4
    "url": "https://appgw.predialnet.com.br/blog/midia/wifi6-interna.jpg",
    "alt": "Roteador Wi-Fi 6 sobre uma mesa",
    "largura": 1200,
    "altura": 420
  },
  "destaque": true,                          // aparece no hero do blog. Só um por vez.
  "status": "publicado",                     // rascunho | publicado | arquivado
  "publicado_em": "2026-08-12T09:00:00-03:00",
  "atualizado_em": "2026-08-14T16:20:00-03:00",
  "tempo_leitura": 4,                        // minutos, inteiro. Se o backend não calcular, o blog calcula.
  "visualizacoes": 1832,                     // usado no "Mais lidos". Opcional.
  "seo": {
    "titulo": "Wi-Fi 6 vale a pena? — Predialnet",   // opcional; cai para `titulo` se ausente
    "descricao": "...",                               // opcional; cai para `resumo`
    "noindex": false
  }
}
```

**Campos obrigatórios para publicar:** `slug`, `titulo`, `resumo`, `categoria`,
`corpo`, `publicado_em`.
`capa` é fortemente recomendada — sem ela o blog gera uma capa ilustrada por
categoria, mas o compartilhamento em redes sociais fica sem imagem própria.

`capa_interna` é opcional e **nunca obrigatória**: sem ela o post usa a `capa`.

### 2.2 Categoria

```jsonc
{
  "slug": "tecnologia",
  "nome": "Tecnologia",
  "descricao": "Como a tecnologia por trás da sua conexão funciona.",  // usada na página da categoria
  "total": 8            // quantidade de artigos publicados
}
```

Categorias iniciais sugeridas, alinhadas ao plano de SEO:
`tecnologia`, `dicas`, `planos`, `cobertura`.

### 2.3 Sobre o campo `corpo`

O corpo vem como **HTML**, e é inserido na página sem reprocessamento. Por isso:

- **O backend precisa sanitizar na escrita**, não na leitura. O painel envia o
  HTML do editor; o servidor deve remover `<script>`, `<iframe>`, `<object>`,
  `<embed>`, `<form>`, atributos `on*` (`onclick`, `onerror`…) e URLs
  `javascript:`.
- Tags permitidas: `p`, `h2`, `h3`, `h4`, `ul`, `ol`, `li`, `strong`, `em`,
  `a`, `blockquote`, `figure`, `figcaption`, `img`, `table`, `thead`, `tbody`,
  `tr`, `th`, `td`, `br`, `hr`, `code`, `pre`.
- **`h1` não é permitido** — o `h1` da página é o título do artigo. Se o editor
  usar, converta para `h2`.
- `<a>` externo deve receber `rel="noopener noreferrer"`.

> Um XSS armazenado aqui seria servido em `blog.predialnet.com.br`, com acesso
> ao `sessionStorage` desse subdomínio — inclusive à sessão de quem estiver
> logado no painel. A sanitização no servidor não é opcional.

### 2.4 As duas imagens

O artigo tem **duas imagens independentes** — dois arquivos enviados
separadamente pelo editor, **não** dois recortes do mesmo arquivo:

| Campo | Onde aparece | Como é exibida |
|---|---|---|
| `capa` | Card na listagem, páginas de categoria e compartilhamento em redes (Open Graph) | recortada em 16:9 |
| `capa_interna` | Topo da página do post | **no tamanho original**, sem recorte |

Por que dois arquivos e não um recortado de dois jeitos:

- O **card** vive numa grade. Alturas diferentes desalinham os cards entre si,
  então ele recorta em 16:9 — e um recorte automático corta o topo e a base do
  assunto de qualquer imagem que não seja 16:9.
- O **post** exibe uma imagem só, que não precisa alinhar com nada. Ela sai no
  tamanho que tiver: costuma ser uma faixa mais baixa que a do card, para não
  empurrar o texto para baixo da dobra.

São enquadramentos incompatíveis. Com um arquivo só, um dos dois sempre sai
errado.

**Para o backend, `capa_interna` é só mais um campo igual a `capa`:** mesmo
formato (`url`, `alt`, `largura`, `altura`), mesmo endpoint de upload
(`POST /blog/admin/upload`), aceito em `POST` e `PUT` de artigo e devolvido
em todas as leituras. Nenhuma validação nova — se vier ausente ou `null`, o
post usa a `capa`, que é o comportamento de hoje.

---

## 3. Endpoints públicos

Sem autenticação. Devolvem **apenas** artigos com `status: "publicado"` e
`publicado_em` no passado.

### `GET /blog/artigos`

Lista de artigos. É a chamada principal do blog.

**Query string:**

| Parâmetro | Tipo | Padrão | Descrição |
|---|---|---|---|
| `categoria` | string | — | Filtra pelo slug da categoria |
| `busca` | string | — | Busca em título, resumo e corpo |
| `pagina` | int | 1 | Página |
| `por_pagina` | int | 20 | Máx. 100 |
| `ordem` | string | `recentes` | `recentes`, `antigos`, `populares` |
| `corpo` | bool | `false` | Se `true`, inclui o campo `corpo` (o blog usa `true`) |

**200:**

```jsonc
{
  "artigos": [ /* array de Artigo */ ],
  "paginacao": { "pagina": 1, "por_pagina": 20, "total": 37, "total_paginas": 2 }
}
```

> **Importante:** o blog chama com `por_pagina=100&corpo=true` e pagina até o
> fim. Garanta que `corpo=true` funcione na listagem — sem isso seriam N+1
> requisições a cada revalidação.

### `GET /blog/artigos/:slug`

Um artigo, sempre com `corpo`.

**200:** objeto `Artigo`
**404:** slug inexistente ou não publicado

### `GET /blog/categorias`

**200:**

```jsonc
{ "categorias": [ /* array de Categoria */ ] }
```

### `POST /blog/newsletter`

Cadastro no formulário da barra lateral. **Único endpoint chamado do navegador
do visitante.**

```jsonc
// requisição
{ "email": "pessoa@exemplo.com", "origem": "blog" }

// 201
{ "ok": true, "mensagem": "Inscrição confirmada." }

// 409 — já inscrito (trate como sucesso na interface)
{ "ok": true, "mensagem": "Este e-mail já está inscrito." }
```

**Precisa de rate limit** — é um endpoint aberto e sem captcha.
Sugestão: 5 requisições por IP a cada 10 minutos.

---

## 4. Autenticação do painel

JWT com refresh token. O access token vai no header
`Authorization: Bearer <token>`.

### `POST /blog/auth/login`

```jsonc
// requisição
{ "usuario": "editor@predialnet.com.br", "senha": "..." }

// 200
{
  "access_token": "eyJ...",
  "refresh_token": "eyJ...",
  "expira_em": 900,                    // segundos (15 min)
  "usuario": { "id": 3, "nome": "Ana", "email": "...", "papel": "editor" }
}

// 401
{ "erro": "credenciais_invalidas", "mensagem": "Usuário ou senha incorretos." }
```

**Papéis:** `admin` (tudo, incluindo gerenciar usuários) e `editor` (só artigos).

**Rate limit obrigatório:** 5 tentativas por usuário/IP a cada 15 minutos,
com bloqueio progressivo. Este endpoint é o alvo óbvio de força bruta.

### `POST /blog/auth/refresh`

```jsonc
{ "refresh_token": "eyJ..." }
// 200 → mesmo formato do login
```

### `POST /blog/auth/logout`

Invalida o refresh token. `204` sem corpo.

---

## 5. Endpoints do painel

Todos exigem `Authorization: Bearer <access_token>`.

### `GET /blog/admin/artigos`

Como o público, mas **inclui rascunhos e arquivados**.

| Parâmetro | Descrição |
|---|---|
| `status` | `rascunho`, `publicado`, `arquivado`, `todos` (padrão `todos`) |
| `busca`, `pagina`, `por_pagina` | Como no público |

### `POST /blog/admin/artigos`

Cria. O corpo é o objeto `Artigo` sem `id`, `atualizado_em` e `visualizacoes`.

- Se `slug` vier vazio, **gere a partir do título** (minúsculas, sem acentos,
  hífens). Se colidir, acrescente `-2`, `-3`…
- Se `status` vier ausente, assuma `rascunho`.
- Se `tempo_leitura` vier ausente, calcule: palavras ÷ 200, mínimo 1.

**201:** o `Artigo` criado
**422:** validação — ver [seção 7](#7-erros)

> Se o artigo já nascer publicado, **dispare a revalidação**
> ([seção 6](#6-revalidação-em-tempo-real)).

### `PUT /blog/admin/artigos/:id`

Atualiza. Aceita atualização parcial (só os campos enviados).

**Dispare a revalidação** sempre que o artigo alterado estiver publicado —
inclusive numa correção de vírgula. O leitor precisa ver a versão corrigida.

> **Cuidado com o slug:** mudar o slug de um artigo já publicado quebra a URL e
> perde o histórico de busca. Se mudar, o backend deve registrar o slug antigo
> numa tabela de redirecionamentos e expor em `GET /blog/redirecionamentos`
> (ver abaixo) para o site gerar o 301.

### `DELETE /blog/admin/artigos/:id`

Exclusão lógica (`status: "arquivado"`). `204`.
**Dispare a revalidação** — o artigo precisa sair do ar imediatamente.

### `POST /blog/admin/artigos/:id/publicar`

```jsonc
// requisição — publicar agora ou agendar
{ "publicado_em": "2026-08-22T09:00:00-03:00" }

// 200
{ "ok": true, "artigo": { /* Artigo */ }, "revalidado": true }
```

Se `publicado_em` estiver no futuro, o artigo fica agendado: não aparece no
público até a data, e a revalidação deve ser disparada **na hora da
publicação** (por cron ou fila), não no momento do agendamento.

### `POST /blog/admin/upload`

`multipart/form-data`, campo `arquivo`.

- Aceitar: `image/jpeg`, `image/png`, `image/webp`, `image/avif`
- Máximo: 8 MB
- **Validar o conteúdo, não só a extensão** (magic bytes)
- Redimensionar para no máximo 1600px de largura e gerar WebP
- Nome de arquivo aleatório, nunca o enviado pelo usuário

```jsonc
// 201
{
  "url": "https://appgw.predialnet.com.br/blog/midia/a7f3e9.webp",
  "largura": 1200, "altura": 675, "tamanho": 84213
}
```

### `GET /blog/redirecionamentos`

Público. Slugs antigos → novos, para o blog emitir 301 e não perder ranking.

```jsonc
{ "redirecionamentos": [ { "de": "slug-antigo", "para": "slug-novo" } ] }
```

### `GET /blog/admin/preview/:id`

Devolve o artigo **em qualquer status**, para o painel pré-visualizar antes de
publicar. Mesmo formato de `GET /blog/artigos/:slug`.

---

## 6. Revalidação em tempo real

**Esta seção é a mudança principal em relação à versão anterior do documento.**

O blog guarda as respostas da API em cache marcado por tag. Para o conteúdo
novo aparecer, a API precisa avisar o blog — uma requisição, sem deploy e sem
rebuild.

### O webhook

```http
POST https://blog.predialnet.com.br/api/revalidate
Content-Type: application/json
X-Revalidate-Secret: <REVALIDATE_SECRET>

{ "slug": "wifi6-vale-a-pena" }
```

`slug` é **opcional**. Sem ele, o blog revalida a listagem, as categorias e o
sitemap. Com ele, revalida também a página daquele artigo.

**Resposta 200:**

```jsonc
{
  "ok": true,
  "revalidados": ["tag:artigos", "tag:categorias", "/", "/wifi6-vale-a-pena"],
  "em": "2026-08-26T22:11:25.014Z"
}
```

**Resposta 401** se o header `X-Revalidate-Secret` estiver ausente ou errado.

### O segredo

Combinem um valor longo e aleatório (`openssl rand -hex 32`). Ele fica:

- no blog, na variável de ambiente `REVALIDATE_SECRET`
- na API, guardado como qualquer outra credencial — **nunca no código**

Sem essa proteção, qualquer pessoa poderia disparar revalidações em série e
transformar o cache em inútil.

### Quando disparar

| Evento | Dispara? | `slug` |
|---|---|---|
| Publicar artigo | Sim | do artigo |
| Editar artigo publicado | Sim | do artigo |
| Arquivar ou excluir | Sim | do artigo |
| Mudar a categoria de um artigo | Sim | do artigo |
| Salvar rascunho | Não | — |
| Artigo agendado chega a hora | Sim | do artigo |

### Se o webhook falhar

Não é catastrófico: o blog revalida sozinho a cada **5 minutos**. O webhook
transforma "até 5 minutos" em "imediato". Vale registrar a falha no log da API
para não passar despercebido.

### Para testar

```bash
# confere se a rota está de pé (não revalida nada)
curl https://blog.predialnet.com.br/api/revalidate

# dispara
curl -X POST https://blog.predialnet.com.br/api/revalidate \
  -H "Content-Type: application/json" \
  -H "X-Revalidate-Secret: SEU_SEGREDO" \
  -d '{"slug":"wifi6-vale-a-pena"}'
```

---

## 7. Erros

Formato único em todos os endpoints:

```jsonc
{
  "erro": "validacao",
  "mensagem": "Alguns campos precisam de atenção.",
  "campos": {
    "titulo": "Obrigatório.",
    "slug": "Já existe um artigo com este slug."
  }
}
```

| HTTP | `erro` | Quando |
|---|---|---|
| 400 | `requisicao_invalida` | JSON malformado |
| 401 | `nao_autenticado` | Token ausente, inválido ou expirado |
| 403 | `sem_permissao` | Papel insuficiente |
| 404 | `nao_encontrado` | Recurso inexistente |
| 409 | `conflito` | Slug duplicado |
| 422 | `validacao` | Campos inválidos — preencher `campos` |
| 429 | `muitas_requisicoes` | Rate limit. Enviar header `Retry-After` |
| 500 | `erro_interno` | Nunca vazar stack trace |

---

## 8. CORS

O painel e o formulário de newsletter rodam no navegador, no subdomínio do blog.

```
Access-Control-Allow-Origin: https://blog.predialnet.com.br
Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS
Access-Control-Allow-Headers: Content-Type, Authorization
Access-Control-Max-Age: 86400
```

Responder `OPTIONS` com `204`.

**Não use `Access-Control-Allow-Origin: *`** nos endpoints `/blog/admin/*` —
com credenciais em jogo, isso abre a API para qualquer site.

**Origens a liberar:**

| Origem | Para quê |
|---|---|
| `https://blog.predialnet.com.br` | Blog e painel |
| `https://www.predialnet.com.br` | Formulários do site principal, que já usam o appgw |
| `http://localhost:3100` | Desenvolvimento do blog |
| `http://localhost:4321` | Desenvolvimento do site |

As chamadas de leitura feitas pelo servidor do Next **não passam por CORS**
(CORS é regra de navegador). Só o painel e a newsletter dependem disso.

---

## 9. Segurança — leia antes de implementar

O painel fica em `blog.predialnet.com.br/painel`, fora do sitemap e bloqueado
no `robots.txt`. **Isso não é segurança** — é só para não aparecer na busca.
Qualquer pessoa que descubra a URL chega na tela de login.

A segurança real está inteiramente na API:

- **Toda rota `/blog/admin/*` valida o JWT no servidor.** Sem exceção, incluindo
  as de leitura.
- **Senhas com bcrypt ou argon2**, nunca MD5/SHA.
- **Rate limit no login** (seção 4) e na newsletter (seção 3).
- **Sanitização do `corpo` na escrita** (seção 2.3). É o risco mais sério aqui:
  HTML de artigo é servido dentro do domínio principal.
- **Upload validado por magic bytes** e servido de um caminho sem execução —
  um `.php` renomeado para `.jpg` não pode virar código.
- **Access token curto** (15 min) e refresh rotativo.
- **Segredo do webhook** (seção 6) fora do código.
- **Log de auditoria**: quem criou, editou, publicou e excluiu cada artigo.

O access token fica em memória no painel (não em `localStorage`), e o refresh em
`sessionStorage`, que morre ao fechar a aba. Se vocês puderem emitir cookie
`httpOnly` + `Secure` + `SameSite=Strict` do `appgw` para
`blog.predialnet.com.br`, o refresh fica melhor guardado ali — e isso ficou mais
fácil que na versão anterior, porque blog e API agora compartilham o domínio
`predialnet.com.br`.

---

## 10. Checklist de implementação

Ordem sugerida. O blog funciona a partir do item 3.

- [ ] 1. Tabelas: `artigos`, `categorias`, `usuarios`, `newsletter`, `redirecionamentos`, `auditoria`
- [ ] 2. `GET /blog/categorias`
- [ ] 3. `GET /blog/artigos` (com `corpo=true` e paginação) — **destrava o blog**
- [ ] 4. `GET /blog/artigos/:slug`
- [ ] 5. `POST /blog/newsletter` com rate limit
- [ ] 6. `POST /blog/auth/login` + refresh + logout
- [ ] 7. `GET/POST/PUT/DELETE /blog/admin/artigos` com sanitização do corpo
- [ ] 8. **Disparo do webhook de revalidação** (seção 6) — sem isto a publicação
      demora até 5 minutos para aparecer
- [ ] 9. `POST /blog/admin/upload`
- [ ] 10. `POST /blog/admin/artigos/:id/publicar`
- [ ] 11. `GET /blog/admin/preview/:id`
- [ ] 12. `GET /blog/redirecionamentos`
- [ ] 13. CORS conforme seção 8

**Para testar o blog antes da API existir:** rode com `USAR_SEED_LOCAL=true` no
`.env.local` e o `src/lib/seed.json` alimenta as páginas com 7 artigos de
exemplo. Lembre de desligar em produção.
