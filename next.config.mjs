/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // As capas dos artigos vêm do appgw. Sem isto o <Image> recusa o domínio.
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'appgw.predialnet.com.br' },
      { protocol: 'https', hostname: 'www.predialnet.com.br' },
    ],
  },

  poweredByHeader: false,

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
      // Ficavam no vercel.json, que não aceita "headers" junto com "routes".
      { source: '/painel', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      {
        source: '/api/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Cache-Control', value: 'no-store' },
        ],
      },
    ];
  },
};

export default nextConfig;
