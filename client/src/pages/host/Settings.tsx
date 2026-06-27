import { useState } from 'react'
import { Button, Input, Select } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'

export default function Settings() {
  const { user } = useAuth()
  const [saved, setSaved] = useState(false)

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl">Configurações</h1>
      <p className="text-content-muted">Dados de recebimento e preferências de anfitrião.</p>

      <form
        className="mt-6 space-y-8"
        onSubmit={(e) => {
          e.preventDefault()
          setSaved(true)
          setTimeout(() => setSaved(false), 2500)
        }}
      >
        <section className="rounded-card border border-line bg-white p-5">
          <h2 className="mb-4 text-lg">Dados bancários</h2>
          <div className="space-y-3">
            <Select
              label="Tipo de pessoa"
              options={[
                { value: 'PF', label: 'Pessoa Física' },
                { value: 'PJ', label: 'Pessoa Jurídica' },
              ]}
              defaultValue="PJ"
            />
            <Input label="CPF / CNPJ" defaultValue="12.345.678/0001-90" />
            <div className="grid grid-cols-3 gap-3">
              <Input label="Banco" defaultValue="Banco do Brasil" />
              <Input label="Agência" defaultValue="1234-5" />
              <Input label="Conta" defaultValue="67890-1" />
            </div>
          </div>
        </section>

        <section className="rounded-card border border-line bg-white p-5">
          <h2 className="mb-4 text-lg">Perfil público</h2>
          <div className="space-y-3">
            <Input label="Nome de exibição" defaultValue={user?.name} />
            <Input label="E-mail de contato" type="email" defaultValue={user?.email} />
          </div>
        </section>

        <div className="flex items-center gap-3">
          <Button type="submit">Salvar configurações</Button>
          {saved && <span className="text-sm text-success">Configurações salvas!</span>}
        </div>
      </form>
    </div>
  )
}
