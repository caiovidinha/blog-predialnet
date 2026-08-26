import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag, revalidatePath } from 'next/cache';
import { TAG_ARTIGOS, TAG_CATEGORIAS } from '@/lib/api';

/**
 * Webhook de revalidação — é isto que dá o "tempo real".
 *
 * A API chama aqui ao publicar, editar ou arquivar um artigo. Invalidamos a
 * tag de cache e a próxima visita já recebe o conteúdo novo. Sem rebuild.
 *
 *   POST https://blog.predialnet.com.br/api/revalidate
 *   X-Revalidate-Secret: <REVALIDATE_SECRET>
 *   { "slug": "wifi6-vale-a-pena" }     // slug é opcional
 *
 * Sem o segredo correto, responde 401 — senão qualquer um poderia forçar
 * revalidações e derrubar o cache a pedido.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const segredo = process.env.REVALIDATE_SECRET;

  if (!segredo) {
    console.error('[revalidate] REVALIDATE_SECRET não configurado');
    return NextResponse.json(
      { ok: false, erro: 'nao_configurado', mensagem: 'Segredo de revalidação ausente no servidor.' },
      { status: 500 }
    );
  }

  const enviado = req.headers.get('x-revalidate-secret');
  if (enviado !== segredo) {
    return NextResponse.json(
      { ok: false, erro: 'nao_autenticado', mensagem: 'Segredo inválido.' },
      { status: 401 }
    );
  }

  let slug: string | undefined;
  try {
    const corpo = await req.json();
    slug = typeof corpo?.slug === 'string' ? corpo.slug : undefined;
  } catch {
    // corpo vazio é aceitável: revalida tudo
  }

  const revalidados: string[] = [];

  // as tags cobrem listagem, categorias e artigos individuais
  revalidateTag(TAG_ARTIGOS);
  revalidateTag(TAG_CATEGORIAS);
  revalidados.push(`tag:${TAG_ARTIGOS}`, `tag:${TAG_CATEGORIAS}`);

  // a home e a página do artigo também são revalidadas por caminho, porque
  // suas rotas são geradas estaticamente e não dependem só do fetch
  revalidatePath('/');
  revalidados.push('/');

  if (slug) {
    revalidatePath(`/${slug}`);
    revalidados.push(`/${slug}`);
  }

  return NextResponse.json({
    ok: true,
    revalidados,
    em: new Date().toISOString(),
  });
}

/** GET só para conferir que a rota está de pé. Não revalida nada. */
export async function GET() {
  return NextResponse.json({
    ok: true,
    mensagem: 'Endpoint de revalidação ativo. Use POST com o header X-Revalidate-Secret.',
    configurado: Boolean(process.env.REVALIDATE_SECRET),
  });
}
