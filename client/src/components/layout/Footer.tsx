import { Link } from 'react-router-dom'
import { Smartphone } from 'lucide-react'
import { Logo } from './Logo'
import type { SocialNetwork } from '@/types'
import { socialIcons } from '@/components/shared/BrandIcons'
import { useAsync } from '@/hooks/useAsync'
import { useFeatureFlags } from '@/hooks/useFeatureFlags'
import { api } from '@/services'
import { SOCIAL_NETWORKS } from '@/utils/social'
import { useInstallStore } from '@/stores/installStore'
import { useAuth } from '@/hooks/useAuth'

/** Colunas do rodapé. "Anuncie seu espaço" leva o anfitrião direto ao painel. */
const buildColumns = (listSpacePath: string) => [
  {
    title: 'Clientes',
    links: [
      { label: 'Buscar espaços', to: '/buscar' },
      { label: 'Como funciona', to: '/#como-funciona' },
      { label: 'Minhas reservas', to: '/minhas-reservas' },
    ],
  },
  {
    title: 'Anfitriões',
    links: [
      { label: 'Anuncie seu espaço', to: listSpacePath },
      { label: 'Painel do anfitrião', to: '/anfitriao/painel' },
    ],
  },
  {
    title: 'Ajuda',
    links: [
      { label: 'Central de ajuda', to: '/ajuda' },
      { label: 'Quem somos', to: '/quem-somos' },
    ],
  },
]

/** Só dígitos, para montar o link do WhatsApp (wa.me). */
const digits = (v: string) => v.replace(/\D/g, '')

export function Footer({ className }: { className?: string }) {
  const { data: contact } = useAsync(() => api.settings.getSiteContact(), [])
  const { data: social } = useAsync(() => api.settings.getSocialLinks(), [])
  const flags = useFeatureFlags()
  const { installed, install } = useInstallStore()
  const { listSpacePath } = useAuth()
  const columns = buildColumns(listSpacePath)
  const activeSocial = SOCIAL_NETWORKS.filter((n) => social?.[n.key]?.enabled && social[n.key].url)

  return (
    <footer data-navbar-dark className={`mt-auto bg-primary text-surface/80 ${className ?? ''}`}>
      <div className="container-page py-12">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-5">
          <div className="col-span-2 md:col-span-1">
            <Logo light tagline />
            <p className="mt-3 max-w-xs text-sm text-surface/60">
              O cenário ideal para o seu momento.
            </p>
            {!installed && (
              <button
                type="button"
                onClick={() => void install()}
                className="pressable mt-5 inline-flex h-10 items-center gap-2 rounded-full border border-white/25 px-4 text-sm font-semibold text-white transition-colors duration-fast hover:bg-white/10"
              >
                <Smartphone className="h-4 w-4" aria-hidden /> Baixar o app
              </button>
            )}
          </div>
          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="mb-3 font-sans text-sm font-semibold text-white">{col.title}</h3>
              <ul className="space-y-2">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link to={l.to} className="text-sm text-surface/70 transition-colors hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="col-span-2 min-w-0 md:col-span-1">
            <h3 className="mb-3 font-sans text-sm font-semibold text-white">Contato</h3>
            <ul className="space-y-2 text-sm text-surface/70">
              {contact?.email && (
                <li>
                  <a href={`mailto:${contact.email}`} className="break-words transition-colors hover:text-white">
                    {contact.email}
                  </a>
                </li>
              )}
              {contact?.phone && (
                <li>
                  <a href={`tel:${digits(contact.phone)}`} className="transition-colors hover:text-white">
                    {contact.phone}
                  </a>
                </li>
              )}
              {contact?.whatsapp && (
                <li>
                  <a
                    href={`https://wa.me/55${digits(contact.whatsapp)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-white"
                  >
                    WhatsApp: {contact.whatsapp}
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center">
          <p className="text-xs text-surface/50">
            © {new Date().getFullYear()} GFespaço ·{' '}
            <Link to="/termos" className="hover:text-white">Termos de uso</Link> ·{' '}
            <Link to="/privacidade" className="hover:text-white">Política de privacidade</Link>
            {flags?.developedBy && (
              <> · Desenvolvido por {flags.developedBy}</>
            )}
          </p>
          {activeSocial.length > 0 && (
            <div className="flex gap-3">
              {activeSocial.map(({ key, label }) => {
                const Icon = socialIcons[key as SocialNetwork]
                return (
                  <a
                    key={key}
                    href={social![key].url}
                    aria-label={label}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-surface/60 hover:text-white"
                  >
                    <Icon className="h-5 w-5" />
                  </a>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </footer>
  )
}
