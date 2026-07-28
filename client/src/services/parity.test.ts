import { describe, expect, it } from 'vitest'
import { mockApi } from './mock'
import { supabaseApi } from './supabase'

/**
 * A regra de ouro da arquitetura (CLAUDE.md): todo método da interface `Api`
 * precisa existir NAS DUAS implementações. Esquecer um lado só aparece em
 * runtime (`api.x.y is not a function`) — estes testes pegam em CI.
 */
type Bag = Record<string, unknown>

function shape(api: Bag): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const [ns, value] of Object.entries(api)) {
    if (value && typeof value === 'object') {
      out[ns] = Object.entries(value as Bag)
        .filter(([, v]) => typeof v === 'function')
        .map(([k]) => k)
        .sort()
    } else if (typeof value === 'function') {
      out[ns] = ['(função no topo)']
    }
  }
  return out
}

const mockShape = shape(mockApi as unknown as Bag)
const supaShape = shape(supabaseApi as unknown as Bag)

describe('paridade mock vs supabase', () => {
  it('os dois lados expõem os mesmos namespaces', () => {
    expect(Object.keys(supaShape).sort()).toEqual(Object.keys(mockShape).sort())
  })

  it.each(Object.keys(mockShape))('namespace "%s" tem os mesmos métodos', (ns) => {
    expect(supaShape[ns] ?? []).toEqual(mockShape[ns])
  })

  it('nenhum namespace está vazio', () => {
    for (const [ns, methods] of Object.entries(mockShape)) {
      expect(methods.length, `mock.${ns} sem métodos`).toBeGreaterThan(0)
      expect((supaShape[ns] ?? []).length, `supabase.${ns} sem métodos`).toBeGreaterThan(0)
    }
  })
})
