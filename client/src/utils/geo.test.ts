import { describe, expect, it } from 'vitest'
import { findCity, haversineKm, loadCities, parseCityInput, withinRadius } from './geo'

describe('geo', () => {
  it('lê a cidade com UF em vários formatos', () => {
    expect(parseCityInput('Campinas - SP')).toEqual({ name: 'Campinas', uf: 'SP' })
    expect(parseCityInput('campinas,sp')).toEqual({ name: 'campinas', uf: 'SP' })
    expect(parseCityInput('Rio de Janeiro')).toEqual({ name: 'Rio de Janeiro' })
  })

  it('encontra o município sem depender de acento ou maiúsculas', async () => {
    const cities = await loadCities()
    expect(cities.length).toBeGreaterThan(5500)
    expect(findCity(cities, 'sao paulo')?.uf).toBe('SP')
    expect(findCity(cities, 'Bom Jesus', 'PI')?.uf).toBe('PI')
    expect(findCity(cities, 'Cidade Inexistente')).toBeNull()
  })

  it('mede distâncias plausíveis (São Paulo–Campinas ≈ 85 km)', async () => {
    const cities = await loadCities()
    const d = haversineKm(findCity(cities, 'São Paulo', 'SP')!, findCity(cities, 'Campinas', 'SP')!)
    expect(d).toBeGreaterThan(75)
    expect(d).toBeLessThan(95)
  })

  it('filtra espaços pelo raio a partir da cidade buscada', async () => {
    const cities = await loadCities()
    const spaces = [
      { id: 'a', city: 'Barueri', state: 'SP' },
      { id: 'b', city: 'Cotia', state: 'SP' },
      { id: 'c', city: 'Campinas', state: 'SP' },
      { id: 'd', city: 'Rio de Janeiro', state: 'RJ' },
    ]
    expect(withinRadius(cities, spaces, 'São Paulo', 40)?.map((s) => s.id)).toEqual(['a', 'b'])
    expect(withinRadius(cities, spaces, 'São Paulo', 100)?.map((s) => s.id)).toEqual(['a', 'b', 'c'])
    expect(withinRadius(cities, spaces, 'Lugar Nenhum', 50)).toBeNull()
  })
})
