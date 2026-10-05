/**
 * Cores para gráficos (Recharts recebe hex, não classes Tailwind).
 * Espelham os tokens de `tailwind.config.ts` — ao mudar a paleta lá, atualize aqui.
 */
export const chartColors = {
  series: '#9E5C26', // accent
  seriesFill: 'rgba(158, 92, 38, 0.12)',
  grid: '#E8DFD3', // line
  axis: '#6B5D52', // content-muted (AA)
  tooltipBorder: '#E8DFD3',
  text: '#22160F', // content
} as const
