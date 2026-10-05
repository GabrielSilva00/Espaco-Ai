interface LegalDocProps {
  title: string
  updatedAt: string
  children: React.ReactNode
}

/** Layout de documento legal (Termos / Privacidade). */
export function LegalDoc({ title, updatedAt, children }: LegalDocProps) {
  return (
    <div className="container-page max-w-3xl py-12">
      <h1 className="text-3xl font-semibold">{title}</h1>
      <p className="mt-1 text-sm text-content-muted">Última atualização: {updatedAt}</p>
      <div className="mt-8 space-y-6 leading-relaxed text-content-muted [&_li]:ml-1 [&_strong]:text-content [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        {children}
      </div>
    </div>
  )
}

export function LegalSection({
  n,
  title,
  children,
}: {
  n: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section>
      <h2 className="mb-2 text-xl text-content">
        {n}. {title}
      </h2>
      <div className="space-y-2">{children}</div>
    </section>
  )
}
