"use client"

import React from "react"
import { TabsContent } from "@/components/ui/tabs"
import { MetricInfoPopover } from "@/components/MetricInfoPopover"
import {
  INTERVENCOES,
  nomeEfetivo,
  temIntervencao,
  type IntervencaoId,
} from "@/lib/cenarios"
import { formatarEvitado, type TomEvitado } from "@/lib/comparativo"
import { calcPct, fmtBRL, formatoBr } from "@/lib/formatos"
import {
  GRADE_ATINGIDOS,
  GRADE_SEM_ATINGIDO,
  GRADE_SEM_DADO,
  GRADE_TOTAL,
  resultadoDoCenario,
  type ResidenciasResumo,
} from "@/lib/residencias"

const BRAND_GRADIENT = "linear-gradient(135deg, #1E404A 0%, #255362 100%)"
const COR_TOM: Record<TomEvitado, string> = {
  evitado: "#15803d",
  piora: "#b91c1c",
  neutro: "#64748b",
}
const FUNDO_TOM: Record<TomEvitado, string> = {
  evitado: "#dcfce7",
  piora: "#fee2e2",
  neutro: "#f1f5f9",
}

interface Props {
  resumo: ResidenciasResumo | null
  carregando: boolean
  erro: boolean
  cenario: string
  evento: string
  intervencao: IntervencaoId
  mostraImpacto: boolean
  cotasAtivo: boolean
  nCotasAtingidas: number
  camadaAtiva: boolean
}

function Nota({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-slate-200/80 bg-white/75 px-3 py-2 text-[10.5px] leading-snug text-slate-600">
      {children}
    </p>
  )
}

function Chip({ cor, rotulo }: { cor: string; rotulo: string }) {
  return (
    <span className="flex items-center gap-1">
      <i className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: cor }} />
      {rotulo}
    </span>
  )
}

function LegendaGrade({
  impacto,
  semDado,
}: {
  impacto: boolean
  semDado: boolean
}) {
  const paradas = impacto ? GRADE_ATINGIDOS : GRADE_TOTAL
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white/75 px-3 py-2 text-[10.5px] text-slate-600">
      <p className="mb-1 font-bold text-[#1E404A]">
        {impacto
          ? "Mapa: domicílios atingidos por célula de 100 m"
          : "Mapa: domicílios por célula de 100 m"}
      </p>
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {impacto && <Chip cor={GRADE_SEM_ATINGIDO} rotulo="nenhum" />}
        {paradas.map(([n, cor], i) => (
          <Chip
            key={n}
            cor={cor}
            rotulo={i === paradas.length - 1 ? `${n} ou mais` : String(n)}
          />
        ))}
        {semDado && <Chip cor={GRADE_SEM_DADO} rotulo="sem dado de cota" />}
      </div>
    </div>
  )
}

function DiferencaResidencias({
  resumo,
  evento,
  intervencao,
}: {
  resumo: ResidenciasResumo
  evento: string
  intervencao: IntervencaoId
}) {
  if (!temIntervencao(evento) || intervencao === "sem-intervencao") return null
  const sem = resultadoDoCenario(resumo, nomeEfetivo(evento, "sem-intervencao"), {
    ativo: false,
    k: 0,
  })
  const com = resultadoDoCenario(resumo, nomeEfetivo(evento, intervencao), {
    ativo: false,
    k: 0,
  })
  if (!sem || !com) return null

  const rotulo =
    INTERVENCOES.find((i) => i.id === intervencao)?.rotulo ?? intervencao
  const itens = [
    {
      titulo: "Domicílios atingidos",
      base: sem.domicilios,
      atual: com.domicilios,
      fmt: (v: number) => formatoBr(v, 0),
    },
    {
      titulo: "Dano CEPAL (est.)",
      base: sem.dano_brl,
      atual: com.dano_brl,
      fmt: fmtBRL,
    },
  ]

  return (
    <section
      className="flex flex-col gap-1.5 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-2"
      aria-label={`Diferença com ${rotulo}`}
    >
      <h4 className="flex items-baseline justify-between gap-2 text-[10px] font-black text-[#1E404A]">
        <span>Diferença com {rotulo}</span>
        <span className="text-[9px] font-medium text-slate-500">
          vs Sem intervenção
        </span>
      </h4>
      <div className="grid grid-cols-2 gap-1.5">
        {itens.map((it) => {
          const valor = it.base - it.atual
          const pct = it.base === 0 ? null : valor / it.base
          const { texto, tom } = formatarEvitado(valor, pct)
          const sinal = tom === "piora" ? "+" : tom === "evitado" ? "−" : ""
          const fracao =
            pct === null || !Number.isFinite(pct)
              ? 0
              : Math.min(Math.abs(pct), 1)
          return (
            <div
              key={it.titulo}
              className="rounded-xl border border-slate-200/80 bg-white/85 px-2.5 py-2 shadow-xs"
            >
              <div className="text-[9px] leading-tight font-bold tracking-wide text-slate-500 uppercase">
                {it.titulo}
              </div>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span
                  className="text-[14px] leading-none font-black tabular-nums"
                  style={{ color: COR_TOM[tom] }}
                >
                  {sinal}
                  {it.fmt(Math.abs(valor))}
                </span>
                {texto !== "—" && (
                  <span
                    className="rounded-full px-1.5 py-px text-[9px] leading-tight font-black tabular-nums"
                    style={{
                      color: COR_TOM[tom],
                      backgroundColor: FUNDO_TOM[tom],
                    }}
                  >
                    {texto}
                  </span>
                )}
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${fracao * 100}%`,
                    backgroundColor: COR_TOM[tom],
                  }}
                />
              </div>
              <div className="mt-1 flex flex-wrap justify-between gap-x-1.5 text-[8.5px] whitespace-nowrap text-slate-500 tabular-nums">
                <span>
                  sem{" "}
                  <strong className="text-slate-700">{it.fmt(it.base)}</strong>
                </span>
                <span>
                  com{" "}
                  <strong className="text-slate-700">{it.fmt(it.atual)}</strong>
                </span>
              </div>
            </div>
          )
        })}
      </div>
      <p className="text-[9px] leading-snug text-slate-500">
        Extrapolação pelo valor médio por moradia afetada da CEPAL (2024); fora
        da exposição física e das perdas DaLA.
      </p>
    </section>
  )
}

/** Aba Residências do Painel: exposição de domicílios particulares (CNEFE 2022) e dano estimado (CEPAL). */
export function ResidenciasTab({
  resumo,
  carregando,
  erro,
  cenario,
  evento,
  intervencao,
  mostraImpacto,
  cotasAtivo,
  nCotasAtingidas,
  camadaAtiva,
}: Props) {
  const resultado =
    resumo && mostraImpacto
      ? resultadoDoCenario(resumo, cenario, {
          ativo: cotasAtivo,
          k: nCotasAtingidas,
        })
      : null

  const indisponivel =
    erro || (!carregando && (!resumo || (mostraImpacto && !resultado)))
  const semDado = cotasAtivo ? (resumo?.cotas.sem_dado ?? 0) : 0

  return (
    <TabsContent
      value="residencias"
      className="mt-2 flex-1 overflow-y-auto pr-1 pb-2 data-[state=inactive]:hidden [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-track]:bg-transparent"
    >
      <div className="flex flex-col gap-2">
        {resumo && !cotasAtivo && (
          <DiferencaResidencias
            resumo={resumo}
            evento={evento}
            intervencao={intervencao}
          />
        )}

        {carregando ? (
          <Nota>Carregando dados de residências…</Nota>
        ) : indisponivel || !resumo ? (
          <Nota>Dados de residências indisponíveis.</Nota>
        ) : !resultado ? (
          <div className="overflow-hidden rounded-xl border border-white/60 shadow-xs">
            <div
              className="flex items-center justify-between px-3 py-1.5"
              style={{ background: BRAND_GRADIENT }}
            >
              <span className="text-[10px] font-black tracking-wider text-white uppercase">
                Domicílios Particulares
              </span>
              <MetricInfoPopover
                metricKey="residencias"
                corIcone="#ffffff"
                iconSize={11}
              />
            </div>
            <div className="bg-white/75 px-3 py-2.5">
              <div className="text-xl leading-tight font-black text-[#1E404A] tabular-nums">
                {formatoBr(resumo.total.domicilios)}
              </div>
              <div className="mt-0.5 text-[10px] font-medium text-slate-500">
                domicílios no município
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-slate-200/80 pt-2">
                <div>
                  <div className="text-[9.5px] font-bold text-slate-500 uppercase">
                    Casas e outros
                  </div>
                  <div className="text-sm font-black text-slate-800 tabular-nums">
                    {formatoBr(resumo.total.casas_outros)}
                  </div>
                  <div className="text-[9.5px] text-slate-500">no município</div>
                </div>
                <div>
                  <div className="text-[9.5px] font-bold text-slate-500 uppercase">
                    Apartamentos
                  </div>
                  <div className="text-sm font-black text-slate-800 tabular-nums">
                    {formatoBr(resumo.total.apartamentos)}
                  </div>
                  <div className="text-[9.5px] text-slate-500">no município</div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-white/60 shadow-xs">
            <div
              className="flex items-center justify-between px-3 py-1.5"
              style={{ background: BRAND_GRADIENT }}
            >
              <span className="text-[10px] font-black tracking-wider text-white uppercase">
                Domicílios Atingidos
              </span>
              <MetricInfoPopover
                metricKey="residencias"
                corIcone="#ffffff"
                iconSize={11}
              />
            </div>
            <div className="bg-white/75 px-3 py-2.5">
              <div className="text-xl leading-tight font-black text-[#1E404A] tabular-nums">
                {formatoBr(resultado.domicilios)}
              </div>
              <div className="mt-0.5 text-[10px] font-medium text-slate-500 tabular-nums">
                {calcPct(resultado.domicilios, resumo.total.domicilios)} de{" "}
                {formatoBr(resumo.total.domicilios)} domicílios
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-slate-200/80 pt-2">
                <div>
                  <div className="text-[9.5px] font-bold text-slate-500 uppercase">
                    Casas e outros
                  </div>
                  <div className="text-sm font-black text-slate-800 tabular-nums">
                    {formatoBr(resultado.casas_outros)}
                  </div>
                  <div className="text-[9.5px] text-slate-500">atingidos</div>
                </div>
                <div>
                  <div className="text-[9.5px] font-bold text-slate-500 uppercase">
                    Apartamentos
                  </div>
                  <div className="text-sm font-black text-slate-800 tabular-nums">
                    {formatoBr(resultado.apartamentos)}
                  </div>
                  <div className="text-[9.5px] text-slate-500">atingidos</div>
                </div>
              </div>
              <div className="mt-2.5 border-t border-dashed border-slate-300 pt-2">
                <div className="flex items-baseline justify-between gap-2 text-[10.5px] tabular-nums">
                  <span className="font-bold text-slate-600">
                    Dano estimado (CEPAL)
                  </span>
                  <span className="font-black text-[#1E404A]">
                    {fmtBRL(resultado.dano_brl)}
                  </span>
                </div>
                <div className="mt-0.5 flex items-baseline justify-between gap-2 text-[9.5px] text-slate-500 tabular-nums">
                  <span>Estrutura: {fmtBRL(resultado.dano_estrutura_brl)}</span>
                  <span>Bens: {fmtBRL(resultado.dano_bens_brl)}</span>
                </div>
                <p className="mt-1 text-[9.5px] leading-snug text-slate-500">
                  {resultado.tipo === "referencia"
                    ? "Referência CEPAL (2024) · não somar à exposição física nem às perdas DaLA."
                    : "Extrapolação pelo valor médio de 2024 (R$ 16.869/moradia) · fora da exposição física."}
                </p>
              </div>
            </div>
          </div>
        )}

        {semDado > 0 && (
          <Nota>
            {formatoBr(semDado)} domicílios estão fora da grade de cotas e não
            entram na contagem.
          </Nota>
        )}
        {camadaAtiva && (
          <LegendaGrade impacto={mostraImpacto} semDado={semDado > 0} />
        )}
        <Nota>
          Apartamentos de andares altos contam como atingidos. Inclui domicílios
          vagos e de uso ocasional.
        </Nota>
        <p className="px-1 text-[9.5px] text-slate-500">
          Fonte: CNEFE, Censo Demográfico 2022 (IBGE) e CEPAL (2024), Quadros 28
          e 31.
        </p>
      </div>
    </TabsContent>
  )
}
