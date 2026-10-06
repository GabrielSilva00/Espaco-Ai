import type { Booking, Contract, ContractTemplate, Space } from '@/types'
import { CANCELLATION_POLICY_LABELS, EVENT_TYPE_LABELS, PERIOD_HOURS, PERIOD_LABELS } from '@/utils/constants'
import { formatBRL, formatLongDate } from '@/utils/format'
import { previousDay } from '@/utils/pricing'
import { getPlatformFeeRate } from '@/utils/platformFee'

interface ContractDocumentProps {
  contract: Contract
  booking: Booking
  space: Space
  template: ContractTemplate | null
}

const DEFAULTS = {
  toleranceMinutes: 30,
  depositReleaseDays: 2,
  damageClause:
    'O LOCATÁRIO responde por quaisquer danos causados ao imóvel e equipamentos durante a locação.',
  additionalClauses: '',
}

/** Documento formal de locação — usado na visualização e no preview do checkout. */
export function ContractDocument({ contract, booking, space, template }: ContractDocumentProps) {
  const b = booking.breakdown
  const t = template ?? DEFAULTS
  const feePercent = Math.round(getPlatformFeeRate() * 100)
  const hostName = contract.hostName ?? 'Anfitrião'
  const hostDoc = contract.hostDoc ?? '—'
  const clientName = contract.clientName ?? 'Locatário'
  const clientDoc = contract.clientDoc ?? '—'
  // Horários vêm do período que o cliente contratou (Precificação do espaço); sem
  // horário cadastrado, vale a faixa padrão do período (PERIOD_HOURS).
  const periodPricing = space.pricing.find((p) => p.period === booking.period)
  const eveningPricing = space.pricing.find((p) => p.period === 'EVENING')
  const startsPrevEvening = booking.startsPreviousEvening ?? false
  const checkIn = startsPrevEvening
    ? `${eveningPricing?.checkIn ?? '18:00'} do dia anterior (${formatLongDate(previousDay(booking.date))})`
    : periodPricing?.checkIn
  const checkOut = periodPricing?.checkOut
  const addons = booking.addons ?? []
  const allowed = space.rules.filter((r) => r.isAllowed)
  const forbidden = space.rules.filter((r) => !r.isAllowed)
  // Numeração sequencial: cláusulas opcionais (regras, adicionais) não deixam buracos
  let clauseNo = 0
  const next = () => String(++clauseNo)
  return (
    <article className="contract-doc mx-auto max-w-3xl bg-white p-8 font-sans text-sm leading-relaxed text-content sm:p-12">
      <header className="border-b border-line pb-6 text-center">
        <h1 className="font-display text-lg sm:text-2xl">Contrato de Locação de Espaço para Evento</h1>
        <p className="mt-1 text-xs text-content-muted sm:text-sm">Nº {contract.contractNumber} · Intermediado por GFespaço</p>
      </header>

      <Clause n={next()} title="Das Partes">
        <p>
          <strong>LOCADOR(A):</strong> {hostName}, inscrito(a) sob o CPF/CNPJ {hostDoc}, doravante
          denominado(a) LOCADOR.
        </p>
        <p className="mt-2">
          <strong>LOCATÁRIO(A):</strong> {clientName}, inscrito(a) sob o CPF {clientDoc}, doravante
          denominado(a) LOCATÁRIO.
        </p>
      </Clause>

      <Clause n={next()} title="Do Objeto">
        <p>
          A locação do espaço <strong>{space.name}</strong>, situado em {space.address}, {space.city} –{' '}
          {space.state}, destinado à realização de evento do tipo{' '}
          <strong>{EVENT_TYPE_LABELS[booking.eventType]}</strong>, com capacidade para até{' '}
          {space.capacityStanding} convidados.
        </p>
      </Clause>

      <Clause n={next()} title="Da Data e do Período">
        <p>
          {booking.endDate && booking.endDate !== booking.date ? (
            <>
              O evento ocorrerá de <strong>{formatLongDate(booking.date)}</strong> a{' '}
              <strong>{formatLongDate(booking.endDate)}</strong>
            </>
          ) : (
            <>
              O evento ocorrerá em <strong>{formatLongDate(booking.date)}</strong>
            </>
          )}
          , no período{' '}
          <strong>
            {PERIOD_LABELS[booking.period]}
            {startsPrevEvening ? ' com início na noite do dia anterior' : ''}
          </strong>{' '}
          ({periodPricing?.checkIn && periodPricing?.checkOut
            ? `${periodPricing.checkIn}–${periodPricing.checkOut}`
            : PERIOD_HOURS[booking.period]}
          ), com {booking.guestsCount} convidados previstos. Tolerância de {t.toleranceMinutes}{' '}
          minutos.
          {checkIn && checkOut && <> Horário de entrada às {checkIn} e saída até {checkOut}.</>}
        </p>
      </Clause>

      <Clause n={next()} title="Dos Valores">
        <table className="mt-2 w-full border-collapse text-sm">
          <tbody>
            <Row label={`Locação (${PERIOD_LABELS[booking.period]})`} value={formatBRL(b.base)} />
            {(b.previousEveningBase ?? 0) > 0 && (
              <Row
                label={`Noite anterior (${formatLongDate(previousDay(booking.date))})`}
                value={formatBRL(b.previousEveningBase ?? 0)}
              />
            )}
            {b.weekendAdjustment > 0 && <Row label="Acréscimo de fim de semana" value={formatBRL(b.weekendAdjustment)} />}
            <Row label="Taxa de limpeza" value={formatBRL(b.cleaningFee)} />
            {addons.length > 0
              ? addons.map((a) => (
                  <Row
                    key={a.addonId}
                    label={`${a.name}${a.quantity > 1 ? ` (${a.quantity}×)` : ''}`}
                    value={formatBRL(a.price * a.quantity)}
                  />
                ))
              : b.addonsTotal > 0 && <Row label="Serviços adicionais" value={formatBRL(b.addonsTotal)} />}
            <Row label="TOTAL" value={formatBRL(b.total)} bold />
          </tbody>
        </table>
      </Clause>

      <Clause n={next()} title="Do Pagamento e do Repasse">
        <p>
          O pagamento é processado de forma segura pela plataforma GFespaço por meio do Mercado
          Pago. A GFespaço atua como <strong>intermediadora</strong> e retém, a título de taxa de
          serviço, o percentual de <strong>{feePercent}%</strong> sobre o valor da locação,
          repassando o valor restante ao LOCADOR. A reserva é confirmada somente após a aprovação
          do pagamento.
        </p>
        {booking.feeWaived && (
          <p className="mt-2">
            Nesta locação, por integrar a oferta de boas-vindas ao LOCADOR, <strong>não há
            retenção da taxa de serviço</strong>: o valor é repassado integralmente, descontada
            apenas a tarifa do processador de pagamento.
          </p>
        )}
      </Clause>

      <Clause n={next()} title="Da Caução">
        <p>
          Poderá ser exigida caução no valor de <strong>{formatBRL(space.depositAmount)}</strong>,
          pré-autorizada e liberada em até {t.depositReleaseDays} dia(s) úteis após o evento,
          descontados eventuais danos apurados.
        </p>
      </Clause>

      <Clause n={next()} title="Das Obrigações do LOCADOR">
        <p>
          Disponibilizar o espaço nas condições anunciadas e no período contratado, com a
          infraestrutura descrita neste instrumento, e prestar as informações necessárias à
          realização do evento.
        </p>
      </Clause>

      <Clause n={next()} title="Das Obrigações do LOCATÁRIO">
        <p>
          Utilizar o espaço exclusivamente para a finalidade contratada, respeitando as regras da
          casa, a capacidade máxima e os horários; zelar pela conservação do imóvel e dos
          equipamentos; e responder pelos atos de seus convidados.
        </p>
      </Clause>

      {space.rules.length > 0 && (
        <Clause n={next()} title="Das Regras do Espaço">
          <p>O LOCATÁRIO declara conhecer e se compromete a cumprir as regras do espaço:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {allowed.map((r) => (
              <li key={r.id}>Permitido: {r.description}</li>
            ))}
            {forbidden.map((r) => (
              <li key={r.id}>Não permitido: {r.description}</li>
            ))}
          </ul>
        </Clause>
      )}

      <Clause n={next()} title="Da Responsabilidade por Danos">
        <p>{t.damageClause}</p>
      </Clause>

      <Clause n={next()} title="Da Multa e da Rescisão">
        <p>
          O descumprimento de qualquer cláusula sujeita a parte infratora à reparação das perdas e
          danos apurados. A rescisão por iniciativa do LOCATÁRIO observará a Política de
          Cancelamento abaixo; a rescisão por culpa do LOCADOR enseja a devolução integral dos
          valores pagos pelo LOCATÁRIO.
        </p>
      </Clause>

      <Clause n={next()} title="Da Política de Cancelamento">
        <p>{CANCELLATION_POLICY_LABELS[contract.cancellationPolicy]}.</p>
      </Clause>

      <Clause n={next()} title="Da Proteção de Dados (LGPD)">
        <p>
          As partes tratarão os dados pessoais estritamente para a execução deste contrato, em
          conformidade com a Lei nº 13.709/2018 (LGPD), não os utilizando para finalidade diversa
          sem o devido consentimento.
        </p>
      </Clause>

      {t.additionalClauses && (
        <Clause n={next()} title="Das Cláusulas Adicionais">
          <p className="whitespace-pre-line">{t.additionalClauses}</p>
        </Clause>
      )}

      <Clause n={next()} title="Do Foro e da Assinatura Eletrônica">
        <p>
          As partes declaram a veracidade das informações prestadas e aceitam este instrumento por
          meio de <strong>assinatura eletrônica</strong>, reconhecendo sua plena validade jurídica.
          Fica eleito o foro da comarca de <strong>{space.city} – {space.state}</strong> para
          dirimir eventuais controvérsias oriundas deste contrato.
        </p>
      </Clause>

      <div className="mt-10 grid grid-cols-2 gap-8 pt-6">
        <Signature name={hostName} role="LOCADOR" signed={contract.signedByHostAt} />
        <Signature
          name={clientName}
          role="LOCATÁRIO"
          signed={contract.signedByClientAt}
          hash={contract.signatureHash}
        />
      </div>
    </article>
  )
}

function Clause({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="font-sans text-base font-semibold text-content">
        Cláusula {n}: {title}
      </h2>
      <div className="mt-1 text-content-muted">{children}</div>
    </section>
  )
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <tr className={bold ? 'border-t border-line font-semibold text-content' : 'text-content-muted'}>
      <td className="py-1.5">{label}</td>
      <td className="py-1.5 text-right">{value}</td>
    </tr>
  )
}

function Signature({
  name,
  role,
  signed,
  hash,
}: {
  name: string
  role: string
  signed: string | null
  hash?: string | null
}) {
  return (
    <div className="text-center">
      <div className="mb-1 border-b border-content pb-8" />
      <p className="font-medium">{name}</p>
      <p className="text-xs text-content-muted">{role}</p>
      {signed ? (
        <p className="mt-1 text-xs text-success">
          Assinado digitalmente em {formatLongDate(signed)}
          {hash && <span className="block font-mono text-xs text-content-muted">hash: {hash}</span>}
        </p>
      ) : (
        <p className="mt-1 text-xs text-accent-hover">Aguardando assinatura</p>
      )}
    </div>
  )
}
