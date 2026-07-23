import { Link } from 'react-router-dom'
import { Logo } from './Logo'
import type { SocialNetwork } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { SOCIAL_NETWORKS } from '@/utils/social'

/** Ícones de marca em SVG inline (lucide-react removeu os brand icons). */
function IconInstagram(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.5" fill="currentColor" />
    </svg>
  )
}
function IconFacebook(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  )
}
function IconLinkedin(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect x="2" y="9" width="4" height="12" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  )
}
function IconYoutube(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="2" y="5" width="20" height="14" rx="4" />
      <path d="M10 9l5 3-5 3z" fill="currentColor" stroke="none" />
    </svg>
  )
}
function IconTwitter(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M4 4l16 16M20 4L4 20" />
    </svg>
  )
}
function IconTiktok(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M9 12a4 4 0 1 0 4 4V4c.5 2.5 2 4 4.5 4.2" />
    </svg>
  )
}
function IconWhatsapp(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M3 21l1.6-4.2A8 8 0 1 1 8.2 20L3 21z" />
      <path d="M9 9c0 3 3 6 6 6l1.3-1.6-2-1-1 1a5 5 0 0 1-2.6-2.6l1-1-1-2z" fill="currentColor" stroke="none" />
    </svg>
  )
}

/** Ícone por rede, na mesma convenção de SVG inline (lucide não tem brand icons). */
const socialIcons: Record<SocialNetwork, (props: React.SVGProps<SVGSVGElement>) => React.ReactElement> = {
  instagram: IconInstagram,
  facebook: IconFacebook,
  linkedin: IconLinkedin,
  youtube: IconYoutube,
  twitter: IconTwitter,
  tiktok: IconTiktok,
  whatsapp: IconWhatsapp,
}

const columns = [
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
      { label: 'Anuncie seu espaço', to: '/seja-anfitriao' },
      { label: 'Painel do anfitrião', to: '/anfitriao/painel' },
      { label: 'Central de ajuda', to: '/seja-anfitriao' },
    ],
  },
  {
    title: 'Sobre',
    links: [
      { label: 'Quem somos', to: '/quem-somos' },
    ],
  },
]

/** Só dígitos, para montar o link do WhatsApp (wa.me). */
const digits = (v: string) => v.replace(/\D/g, '')

export function Footer({ className }: { className?: string }) {
  const { data: contact } = useAsync(() => api.settings.getSiteContact(), [])
  const { data: social } = useAsync(() => api.settings.getSocialLinks(), [])
  const { data: flags } = useAsync(() => api.settings.getFeatureFlags(), [])
  const activeSocial = SOCIAL_NETWORKS.filter((n) => social?.[n.key]?.enabled && social[n.key].url)

  return (
    <footer className={`mt-auto bg-primary text-surface/80 ${className ?? ''}`}>
      <div className="container-page py-12">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-5">
          <div className="col-span-2 md:col-span-1">
            <Logo light />
            <p className="mt-3 max-w-xs text-sm text-surface/60">
              O cenário ideal para o seu momento.
            </p>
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
