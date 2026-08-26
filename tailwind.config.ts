import type { Config } from 'tailwindcss';

/**
 * Espelha o tailwind.config.mjs do site principal.
 *
 * O remapeamento de fontWeight não é capricho: a Swis721 só tem os pesos 300 e
 * 400. Sem isto, classes como `font-semibold` caem em negrito sintético e o
 * texto fica visivelmente diferente do site.
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx,js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Swis721', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        roman: ['Swis721', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      fontWeight: {
        thin: '300',
        extralight: '300',
        light: '300',
        normal: '300',
        medium: '400',
        semibold: '400',
        bold: '400',
        extrabold: '400',
        black: '400',
      },
      colors: {
        marca: { DEFAULT: '#8a0005', claro: '#9c0004', escuro: '#5c0104' },
        tinta: { DEFAULT: '#3d3838', suave: '#666666', fraca: '#8b807b' },
        borda: '#dcdcdc',
        chapa: { DEFAULT: '#fafafa', card: '#f4f5f5', suave: '#ebebeb' },
      },
    },
  },
  plugins: [],
};

export default config;
