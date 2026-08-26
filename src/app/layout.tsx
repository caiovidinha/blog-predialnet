import type { Metadata } from 'next';
import './globals.css';
import { SITE, SITE_PRINCIPAL } from '@/lib/api';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: 'Blog Predialnet — dicas de internet, Wi-Fi e tecnologia',
    template: '%s — Blog Predialnet',
  },
  description:
    'Conteúdo para aproveitar melhor sua internet: como escolher a velocidade certa, melhorar o Wi-Fi, entender fibra óptica e resolver problemas de conexão.',
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    siteName: 'Blog Predialnet',
    url: SITE,
  },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  alternates: { canonical: SITE },
};

/**
 * O schema fica no layout para valer em todas as páginas.
 *
 * O `@id` do Organization aponta para o do SITE PRINCIPAL de propósito: para
 * o Google, blog e site são a mesma entidade. É a costura que evita o blog
 * virar uma marca paralela só por estar num subdomínio.
 */
const schema = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Blog',
      '@id': `${SITE}/#blog`,
      url: SITE,
      name: 'Blog Predialnet',
      description:
        'Conteúdo sobre internet, Wi-Fi e tecnologia para clientes e futuros clientes da Predialnet.',
      inLanguage: 'pt-BR',
      publisher: { '@id': `${SITE_PRINCIPAL}/#organization` },
    },
    {
      '@type': ['Organization', 'InternetServiceProvider'],
      '@id': `${SITE_PRINCIPAL}/#organization`,
      name: 'Predialnet',
      legalName: 'Predlink Rede de Telecomunicações Ltda.',
      taxID: '05.980.171/0001-48',
      foundingDate: '1998-07-31',
      url: SITE_PRINCIPAL,
      logo: { '@type': 'ImageObject', url: `${SITE_PRINCIPAL}/img/logo.png` },
      areaServed: ['Niterói', 'São Gonçalo', 'Rio de Janeiro', 'Itaboraí'].map((nome) => ({
        '@type': 'City',
        name: nome,
        containedInPlace: { '@type': 'State', name: 'Rio de Janeiro' },
      })),
      sameAs: ['https://instagram.com/predialnet', 'https://br.linkedin.com/company/predialnet'],
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="icon" href="/favicon.ico" />
        <link rel="preload" href="/fonts/Swis721 Lt BT Light.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href="/fonts/Swis721 BT Roman.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preconnect" href="https://appgw.predialnet.com.br" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      </head>
      <body className="bg-white text-tinta">{children}</body>
    </html>
  );
}
