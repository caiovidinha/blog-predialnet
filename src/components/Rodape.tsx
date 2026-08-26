import { SITE_PRINCIPAL } from '@/lib/api';

/** Rodapé — mesma informação legal do site principal, links absolutos. */
export default function Rodape() {
  const ano = new Date().getFullYear();

  const links = [
    [
      { texto: 'Planos de internet', href: `${SITE_PRINCIPAL}/#Plans` },
      { texto: 'Planos de telefonia', href: `${SITE_PRINCIPAL}/telefonia` },
      { texto: 'Internet para empresas', href: `${SITE_PRINCIPAL}/empresa` },
      { texto: 'Minha conta', href: 'https://minhaconta.predialnet.com.br' },
    ],
    [
      { texto: 'Sobre a Predialnet', href: `${SITE_PRINCIPAL}/sobre` },
      { texto: 'Provedor licenciado Anatel', href: `${SITE_PRINCIPAL}/anatel` },
      { texto: 'Regulamentos e contratos', href: `${SITE_PRINCIPAL}/documentos` },
      { texto: 'Política de privacidade', href: `${SITE_PRINCIPAL}/politica-de-privacidade` },
    ],
  ];

  return (
    <footer className="font-sans text-[#3d3838] bg-[#f0f0f0]">
      <div className="px-6 sm:px-[8%] md:px-[12%] py-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <div className="col-span-2 md:col-span-2">
            <p className="text-sm font-light text-[#555] max-w-[42ch] leading-relaxed">
              O blog da Predialnet: conteúdo sobre internet, Wi-Fi e tecnologia
              para quem quer aproveitar melhor a própria conexão.
            </p>
            <a
              href={SITE_PRINCIPAL}
              className="inline-block mt-4 py-2.5 px-5 rounded-sm text-xs text-white bg-[#8a0005] hover:opacity-80 transition-opacity"
            >
              Conhecer os planos
            </a>
          </div>

          {links.map((coluna, i) => (
            <div key={i} className="flex flex-col gap-3 text-sm">
              {coluna.map((l) => (
                <a key={l.href} href={l.href} className="text-[#555] hover:text-[#9c0004] transition-colors">
                  {l.texto}
                </a>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="px-6 sm:px-[8%] md:px-[12%]">
        <hr className="border-t border-[#b0b0b0]" />
        <div className="py-8 text-xs text-[#555] leading-relaxed">
          <p>Predlink Rede de Telecomunicações Ltda. CNPJ: 05.980.171/0001-48</p>
          <p>Rua da Conceição, 188, sala 3108, Centro, Niterói - RJ - CEP: 24020-087</p>
          <p>
            Provedor de internet por fibra óptica em Niterói, São Gonçalo, Itaboraí e
            Rio de Janeiro desde 1998.
          </p>
          <p className="mt-1">Todos os direitos reservados. ©{ano}</p>
        </div>
      </div>
    </footer>
  );
}
