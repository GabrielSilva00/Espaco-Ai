import type { Config } from 'tailwindcss'

/**
 * Design system "GFespaço" — direção "Caramelo" (calorosa, acolhedora).
 * ESTE ARQUIVO É A FONTE DA VERDADE DAS CORES: não duplique em CSS vars.
 *
 * Papéis:
 * - `accent`  → cor de AÇÃO (CTA, links, seleção). Texto branco sobre ela (5.2:1).
 * - `primary` → marrom da marca: superfícies escuras, texto forte, botão secundário sólido.
 * - `gold`    → dourado do logo, só decorativo (estrelas, ícones grandes) — nunca texto pequeno.
 * Contrastes conferidos (WCAG AA) contra branco, `surface` e `surface-alt`.
 */
const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    // Breakpoints (mobile-first)
    screens: {
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
    },
    extend: {
      colors: {
        primary: {
          DEFAULT: '#3A2417',
          light: '#5C3D2E',
        },
        accent: {
          // Caramelo: 5.2:1 com branco, 4.9:1 sobre surface — serve como texto/link também.
          DEFAULT: '#9E5C26',
          hover: '#8A4E1E',
          // Para texto de destaque em fundos claros tingidos (badges, alertas).
          strong: '#7A4519',
          soft: '#F6EADB',
        },
        gold: '#C4956A',
        surface: {
          DEFAULT: '#FBF8F3',
          alt: '#F3ECE2',
        },
        content: {
          DEFAULT: '#22160F',
          muted: '#6B5D52',
        },
        success: { DEFAULT: '#2B6E47', soft: '#E6F1EA' },
        warning: { DEFAULT: '#94600F', soft: '#FBF0DC' },
        error: { DEFAULT: '#B3423A', soft: '#FBE9E7' },
        line: {
          DEFAULT: '#E8DFD3',
          // Borda de controles de formulário (3.9:1 em branco — WCAG 1.4.11).
          strong: '#8F7E6B',
        },
        placeholder: '#6B5D52',
        focus: '#9E5C26',
        disabled: {
          bg: '#E4DCD1',
          fg: '#7E7064',
        },
      },
      fontFamily: {
        // Display com personalidade (Bricolage Grotesque) + corpo arredondado e legível (Figtree)
        display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
        sans: ['Figtree', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        // Escala fixa: 12/14/16/18/20/24/32/40/56/72 — não use text-[Npx]
        xs: ['0.75rem', { lineHeight: '1rem' }],
        sm: ['0.875rem', { lineHeight: '1.25rem' }],
        base: ['1rem', { lineHeight: '1.5rem' }],
        md: ['1.125rem', { lineHeight: '1.75rem' }],
        lg: ['1.25rem', { lineHeight: '1.75rem' }],
        xl: ['1.5rem', { lineHeight: '2rem' }],
        '2xl': ['2rem', { lineHeight: '2.375rem' }],
        '3xl': ['2.5rem', { lineHeight: '2.75rem' }],
        '4xl': ['3.5rem', { lineHeight: '3.625rem' }],
        '5xl': ['4.5rem', { lineHeight: '4.5rem' }],
      },
      borderRadius: {
        // Cantos generosos e consistentes: badge/botão em pílula, input 12, card 16, modal 24
        badge: '999px',
        input: '12px',
        card: '16px',
        modal: '24px',
      },
      boxShadow: {
        // Reservado para hover e camadas flutuantes (modal, menu) — não usar em tudo
        lift: '0 8px 24px -8px rgba(34,22,15,0.16)',
        modal: '0 24px 64px -12px rgba(34,22,15,0.28)',
        bar: '0 -1px 0 rgba(34,22,15,0.06), 0 -8px 24px -12px rgba(34,22,15,0.12)',
      },
      maxWidth: {
        content: '1240px',
      },
      transitionTimingFunction: {
        // ease-out forte para UI (entradas/saídas) e in-out para movimento na tela
        soft: 'cubic-bezier(0.23, 1, 0.32, 1)',
        move: 'cubic-bezier(0.77, 0, 0.175, 1)',
        drawer: 'cubic-bezier(0.32, 0.72, 0, 1)',
      },
      transitionDuration: {
        fast: '150ms',
        base: '200ms',
        slow: '300ms',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        // Menus nascem do gatilho (transform-origin vem do Radix), nunca de scale(0)
        'menu-in': {
          from: { opacity: '0', transform: 'scale(0.96)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        // Convite discreto para rolar: desce e volta, com pausa
        'scroll-hint': {
          '0%, 60%, 100%': { transform: 'translateY(0)' },
          '30%': { transform: 'translateY(5px)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 200ms cubic-bezier(0.23, 1, 0.32, 1)',
        'menu-in': 'menu-in 150ms cubic-bezier(0.23, 1, 0.32, 1)',
        'scroll-hint': 'scroll-hint 2.4s cubic-bezier(0.45, 0, 0.55, 1) infinite',
      },
    },
  },
  plugins: [],
}

export default config
