"use client"

import { useEffect, useState } from "react"
import { Layers, LayoutGrid, Waves } from "lucide-react"
import { Banner } from "@/components/danos/Banner"
import { FisicosView } from "../danos/FisicosView"
import { ResumoFisicosView } from "./ResumoFisicosView"
import { CenarioFisicoView } from "./CenarioFisicoView"
import type { ResumoDanosFisicosData } from "../danos/get-data"
import type { ExposicaoMun } from "../danos/types"
import type { Comparativo } from "@/lib/comparativo"
import type { ResidenciasResumo } from "@/lib/residencias"

const PRIMARY = "#1E404A"
type Visao = "resumo" | "cenario" | "cotas"

/**
 * Página Danos Físicos:
 *  - "resumo"  -> Página inicial com a Visão Geral dos Cenários (padrão, como no BID)
 *  - "cenario" -> Página dedicada de um cenário específico (?cenario=<codigo>)
 *  - "cotas"   -> Análise altimétrica por cota do pico de 21/05/2024 (?visao=cotas)
 */
export function FisicosClient({
  resumoFisicos,
  expo,
  comparativo,
  residencias,
}: {
  resumoFisicos: ResumoDanosFisicosData
  expo: ExposicaoMun | null
  comparativo: Comparativo | null
  residencias?: ResidenciasResumo | null
}) {
  const [visao, setVisao] = useState<Visao>("resumo")
  const [cenarioCod, setCenarioCod] = useState<string>(
    resumoFisicos.cenarios.find((c) => c.codigo === "simulacao-maio-2024")
      ?.codigo ??
      resumoFisicos.cenarios[0]?.codigo ??
      ""
  )

  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    const cen = p.get("cenario")
    if (cen && resumoFisicos.todosCenarios.some((c) => c.codigo === cen)) {
      setCenarioCod(cen)
      setVisao("cenario")
    } else if (p.get("visao") === "cotas") {
      setVisao("cotas")
    }
  }, [resumoFisicos.todosCenarios])

  const atualizarUrl = (novaVisao: Visao, cod?: string) => {
    if (typeof window === "undefined") return
    const p = new URLSearchParams(window.location.search)
    p.delete("visao")
    p.delete("cenario")
    if (novaVisao === "cotas") p.set("visao", "cotas")
    if (novaVisao === "cenario" && cod) p.set("cenario", cod)
    const qs = p.toString()
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${qs ? `?${qs}` : ""}`
    )
  }

  const abrirResumo = () => {
    setVisao("resumo")
    atualizarUrl("resumo")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const abrirCenario = (cod: string) => {
    setCenarioCod(cod)
    setVisao("cenario")
    atualizarUrl("cenario", cod)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const abrirCotas = () => {
    setVisao("cotas")
    atualizarUrl("cotas")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const cenarioAtual =
    resumoFisicos.todosCenarios.find((c) => c.codigo === cenarioCod) ??
    resumoFisicos.cenarios[0]

  const subtitulo =
    visao === "resumo"
      ? "Resumo dos cenários de inundação, exposição física e dano residencial em Rio Grande (RS)"
      : visao === "cenario" && cenarioAtual
        ? `${cenarioAtual.nome} — exposição física, residências e infraestrutura em Rio Grande (RS)`
        : "Exposição por cota do pico de 21/05/2024 em Rio Grande (RS)"

  return (
    <div className="min-h-screen bg-[#eef3f4] font-sans text-slate-800">
      <Banner ativa="fisicos" titulo="Danos Físicos" subtitulo={subtitulo} />

      {/* ── Seletor de visão (sticky) ─────────────────────────────────────────── */}
      <div
        className="sticky top-0 z-30 border-b border-[#c7d6d9] bg-white/90 shadow-sm"
        style={{
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
        }}
      >
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-6 py-2.5">
          <span
            className="text-[10px] font-black tracking-wider uppercase"
            style={{ color: PRIMARY }}
          >
            Visualização
          </span>
          <div
            className="flex flex-wrap gap-1.5"
            role="tablist"
            aria-label="Visão de Danos Físicos"
          >
            {(
              [
                {
                  id: "resumo",
                  rotulo: "Resumo Geral",
                  icone: <LayoutGrid size={12} strokeWidth={2.5} />,
                  onClick: abrirResumo,
                },
                {
                  id: "cenario",
                  rotulo: "Por Cenário",
                  icone: <Layers size={12} strokeWidth={2.5} />,
                  onClick: () => abrirCenario(cenarioCod),
                },
                {
                  id: "cotas",
                  rotulo: "Por Cota (21/05/2024)",
                  icone: <Waves size={12} strokeWidth={2.5} />,
                  onClick: abrirCotas,
                },
              ] as const
            ).map((opt) => {
              const ativo = visao === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={ativo}
                  onClick={opt.onClick}
                  className="flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] font-black transition-all duration-150"
                  style={
                    ativo
                      ? {
                          backgroundColor: PRIMARY,
                          color: "#fff",
                          borderColor: PRIMARY,
                        }
                      : {
                          backgroundColor: "#fff",
                          color: "#64748b",
                          borderColor: "#e2e8f0",
                        }
                  }
                >
                  {opt.icone}
                  {opt.rotulo}
                </button>
              )
            })}
          </div>

          {visao === "cenario" && (
            <select
              aria-label="Selecionar cenário"
              value={cenarioAtual?.codigo ?? ""}
              onChange={(e) => abrirCenario(e.target.value)}
              className="rounded-full border border-[#b3cdd8] bg-white px-3 py-1 text-[11px] font-bold text-[#1E404A] focus:outline-none"
            >
              {resumoFisicos.todosCenarios.map((c) => (
                <option key={c.codigo} value={c.codigo}>
                  {c.rotuloCurto}
                </option>
              ))}
            </select>
          )}

          <span className="ml-auto hidden text-[10px] font-medium text-slate-500 sm:inline">
            {visao === "resumo"
              ? `${resumoFisicos.cenarios.length} cenários + 12 variantes de intervenção`
              : visao === "cenario" && cenarioAtual
                ? cenarioAtual.nome
                : "5 cotas do pico de 21/05/2024 (1,00 m a 2,6215 m)"}
          </span>
        </div>
      </div>

      {visao === "resumo" ? (
        <ResumoFisicosView
          resumo={resumoFisicos}
          comparativo={comparativo}
          residencias={residencias ?? null}
          abrirCenario={abrirCenario}
          irParaCotas={abrirCotas}
        />
      ) : visao === "cenario" && cenarioAtual ? (
        <CenarioFisicoView
          cenario={cenarioAtual}
          resumo={resumoFisicos}
          onSelecionarCenario={abrirCenario}
          onVoltarResumo={abrirResumo}
        />
      ) : (
        <FisicosView
          expo={expo}
          comparativo={comparativo}
          residencias={residencias ?? null}
        />
      )}
    </div>
  )
}
