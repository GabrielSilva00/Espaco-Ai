import { useEffect, useState } from 'react'
import type { FeatureFlags } from '@/types'
import { api } from '@/services'

// Último valor conhecido: telas montadas depois (ex.: Entrar → Criar conta) já
// abrem com os botões certos, sem o Google "surgir" depois de carregar.
let cached: FeatureFlags | null = null

/** Flags do site (login social, crédito do rodapé), com cache em memória e atualização em segundo plano. */
export function useFeatureFlags(): FeatureFlags | null {
  const [flags, setFlags] = useState(cached)
  useEffect(() => {
    let alive = true
    api.settings
      .getFeatureFlags()
      .then((f) => {
        cached = f
        if (alive) setFlags(f)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  return flags
}
