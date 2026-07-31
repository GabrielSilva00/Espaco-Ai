import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { FullPageSpinner } from '@/components/shared/FullPageSpinner'
import { useAuth } from '@/hooks/useAuth'

/**
 * Destino do retorno do login social. Só aqui a sessão pendente leva a
 * /completar-cadastro — quem apenas abre /entrar ou /cadastrar continua na tela
 * que escolheu, podendo selecionar outra conta.
 */
export default function AuthCallback() {
  const { status } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  // O supabase-js troca o `code` da URL por sessão de forma assíncrona; sem esta
  // folga o estado inicial "guest" mandaria de volta ao login antes da hora.
  const [graceOver, setGraceOver] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setGraceOver(true), 3000)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (status === 'loading') return
    if (status === 'incomplete') {
      navigate('/completar-cadastro', { replace: true })
      return
    }
    if (status === 'authenticated') {
      navigate('/', { replace: true })
      return
    }

    const query = new URLSearchParams(location.search)
    const hash = new URLSearchParams(location.hash.replace(/^#/, ''))
    if (!graceOver && query.get('code')) return
    // Sem sessão: o provedor devolveu erro ou o usuário desistiu.
    const description = query.get('error_description') ?? hash.get('error_description')
    navigate(description ? `/entrar?error_description=${encodeURIComponent(description)}` : '/entrar', {
      replace: true,
    })
  }, [status, graceOver, navigate, location.search, location.hash])

  return <FullPageSpinner />
}
