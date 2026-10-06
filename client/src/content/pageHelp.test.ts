import { describe, expect, it } from 'vitest'
import { findHelp } from './pageHelp'

describe('findHelp', () => {
  it.each([
    ['/anfitriao/painel', 'painel'],
    ['/anfitriao/calendario', 'calendario'],
    ['/anfitriao/financeiro', 'financeiro'],
    ['/anfitriao/clientes', 'clientes'],
    ['/anfitriao/espacos', 'espacos'],
    ['/anfitriao/espacos/novo', 'editor'],
    ['/anfitriao/espacos/abc/editar', 'editor'],
    ['/anfitriao/contratos', 'contratos'],
    ['/anfitriao/link-pagamento', 'link-pagamento'],
    ['/anfitriao/contrato-modelo', 'contrato-modelo'],
    ['/anfitriao/configuracoes', 'configuracoes'],
  ])('rota do painel %s usa a própria ajuda (%s)', (path, id) => {
    expect(findHelp(path)?.id).toBe(id)
  })

  it('perfil público do anfitrião continua com a sua ajuda', () => {
    expect(findHelp('/anfitriao/user-123')?.id).toBe('anfitriao-publico')
  })

  it('home não tem ajuda', () => {
    expect(findHelp('/')).toBeNull()
  })
})
