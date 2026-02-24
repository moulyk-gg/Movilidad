import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        udec: {
          primary: '#007B3E',
          dark: '#00482B',
          accent: '#79C000',
          teal: '#00A99D'
        }
      },
      boxShadow: {
        soft: '0 12px 36px rgba(0, 72, 43, 0.12)'
      }
    }
  },
  plugins: []
} satisfies Config;

