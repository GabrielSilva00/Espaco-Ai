/**
 * Busca por raio: distância entre CIDADES, usando as coordenadas dos municípios do
 * IBGE (`data/municipios.json`, base kelvins/municipios-brasileiros, MIT). Não depende
 * da latitude/longitude de cada espaço, que o cadastro do anfitrião não preenche.
 * A base (~67 KB gzip) só é baixada quando alguém usa o raio.
 */
export interface City {
  name: string
  uf: string
  lat: number
  lng: number
}

type Row = [string, string, number, number]

let citiesPromise: Promise<City[]> | null = null

export function loadCities(): Promise<City[]> {
  citiesPromise ??= import('@/data/municipios.json').then((m) =>
    (m.default as Row[]).map(([name, uf, lat, lng]) => ({ name, uf, lat, lng })),
  )
  return citiesPromise
}

/** "São Paulo" → "sao paulo": sem acento, minúsculas, espaços únicos. */
export const normalizePlace = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

/** Aceita "Campinas", "Campinas - SP", "Campinas, SP" e "Campinas/SP". */
export function parseCityInput(input: string): { name: string; uf?: string } {
  const m = input.trim().match(/^(.*?)[\s]*[-,/][\s]*([a-zA-Z]{2})$/)
  if (m && m[1]) return { name: m[1].trim(), uf: m[2].toUpperCase() }
  return { name: input.trim() }
}

/** Município pelo nome (e UF, quando houver). Nome repetido sem UF: o primeiro da lista. */
export function findCity(cities: City[], name: string, uf?: string): City | null {
  const key = normalizePlace(name)
  if (!key) return null
  const matches = cities.filter((c) => normalizePlace(c.name) === key)
  if (!matches.length) return null
  return (uf && matches.find((c) => c.uf === uf.toUpperCase())) || matches[0]
}

/** Distância em linha reta (km) pela fórmula de haversine. */
export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/**
 * Filtra itens (espaços) cuja cidade fica a até `radiusKm` da cidade buscada.
 * `null` quando a cidade buscada não existe na base: quem chama cai no filtro por nome.
 */
export function withinRadius<T extends { city: string; state: string }>(
  cities: City[],
  items: T[],
  cityInput: string,
  radiusKm: number,
): T[] | null {
  const { name, uf } = parseCityInput(cityInput)
  const center = findCity(cities, name, uf)
  if (!center) return null
  return items.filter((item) => {
    const city = findCity(cities, item.city, item.state)
    // Cidade do espaço fora da base (digitada errada): só entra se for a própria cidade buscada
    if (!city) return normalizePlace(item.city) === normalizePlace(center.name)
    return haversineKm(center, city) <= radiusKm
  })
}

export const RADIUS_OPTIONS = [10, 25, 50, 100, 200] as const
