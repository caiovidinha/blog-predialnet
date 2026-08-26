import Link from 'next/link';
import { SITE_PRINCIPAL } from '@/lib/api';

export default function NaoEncontrado() {
  return (
    <div className="px-6 sm:px-[8%] md:px-[12%] py-20 font-sans bg-chapa text-tinta min-h-[50vh]">
      <div className="max-w-xl">
        <p className="text-sm font-light text-[#6b6b6b] mb-1">Erro 404</p>
        <h1 className="text-[1.65rem] md:text-3xl leading-8 mb-3 font-light tracking-[-0.01em]">
          Não encontramos esta página
        </h1>
        <p className="text-base font-light text-tinta-suave mb-6">
          O endereço pode ter mudado ou o artigo pode ter sido removido.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/" className="py-3 px-6 rounded-sm text-xs text-white bg-marca hover:opacity-80 transition-opacity">
            Ir para o blog
          </Link>
          <a href={SITE_PRINCIPAL} className="py-3 px-6 rounded-sm text-xs border border-borda bg-white hover:border-marca hover:text-marca transition-colors">
            Ir para o site
          </a>
        </div>
      </div>
    </div>
  );
}
