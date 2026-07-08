import { Link } from 'react-router-dom'
import { Logo } from './Logo'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'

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

const columns = [
  {
    title: 'Clientes',
    links: [
      { label: 'Buscar espaços', to: '/buscar' },
      { label: 'Como funciona', to: '/#como-funciona' },
      { label: 'Minhas reservas', to: '/perfil' },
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
      { label: 'Quem somos', to: '/' },
      { label: 'Imprensa', to: '/' },
      { label: 'Carreiras', to: '/' },
    ],
  },
]

/** Só dígitos, para montar o link do WhatsApp (wa.me). */
const digits = (v: string) => v.replace(/\D/g, '')

export function Footer({ className }: { className?: string }) {
  const { data: contact } = useAsync(() => api.settings.getSiteContact(), [])

  return (
    <footer className={`mt-auto bg-primary text-surface/80 ${className ?? ''}`}>
      <div className="container-page py-12">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-5">
          <div className="col-span-2 md:col-span-1">
            <Logo light />
            <p className="mt-3 max-w-xs text-sm text-surface/60">
              O cenário ideal para o seu momento. Espaços para eventos em todo o Brasil.
            </p>
          </div>
          {columns.map((col) => (
            <div key={col.title}>
              <h4 className="mb-3 font-sans text-sm font-semibold text-white">{col.title}</h4>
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
          <div>
            <h4 className="mb-3 font-sans text-sm font-semibold text-white">Contato</h4>
            <ul className="space-y-2 text-sm text-surface/70">
              {contact?.email && (
                <li>
                  <a href={`mailto:${contact.email}`} className="transition-colors hover:text-white">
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
            © {new Date().getFullYear()} EspaçoAI ·{' '}
            <Link to="/termos" className="hover:text-white">Termos de uso</Link> ·{' '}
            <Link to="/privacidade" className="hover:text-white">Política de privacidade</Link>
          </p>
          <div className="flex gap-3">
            <a href="#" aria-label="Instagram" className="text-surface/60 hover:text-white">
              <IconInstagram className="h-5 w-5" />
            </a>
            <a href="#" aria-label="Facebook" className="text-surface/60 hover:text-white">
              <IconFacebook className="h-5 w-5" />
            </a>
            <a href="#" aria-label="LinkedIn" className="text-surface/60 hover:text-white">
              <IconLinkedin className="h-5 w-5" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
