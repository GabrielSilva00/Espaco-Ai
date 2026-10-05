import { LinkButton } from '@/components/ui'

export default function NotFound() {
  return (
    <div className="container-page flex flex-1 flex-col items-center justify-center py-24 text-center">
      <p className="font-display text-5xl font-bold text-accent">404</p>
      <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">Página não encontrada</h1>
      <p className="mt-2 max-w-md text-content-muted">
        O endereço que você buscou não existe ou foi movido.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <LinkButton to="/">Voltar para o início</LinkButton>
        <LinkButton to="/buscar" variant="secondary">
          Buscar espaços
        </LinkButton>
      </div>
    </div>
  )
}
