# O que muda na API — do plano antigo para o novo

Documento curto, para quem já leu a primeira versão do `API-BLOG.md` ou já
começou a implementar. Aqui está só **o delta**.

A especificação completa e atualizada continua em [`API-BLOG.md`](./API-BLOG.md).

---

## O contexto em uma frase

O blog saiu de dentro do site estático (Astro, publicado por rebuild manual) e
virou um projeto Next.js próprio em `blog.predialnet.com.br`, renderizado no
servidor. **Publicar agora precisa ser imediato**, e isso muda o que a API tem
que fazer.

---

## Resumo: o que muda e o que não muda

| Área | Muda? |
|---|---|
| Modelo de dados (`Artigo`, `Categoria`) | **Não.** Idêntico |
| Endpoints de leitura (`GET /blog/artigos`, `/:slug`, `/categorias`) | **Não.** Mesmos contratos |
| `POST /blog/newsletter` | **Não** |
| Autenticação (login, refresh, logout) | **Não** |
| Endpoints do painel (CRUD, upload, preview) | Quase nada — só um campo de resposta |
| **Chamar o blog ao publicar** | **SIM — é novo, e é o mais importante** |
| Campo `capa_interna` no artigo | **SIM** — novo, opcional |
| CORS | **SIM** — nova origem |
| Publicação agendada | **SIM** — precisa de cron |

Se você já implementou os endpoints de leitura, **eles continuam válidos**.
Nada foi jogado fora.

---

## 1. NOVO: a API precisa chamar o blog

Esta é a mudança que dá o "tempo real", e é a única realmente nova.

Antes, publicar gravava no banco e pronto — o artigo aparecia no site quando
alguém rodasse o build. Agora o blog guarda as respostas da API em cache, e
**precisa ser avisado** quando o conteúdo muda.

### A requisição

```http
POST https://blog.predialnet.com.br/api/revalidate
Content-Type: application/json
X-Revalidate-Secret: <REVALIDATE_SECRET>

{ "slug": "wifi6-vale-a-pena" }
```

`slug` é opcional. Sem ele, o blog revalida a listagem, as categorias e o
sitemap. Com ele, revalida também a página daquele artigo.

**Resposta 200:**

```jsonc
{
  "ok": true,
  "revalidados": ["tag:artigos", "tag:categorias", "/", "/wifi6-vale-a-pena"],
  "em": "2026-08-26T22:11:25.014Z"
}
```

**Resposta 401** se o header estiver ausente ou errado.

### Quando disparar

| Evento | Dispara? |
|---|---|
| Publicar artigo | Sim |
| Editar artigo **publicado** (mesmo correção de vírgula) | Sim |
| Arquivar ou excluir | Sim |
| Mudar categoria de artigo publicado | Sim |
| Salvar rascunho | Não |
| Artigo agendado chega a hora | Sim — ver item 3 |

### O segredo

Combinem um valor aleatório (`openssl rand -hex 32`). Ele vai:

- no blog, na variável de ambiente `REVALIDATE_SECRET` (configurada na Vercel)
- na API, como qualquer outra credencial — **nunca no código**

Sem essa proteção, qualquer um poderia disparar revalidações em série e deixar
o cache inútil.

### Se a chamada falhar

Não é crítico: o blog revalida sozinho a cada **5 minutos**. O webhook
transforma "até 5 minutos" em "imediato". Mas **registre a falha no log** —
senão vocês nunca vão saber que parou de funcionar.

Sugestão de implementação: dispare de forma assíncrona (fila ou job), para que
uma lentidão do blog não segure a resposta do `publicar` para o editor.

### Testando

```bash
# a rota está de pé? (não revalida nada)
curl https://blog.predialnet.com.br/api/revalidate

# dispara de verdade
curl -X POST https://blog.predialnet.com.br/api/revalidate \
  -H "Content-Type: application/json" \
  -H "X-Revalidate-Secret: SEU_SEGREDO" \
  -d '{"slug":"wifi6-vale-a-pena"}'
```

---

## 2. CORS: nova origem

O painel e o formulário de newsletter agora rodam em
`blog.predialnet.com.br`, não mais em `www.predialnet.com.br`.

**Antes:**

```
Access-Control-Allow-Origin: https://www.predialnet.com.br
```

**Agora, liberar:**

| Origem | Para quê |
|---|---|
| `https://blog.predialnet.com.br` | **Nova.** Blog e painel |
| `https://www.predialnet.com.br` | Continua — formulários do site já usam o appgw |
| `http://localhost:3100` | **Nova.** Desenvolvimento do blog |
| `http://localhost:4321` | Continua — desenvolvimento do site |

Também haverá previews da Vercel em `*.vercel.app`. Se quiserem testar por lá
antes de apontar o domínio, liberem esse padrão temporariamente.

> As leituras feitas pelo **servidor** do Next não passam por CORS — CORS é
> regra de navegador. Só o painel e a newsletter dependem disso.

---

## 3. Publicação agendada precisa de cron

Antes, agendamento não fazia muito sentido: o artigo aparecia no build seguinte
de qualquer jeito.

Agora, se `publicado_em` estiver no futuro:

1. O artigo **não** aparece nos endpoints públicos até a data.
2. Quando a data chega, alguém precisa **disparar a revalidação** — o blog não
   tem como adivinhar.

Ou seja: um job periódico que procura artigos cuja hora chegou e chama o
webhook. Sem isso, o artigo agendado aparece só na revalidação automática
seguinte (até 5 min de atraso) — tolerável, mas não é o combinado.

---

## 3.1 NOVO: campo `capa_interna` no artigo

O artigo passa a ter **duas imagens independentes**, enviadas separadamente
pelo editor — não é o mesmo arquivo recortado de dois jeitos.

A `capa` é a imagem do **card** e do compartilhamento em redes, recortada em
16:9. A nova `capa_interna` é a imagem do **topo do post**, exibida no tamanho
original, normalmente uma faixa mais baixa. São enquadramentos incompatíveis:
com um arquivo só, um dos dois sempre sai errado.

```diff
  "capa":      { "url": "...", "alt": "...", "largura": 1200, "altura": 675 },
+ "capa_interna": { "url": "...", "alt": "...", "largura": 1200, "altura": 420 },
```

É o **mesmo formato** da `capa` e usa o **mesmo** `POST /blog/admin/upload`.
O que precisa mudar:

- [ ] Coluna nova na tabela `artigos` (nullable)
- [ ] Aceitar `capa_interna` no `POST` e no `PUT` de artigo
- [ ] Devolver `capa_interna` em todas as leituras (público e admin)

**Opcional e sem validação nova.** Ausente ou `null`, o post usa a `capa` —
é exatamente o comportamento de hoje, então nada quebra enquanto não existir.

> O painel **já envia** `capa_interna`. Se a API rejeitar campos desconhecidos
> com 422, o salvamento quebra — nesse caso, priorizem aceitar o campo (ainda
> que ignorando) antes de persistir.

---

## 4. Um campo de resposta renomeado

`POST /blog/admin/artigos/:id/publicar`

```diff
- { "ok": true, "artigo": { ... }, "rebuild_disparado": true }
+ { "ok": true, "artigo": { ... }, "revalidado": true }
```

Só o nome. O painel não depende deste campo para funcionar — é informativo.

---

## 5. Contexto de segurança que mudou de lugar

O risco de XSS no campo `corpo` **continua sendo o mais sério**, mas a
consequência mudou de endereço:

- **Antes:** o HTML do artigo era servido em `www.predialnet.com.br`, o domínio
  principal.
- **Agora:** é servido em `blog.predialnet.com.br`, e o alvo mais provável é a
  sessão de quem estiver logado no painel (que fica no mesmo subdomínio).

A exigência não muda: **sanitizar na escrita**, com a allowlist de tags do
`API-BLOG.md` §2.3. Só o cenário de impacto que é outro.

**Ponto novo, e a favor de vocês:** como `appgw` e `blog` agora compartilham o
domínio `predialnet.com.br`, ficou viável emitir o refresh token em cookie
`httpOnly` + `Secure` + `SameSite=Strict` com `Domain=.predialnet.com.br`.
Isso é melhor que o `sessionStorage` que o painel usa hoje. Se puderem fazer,
avisem que eu ajusto o painel.

---

## 6. O que fazer, em ordem

Se ainda não começaram:

1. Siga o checklist do [`API-BLOG.md`](./API-BLOG.md) §10 normalmente.
2. Não esqueça o item 8 — o disparo do webhook.

Se já começaram:

- [ ] Adicionar `https://blog.predialnet.com.br` e `http://localhost:3100` ao CORS
- [ ] Combinar o `REVALIDATE_SECRET` conosco
- [ ] Chamar o webhook em: publicar, editar publicado, arquivar
- [ ] Cron para artigos agendados
- [ ] Campo `capa_interna` no artigo (item 3.1)
- [ ] Renomear `rebuild_disparado` → `revalidado` (cosmético)

Nada além disso. Os endpoints de leitura, o modelo de dados e a autenticação
seguem exatamente como estavam especificados.

---

## Como testar sem esperar o outro lado

O blog já está de pé com conteúdo de exemplo, então dá para validar a
integração em qualquer ordem:

- **API pronta, blog no ar:** aponte `NEXT_PUBLIC_API_BLOG` para o appgw e
  desligue `USAR_SEED_LOCAL`. Os artigos reais aparecem.
- **Só o webhook:** o `curl` do item 1 funciona hoje, independente do resto.
- **Só a API:** os endpoints podem ser testados com `curl` antes de o blog
  apontar para eles.
