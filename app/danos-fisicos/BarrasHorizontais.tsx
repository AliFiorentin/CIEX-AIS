export type ItemBarra = {
  rotulo: string
  /** undefined = sem dado (sem barra, nunca zero). */
  valor: number | undefined
  texto: string
  onClick?: () => void
}

/** Uma medida comparada entre os cenários: barra de um só matiz, valor escrito. */
export function BarrasHorizontais({
  titulo,
  cor,
  itens,
  className = "",
  escala,
}: {
  titulo: string
  cor: string
  itens: ItemBarra[]
  className?: string
  /** Máximo comum a vários gráficos; sem ele, cada um usa o próprio. */
  escala?: number
}) {
  const max = escala ?? Math.max(...itens.map((i) => i.valor ?? 0), 0)
  return (
    <figure
      className={`rounded-2xl border border-[#b3cdd8]/70 bg-white p-4 shadow-xs ${className}`}
    >
      <figcaption className="mb-3 text-[11px] font-black tracking-wider text-[#2f6a83] uppercase">
        {titulo}
      </figcaption>
      <ul className="space-y-3">
        {itens.map((i) => (
          <li key={i.rotulo} title={`${i.rotulo}: ${i.texto}`}>
            <div className="flex items-baseline justify-between gap-3 text-[12px]">
              {i.onClick ? (
                <button
                  type="button"
                  onClick={i.onClick}
                  className="text-left text-slate-700 underline-offset-2 hover:underline"
                >
                  {i.rotulo}
                </button>
              ) : (
                <span className="text-slate-700">{i.rotulo}</span>
              )}
              <span className="shrink-0 font-bold text-slate-800 tabular-nums">
                {i.texto}
              </span>
            </div>
            <div className="mt-1 h-2.5 rounded-r-[4px] bg-slate-100">
              {max > 0 && !!i.valor && (
                <div
                  className="h-full rounded-r-[4px]"
                  style={{
                    width: `max(${(i.valor / max) * 100}%, 2px)`,
                    backgroundColor: cor,
                  }}
                />
              )}
            </div>
          </li>
        ))}
      </ul>
    </figure>
  )
}
