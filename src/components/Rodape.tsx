import Link from 'next/link';

/**
 * Rodapé — port literal do Footer.astro do site principal.
 *
 * Mesma estrutura, mesmas classes, mesmos links, mesma imagem lateral e mesmo
 * bloco legal. As únicas diferenças são obrigatórias: os links para o site
 * usam URL absoluta (o blog vive num subdomínio) e "Blog" fica como link
 * interno.
 *
 * Os dados da empresa estão duplicados aqui de propósito — o blog é um projeto
 * separado e não importa de `site-predialnet`. Se algum dado mudar lá,
 * atualize aqui também.
 */

const SITE = process.env.NEXT_PUBLIC_SITE_PRINCIPAL ?? 'https://www.predialnet.com.br';

const EMPRESA = {
  razaoSocial: 'Predlink Rede de Telecomunicações Ltda.',
  cnpj: '05.980.171/0001-48',
  anoFundacao: 1998,
  enderecoCompleto: 'Rua da Conceição, 188, sala 3108, Centro, Niterói - RJ - CEP: 24020-087',
};

const linkCls = 'text-[#555] underline md:no-underline hover:text-[#9c0004]';

export default function Rodape() {
  const { razaoSocial, cnpj, anoFundacao, enderecoCompleto } = EMPRESA;

  return (
    <footer className="font-sans text-[#3d3838]">
      {/* Área principal do rodapé */}
      <div className="bg-[#f0f0f0] px-6 sm:px-[8%] md:px-[12%] py-10">
        <div className="flex flex-col md:flex-row items-start gap-8">
          {/* Imagem lateral (metade da seção) */}
          <div className="md:w-1/2 h-auto shrink-0 md:self-stretch">
            <picture>
              <source media="(min-width: 768px)" srcSet="/rodape.webp" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/rodape_mobile_b.webp"
                alt="Central de atendimento Predialnet"
                width={900}
                height={244}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover rounded-md md:grayscale"
              />
            </picture>
          </div>

          {/* Links */}
          <div className="flex-1 grid grid-cols-2 gap-4 md:gap-6">
            {/* Coluna 1 */}
            <div className="flex flex-col gap-4 text-sm text-left md:text-right">
              <a href="https://minhaconta.predialnet.com.br" target="_blank" rel="noopener noreferrer" className={linkCls}>Minha conta</a>
              <a href="https://webmail.predialnet.com.br/index.php" target="_blank" rel="noopener noreferrer" className={linkCls}>Webmail</a>
              <a href={`${SITE}/#Plans`} className={linkCls}>Planos de internet</a>
              <a href={`${SITE}/#Telefone`} className={linkCls}>Planos de telefonia</a>
              <a href={`${SITE}/#App`} className={linkCls}>App Minha Predialnet</a>
            </div>

            {/* Coluna 2 */}
            <div className="flex flex-col gap-4 text-sm text-left md:text-right">
              <a href={`${SITE}/politica-de-privacidade`} className={linkCls}>Política de Privacidade</a>
              <a href={`${SITE}/relatorios`} className={linkCls}>Relatórios de Transparência<br />e Igualdade Salarial</a>
              <a href="https://www.consumidor.gov.br/pages/conteudo/publico/102" target="_blank" rel="noopener noreferrer" className={linkCls}>Código de defesa do consumidor</a>
              <a href={`${SITE}/documentos`} className={linkCls}>Regulamentos e contratos</a>
              <a href={`${SITE}/sobre`} className={linkCls}>Sobre a Predialnet<br />e dúvidas frequentes</a>
              <Link href="/" className={linkCls}>Blog</Link>
            </div>
          </div>
        </div>
      </div>

      {/* Barra inferior */}
      <div className="bg-[#f0f0f0] px-6 sm:px-[8%] md:px-[12%]">
        <hr className="border-t border-[#b0b0b0]" />

        <div className="py-10 hidden md:flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="text-xs text-[#555] leading-relaxed">
            <p>{razaoSocial} CNPJ: {cnpj}</p>
            <p>{enderecoCompleto}</p>
            <p>Provedor de internet por fibra óptica em Niterói, São Gonçalo, Itaboraí e Rio de Janeiro desde {anoFundacao}.</p>
            <p>Todos os direitos reservados. ©2026 &nbsp;·&nbsp; Site desenvolvido por Jump Marketing</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-fibra.png" alt="Predialnet Fibra" loading="lazy" decoding="async" className="h-8 object-contain" />
        </div>

        <div className="pt-5 pb-10 flex md:hidden flex-col md:flex-row items-center justify-between gap-3">
          <div className="text-[7px] md:text-xs text-[#555] leading-relaxed">
            <p>
              {razaoSocial} CNPJ: {cnpj} - {enderecoCompleto} - Provedor de internet por fibra
              óptica em Niterói, São Gonçalo, Itaboraí e Rio de Janeiro desde {anoFundacao}.
              Todos os direitos reservados. ©2026 &nbsp;·&nbsp; Site desenvolvido por Jump Marketing
            </p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-fibra.png" alt="Predialnet Fibra" loading="lazy" decoding="async" className="hidden md:block h-8 object-contain" />
        </div>
      </div>
    </footer>
  );
}
