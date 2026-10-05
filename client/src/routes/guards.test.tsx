import { describe, expect, it, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { GuestRoute, OnboardingRoute, ProtectedRoute } from './guards'
import { useAuthStore } from '@/stores/authStore'
import { makeUser } from '@/test/factories'
import type { User } from '@/types'

/** Coloca o authStore no estado desejado sem passar pela API. */
function setAuth(status: 'loading' | 'guest' | 'incomplete' | 'authenticated', user: User | null = null) {
  useAuthStore.setState({ status, user })
}

/**
 * Árvore de rotas equivalente à de `App.tsx`, com marcadores de texto em vez
 * das páginas reais — o que interessa é para onde cada guard manda o usuário.
 */
function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<div>HOME</div>} />
        <Route path="/entrar" element={<div>LOGIN</div>} />
        <Route path="/completar-cadastro-alvo" element={<div>ONBOARDING-ALVO</div>} />
        <Route path="/seja-anfitriao" element={<div>SEJA-ANFITRIAO</div>} />

        <Route element={<GuestRoute />}>
          <Route path="/cadastrar" element={<div>CADASTRO</div>} />
        </Route>

        <Route element={<OnboardingRoute />}>
          <Route path="/completar-cadastro" element={<div>COMPLETAR</div>} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route path="/perfil" element={<div>PERFIL</div>} />
        </Route>

        <Route element={<ProtectedRoute requireHost />}>
          <Route path="/anfitriao/painel" element={<div>PAINEL-HOST</div>} />
        </Route>

        <Route element={<ProtectedRoute requireAdmin />}>
          <Route path="/admin/taxa" element={<div>PAINEL-ADMIN</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  setAuth('guest', null)
})

describe('ProtectedRoute', () => {
  it('mostra spinner enquanto carrega a sessão', () => {
    setAuth('loading')
    const { container } = renderAt('/perfil')
    expect(screen.queryByText('PERFIL')).not.toBeInTheDocument()
    expect(screen.queryByText('LOGIN')).not.toBeInTheDocument()
    expect(container.textContent).not.toContain('HOME')
  })

  it('anônimo vai para /entrar', () => {
    renderAt('/perfil')
    expect(screen.getByText('LOGIN')).toBeInTheDocument()
  })

  it('sessão sem perfil vai para /completar-cadastro (tem precedência sobre o login)', () => {
    setAuth('incomplete')
    renderAt('/perfil')
    expect(screen.getByText('COMPLETAR')).toBeInTheDocument()
  })

  it('cliente autenticado acessa rota protegida comum', () => {
    setAuth('authenticated', makeUser('CLIENT'))
    renderAt('/perfil')
    expect(screen.getByText('PERFIL')).toBeInTheDocument()
  })
})

describe('ProtectedRoute requireHost', () => {
  it('CLIENT é mandado para /seja-anfitriao', () => {
    setAuth('authenticated', makeUser('CLIENT'))
    renderAt('/anfitriao/painel')
    expect(screen.getByText('SEJA-ANFITRIAO')).toBeInTheDocument()
  })

  it('HOST entra', () => {
    setAuth('authenticated', makeUser('HOST'))
    renderAt('/anfitriao/painel')
    expect(screen.getByText('PAINEL-HOST')).toBeInTheDocument()
  })

  it('BOTH entra', () => {
    setAuth('authenticated', makeUser('BOTH'))
    renderAt('/anfitriao/painel')
    expect(screen.getByText('PAINEL-HOST')).toBeInTheDocument()
  })

  it('ADMIN puro NÃO é host e é mandado para /seja-anfitriao', () => {
    setAuth('authenticated', makeUser('ADMIN'))
    renderAt('/anfitriao/painel')
    expect(screen.getByText('SEJA-ANFITRIAO')).toBeInTheDocument()
  })
})

describe('ProtectedRoute requireAdmin (acesso developer)', () => {
  it('ADMIN acessa o painel', () => {
    setAuth('authenticated', makeUser('ADMIN'))
    renderAt('/admin/taxa')
    expect(screen.getByText('PAINEL-ADMIN')).toBeInTheDocument()
  })

  it.each(['CLIENT', 'HOST', 'BOTH'] as const)('%s é mandado para a home', (role) => {
    setAuth('authenticated', makeUser(role))
    renderAt('/admin/taxa')
    expect(screen.getByText('HOME')).toBeInTheDocument()
  })

  it('anônimo vai para /entrar, não para a home', () => {
    renderAt('/admin/taxa')
    expect(screen.getByText('LOGIN')).toBeInTheDocument()
  })
})

describe('GuestRoute', () => {
  it('anônimo vê o cadastro', () => {
    renderAt('/cadastrar')
    expect(screen.getByText('CADASTRO')).toBeInTheDocument()
  })

  it('autenticado é mandado para a home', () => {
    setAuth('authenticated', makeUser('CLIENT'))
    renderAt('/cadastrar')
    expect(screen.getByText('HOME')).toBeInTheDocument()
  })

  it('sessão sem perfil continua no cadastro (pode escolher outra conta)', () => {
    setAuth('incomplete')
    renderAt('/cadastrar')
    expect(screen.getByText('CADASTRO')).toBeInTheDocument()
  })
})

describe('OnboardingRoute', () => {
  it('sessão sem perfil acessa', () => {
    setAuth('incomplete')
    renderAt('/completar-cadastro')
    expect(screen.getByText('COMPLETAR')).toBeInTheDocument()
  })

  it('autenticado é mandado para a home', () => {
    setAuth('authenticated', makeUser('CLIENT'))
    renderAt('/completar-cadastro')
    expect(screen.getByText('HOME')).toBeInTheDocument()
  })

  it('anônimo é mandado para /entrar', () => {
    renderAt('/completar-cadastro')
    expect(screen.getByText('LOGIN')).toBeInTheDocument()
  })
})
