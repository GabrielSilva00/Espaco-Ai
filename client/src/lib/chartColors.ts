/**
 * Cores para gráficos (Recharts recebe hex, não classes Tailwind).
 * Espelham os tokens de `tailwind.config.ts` — ao mudar a paleta lá, atualize aqui.
 */
export const chartColors = {
  series: '#185DB7', // accent
  seriesFill: 'rgba(24, 93, 183, 0.12)',
  grid: '#D9E4F0', // line
  axis: '#4B6177', // content-muted (AA)
  tooltipBorder: '#D9E4F0',
  text: '#13253A', // content
} as const
