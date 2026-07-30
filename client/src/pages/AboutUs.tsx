import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarCheck,
  FileText,
  HeartHandshake,
  MapPin,
  Search as SearchIcon,
  ShieldCheck,
  Store,
} from 'lucide-react'
import { Button } from '@/components/ui'

const pillars = [
  {
    icon: ShieldCheck,
    title: 'Pagamento garantido',
    text: 'O valor é processado com segurança pela plataforma e só é liberado ao anfitrião conforme as regras da reserva.',
  },
  {
    icon: FileText,
    title: 'Contrato digital',
    text: 'A cada reserva confirmada, um contrato de locação é gerado e assinado automaticamente — sem papelada.',
  },
  {
    icon: SearchIcon,
    title: 'Busca inteligente',
    text: 'Filtre por cidade, tipo de evento, data, número de convidados e infraestrutura para achar o espaço ideal.',
  },
  {
    icon: HeartHandshake,
    title: 'Suporte de verdade',
    text: 'Da primeira dúvida ao pós-evento, nosso time acompanha para que tudo saia como planejado.',
  },
]

const clientSteps = [
  { title: 'Busque e compare', text: 'Explore espaços por região e tipo de evento, com fotos, preços e avaliações reais.' },
  { title: 'Reserve online', text: 'Escolha a data e o período, pague com segurança e receba o contrato na hora.' },
  { title: 'Realize seu evento', text: 'Combine os detalhes com o anfitrião pelo chat e aproveite o dia.' },
]

const hostSteps = [
  { title: 'Anuncie de graça', text: 'Cadastre seu espaço com fotos, regras e preços em poucos minutos, sem custo.' },
  { title: 'Receba reservas', text: 'Gerencie disponibilidade pelo calendário e aprove reservas do seu jeito.' },
  { title: 'Ganhe com segurança', text: 'Pagamento e contrato ficam por nossa conta; você foca em receber bem.' },
]

export default function AboutUs() {
  return (
    <>
      {/* Hero */}
      <section className="bg-primary text-white">
        <div className="container-page py-16 sm:py-20">
          <div className="max-w-2xl">
            <p className="micro-label text-accent">Quem somos</p>
            <h1 className="mt-2 font-display text-3xl font-semibold leading-tight sm:text-[2.75rem]">
              O jeito simples de encontrar (e alugar) espaços para eventos
            </h1>
            <p className="mt-4 text-base text-white/80 sm:text-lg">
              A GFespaço é um marketplace que conecta quem procura um espaço para eventos a quem tem
              um espaço para alugar. Casamentos, festas, confraternizações, shows e produções — tudo
              em um só lugar, com pagamento garantido e contrato digital.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/buscar">
                <Button variant="accent" size="lg">
                  Explorar espaços <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/seja-anfitriao">
                <Button variant="secondary" size="lg">
                  Anunciar meu espaço
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Missão */}
      <section className="container-page py-14 sm:py-16">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="micro-label">Nossa missão</p>
            <h2 className="mt-1 text-2xl sm:text-3xl">Tirar a burocracia do caminho</h2>
            <p className="mt-4 leading-relaxed text-content-muted">
              Alugar um espaço para um evento sempre envolveu telefonemas, incertezas com contratos e
              pagamentos sem garantia. Nós reunimos busca, reserva, contrato e pagamento em uma única
              experiência online — transparente para o cliente e segura para o anfitrião.
            </p>
            <p className="mt-4 leading-relaxed text-content-muted">
              Assim, o cliente reserva com confiança e o anfitrião transforma seu espaço em uma nova
              fonte de renda, sem abrir mão de controle e segurança.
            </p>
          </div>
          <ul className="grid gap-5 rounded-card border border-line bg-white p-6 sm:grid-cols-2 sm:p-8">
            {pillars.map((p) => (
              <li key={p.title} className="flex gap-3">
                <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <p.icon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <h3 className="text-lg">{p.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-content-muted">{p.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Como funciona — cliente e anfitrião */}
      <section className="bg-surface-alt py-14 sm:py-16">
        <div className="container-page grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="flex items-center gap-2 text-2xl">
              <CalendarCheck className="h-6 w-6 text-accent" /> Para quem procura um espaço
            </h2>
            <ol className="mt-6 space-y-4">
              {clientSteps.map((s, i) => (
                <li key={s.title} className="flex gap-4 rounded-card border border-line bg-white p-4">
                  <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-lg">{s.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-content-muted">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <h2 className="flex items-center gap-2 text-2xl">
              <Store className="h-6 w-6 text-accent" /> Para quem tem um espaço
            </h2>
            <ol className="mt-6 space-y-4">
              {hostSteps.map((s, i) => (
                <li key={s.title} className="flex gap-4 rounded-card border border-line bg-white p-4">
                  <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-white">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-lg">{s.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-content-muted">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* CTA final */}
      <section className="container-page py-16">
        <div className="overflow-hidden rounded-modal bg-primary px-8 py-12 text-center text-white md:px-14 md:py-16">
          <MapPin className="mx-auto h-8 w-8 text-accent" />
          <h2 className="mt-3 text-2xl text-white sm:text-3xl">Pronto para o seu próximo evento?</h2>
          <p className="mx-auto mt-3 max-w-xl text-white/80">
            Encontre o espaço perfeito ou comece a receber reservas hoje mesmo. É rápido, seguro e
            sem complicação.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/buscar">
              <Button variant="accent" size="lg">
                Buscar espaços <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/seja-anfitriao">
              <Button variant="secondary" size="lg">
                Quero anunciar
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
