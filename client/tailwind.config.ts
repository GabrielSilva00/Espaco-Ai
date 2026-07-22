import type { Config } from 'tailwindcss'

/**
 * Design system "EspaçoAI" — paleta quente/terrosa, anti-IA.
 * Cores expostas como CSS vars em globals.css para permitir theming e
 * uso direto em estilos inline pontuais (ex.: gradiente do overlay do vídeo).
 */
const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    // Breakpoints conforme spec (mobile-first)
    screens: {
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
    },
    extend: {
      colors: {
        primary: {
          DEFAULT: '#2C1810',
          light: '#5C3D2E',
        },
        accent: {
          DEFAULT: '#C4956A',
          // Antes #D4A574 (reprovava contraste com qualquer texto). #B8875C dá 5.6:1 com texto escuro.
          hover: '#B8875C',
          // Accent escuro para fundos que exigem TEXTO BRANCO (white sobre ele = 4.6:1 → AA).
          strong: '#8A5E38',
        },
        surface: {
          DEFAULT: '#FAF8F5',
          alt: '#F0EBE3',
        },
        content: {
          DEFAULT: '#1A1814',
          // Antes #8C8279 (3.2–3.6:1, reprovava AA p/ texto normal). #6A615A dá 5.1:1 / 4.6:1.
          muted: '#6A615A',
        },
        success: '#4A7C59',
        warning: '#9A6A15',
        error: '#B54B4B',
        line: {
          DEFAULT: '#E5DFD7',
          // Borda perceptível p/ controles de formulário (3.1:1 em surface — WCAG 1.4.11).
          strong: '#B9AFA2',
        },
        placeholder: '#6A615A',
        focus: '#2C1810',
        disabled: {
          bg: '#D8D2CA',
          fg: '#7A726A',
        },
      },
      fontFamily: {
        // Display casual-moderno (Outfit) + corpo neutro (Inter) — sem ar de convite social/casamento
        display: ['Outfit', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        // Escala intencional: 12/14/16/20/24/32/40/56
        xs: ['0.75rem', { lineHeight: '1rem' }],
        sm: ['0.875rem', { lineHeight: '1.25rem' }],
        base: ['1rem', { lineHeight: '1.5rem' }],
        lg: ['1.25rem', { lineHeight: '1.75rem' }],
        xl: ['1.5rem', { lineHeight: '2rem' }],
        '2xl': ['2rem', { lineHeight: '2.25rem' }],
        '3xl': ['2.5rem', { lineHeight: '2.75rem' }],
        '4xl': ['3.5rem', { lineHeight: '3.75rem' }],
      },
      borderRadius: {
        // Variado, nunca uniforme: badge/input 4px, card 8px, modal 16px
        badge: '4px',
        input: '4px',
        card: '8px',
        modal: '16px',
      },
      boxShadow: {
        // Reservado para hover e modais — não usar em tudo
        lift: '0 4px 12px rgba(0,0,0,0.06)',
        modal: '0 20px 50px rgba(26,24,20,0.18)',
      },
      maxWidth: {
        content: '1200px',
      },
      transitionTimingFunction: {
        soft: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        // Revela o logotipo da esquerda para a direita com fade, repetindo a cada 8s.
        // O reveal (~2,4s) ocupa 0→30% do ciclo; o resto segura o logo completo.
        'logo-reveal': {
          '0%': { clipPath: 'inset(0 100% 0 0)', opacity: '0' },
          '30%': { clipPath: 'inset(0 0 0 0)', opacity: '1' },
          '100%': { clipPath: 'inset(0 0 0 0)', opacity: '1' },
        },
      },
      animation: {
        'fade-in': 'fade-in 200ms ease',
        'logo-reveal': 'logo-reveal 8s cubic-bezier(0.22, 1, 0.36, 1) infinite',
      },
    },
  },
  plugins: [],
}

export default config
