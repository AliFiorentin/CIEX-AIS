"use client"

import Link from "next/link"
import {
  ArrowLeft,
  Building2,
  GraduationCap,
  HeartPulse,
  House,
  Landmark,
  LandPlot,
  Route,
  Sprout,
  Users,
  Waves,
} from "lucide-react"
import { Section, SubTitle, DataTable, Note } from "@/components/doc-kit"
import { INTERVENCOES } from "@/lib/cenarios"
import { AVISO_BASES, AVISO_MAIO_2024_MAIS_50 } from "@/lib/avisos"
import { formatoBr } from "@/lib/formatos"
import { COR_RESIDENCIAS } from "@/lib/residencias"
import type {
  CenarioFisicoResumo,
  ResumoDanosFisicosData,
} from "../danos/get-data"
import { fmtBRL, fmtN, fmtPct } from "../danos/helpers"

const PRIMARY = "#1E404A"

const FAIXAS: { chave: string; rotulo: string; cor: string }[] = [
  { chave: "10-44", rotulo: "10–44 cm", cor: "#b8a1d9" },
  { chave: "45-64", rotulo: "45–64 cm", cor: "#4b0082" },
  { chave: "65-84", rotulo: "65–84 cm", cor: "#00ffff" },
  { chave: "85-104", rotulo: "85–104 cm", cor: "#00ff00" },
  { chave: "105-124", rotulo: "105–124 cm", cor: "#ffff00" },
  { chave: "125-144", rotulo: "125–144 cm", cor: "#ff7f00" },
  { chave: "145+", rotulo: "≥ 145 cm", cor: "#ff0000" },
]

/** Página dedicada de detalhamento de um único cenário de Danos Físicos em Rio Grande. */
export function CenarioFisicoView({
  cenario,
  resumo,
  onSelecionarCenario,
  onVoltarResumo,
}: {
  cenario: CenarioFisicoResumo
  resumo: ResumoDanosFisicosData
  onSelecionarCenario: (codigo: string) => void
  onVoltarResumo: () => void
}) {
  const { totais, cenarios, todosCenarios } = resumo
  const total = cenario.exposicaoTotal || 1

  // Se o cenário pertence a um dos 4 eventos com intervenção, carrega as 3 variantes do evento
  const variantesEvento = cenario.eventoId
    ? INTERVENCOES.map((i) => ({
        interv: i,
        dados: todosCenarios.find(
          (x) => x.eventoId === cenario.eventoId && x.intervencaoId === i.id
        ),
      })).filter(
        (x): x is { interv: (typeof INTERVENCOES)[number]; dados: CenarioFisicoResumo } =>
          !!x.dados
      )
    : []

  const itensIndice: [string, string][] = [
    ["#cen-exposicao", "1. Exposição Física"],
    ["#cen-residencias", "2. Residências (CEPAL)"],
    ["#cen-territorio", "3. Território e População"],
    ...(variantesEvento.length > 0
      ? ([["#cen-intervencoes", "4. Comparativo de Intervenções"]] as [
          string,
          string,
        ][])
      : []),
  ]

  return (
    <div className="mx-auto flex max-w-[1440px] items-start gap-8 px-6 py-10">
      {/* ── Sidebar (Índice fixo) ────────────────────────────────────────────── */}
      <aside className="hidden w-52 shrink-0 lg:block">
        <div className="sticky top-[56px] flex flex-col gap-3">
          <nav className="rounded-xl border border-[#c7d6d9] bg-white p-4 shadow-sm">
            <button
              type="button"
              onClick={onVoltarResumo}
              className="mb-3 flex w-full items-center gap-1.5 rounded-lg border border-[#b3cdd8] bg-[#eef5f7] px-2.5 py-1.5 text-[11px] font-bold text-[#1E404A] transition-colors hover:bg-[#dcebef]"
            >
              <ArrowLeft size={12} />
              Voltar ao Resumo
            </button>
            <p
              className="mb-2 text-[10px] font-black tracking-wider uppercase"
              style={{ color: PRIMARY }}
            >
              Índice
            </p>
            <ol className="flex flex-col gap-1">
              {itensIndice.map(([href, label]) => (
                <li key={href}>
                  <a
                    href={href}
                    className="block py-0.5 text-[11px] leading-snug font-medium underline-offset-4 transition-colors duration-150 hover:underline"
                    style={{ color: PRIMARY }}
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        {/* Barra rápida de seleção de cenário e variante */}
        <div className="mb-6 rounded-2xl border border-[#b3cdd8]/70 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onVoltarResumo}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E404A] underline-offset-2 hover:underline lg:hidden"
            >
              <ArrowLeft size={13} />
              Voltar ao Resumo
            </button>
            <span className="text-[10px] font-black tracking-wider text-slate-500 uppercase">
              Trocar cenário
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {cenarios.map((c) => {
              const ativo =
                c.eventoId && cenario.eventoId
                  ? c.eventoId === cenario.eventoId
                  : c.codigo === cenario.codigo
              return (
                <button
                  key={c.codigo}
                  type="button"
                  onClick={() => onSelecionarCenario(c.codigo)}
                  className="rounded-full border px-3 py-1 text-[11px] font-bold transition-all duration-150"
                  style={
                    ativo
                      ? {
                          backgroundColor: c.cor,
                          color: "#fff",
                          borderColor: c.cor,
                        }
                      : {
                          backgroundColor: "#fff",
                          color: "#475569",
                          borderColor: "#cbd5e1",
                        }
                  }
                >
                  {c.rotuloCurto}
                </button>
              )
            })}
          </div>

          {variantesEvento.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              <span className="text-[10px] font-black tracking-wider text-slate-500 uppercase">
                Intervenção:
              </span>
              {variantesEvento.map(({ interv, dados }) => {
                const on = dados.codigo === cenario.codigo
                return (
                  <button
                    key={interv.id}
                    type="button"
                    onClick={() => onSelecionarCenario(dados.codigo)}
                    className={`rounded-full border px-3 py-0.5 text-[11px] font-bold transition-colors ${
                      on
                        ? "border-[#1E404A] bg-[#1E404A] text-white"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:border-[#1E404A] hover:text-[#1E404A]"
                    }`}
                  >
                    {interv.rotulo}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* ═══ 1. EXPOSIÇÃO FÍSICA DO CENÁRIO ═══ */}
        <Section
          id="cen-exposicao"
          num="1"
          title={`Exposição Física: ${cenario.nome}`}
        >
          {cenario.nome.includes("+ 50%") && (
            <Note type="warning">{AVISO_MAIO_2024_MAIS_50}</Note>
          )}
          {cenario.eventoId && (
            <Note type="info">
              {AVISO_BASES(Number(cenario.eventoId.slice(0, 4)))}
            </Note>
          )}

          <div className="my-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div
              className="rounded-2xl border border-[#1E404A] p-4 text-white shadow-xs"
              style={{
                background:
                  "linear-gradient(135deg, #1E404A 0%, #255362 100%)",
              }}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-white/80 uppercase">
                <Waves size={13} strokeWidth={2.5} /> Exposição Total (teto)
              </div>
              <div className="mt-2 text-2xl font-black tabular-nums">
                {fmtBRL(cenario.exposicaoTotal)}
              </div>
              <div className="mt-1 text-[11px] text-white/80 tabular-nums">
                {fmtN(
                  cenario.nEmpresas + cenario.nEscolas + cenario.nSaude
                )}{" "}
                estabelecimentos atingidos
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#2563eb] uppercase">
                <Building2 size={13} strokeWidth={2.5} /> Empresas
              </div>
              <div className="mt-2 text-2xl font-black text-slate-800 tabular-nums">
                {fmtBRL(cenario.exposicaoEmpresas)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                <strong>{fmtN(cenario.nEmpresas)}</strong> de{" "}
                {fmtN(totais.empresas)} (
                {fmtPct(cenario.nEmpresas, totais.empresas)})
                {cenario.vinculos !== undefined &&
                  ` · ${fmtN(cenario.vinculos)} vínculos`}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#16a34a] uppercase">
                <GraduationCap size={13} strokeWidth={2.5} /> Educação
              </div>
              <div className="mt-2 text-2xl font-black text-slate-800 tabular-nums">
                {fmtBRL(cenario.exposicaoEducacao)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                <strong>{fmtN(cenario.nEscolas)}</strong> de{" "}
                {fmtN(totais.escolas)} escolas (
                {fmtPct(cenario.nEscolas, totais.escolas)})
                {cenario.matriculas !== undefined &&
                  ` · ${fmtN(cenario.matriculas)} alunos`}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#dc2626] uppercase">
                <HeartPulse size={13} strokeWidth={2.5} /> Saúde
              </div>
              <div className="mt-2 text-2xl font-black text-slate-800 tabular-nums">
                {fmtBRL(cenario.exposicaoSaude)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                <strong>{fmtN(cenario.nSaude)}</strong> de {fmtN(totais.saude)}{" "}
                unidades ({fmtPct(cenario.nSaude, totais.saude)})
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#b3cdd8]/70 bg-white p-5 shadow-xs">
            <SubTitle>Composição Setorial da Exposição</SubTitle>
            <div className="mt-3 flex h-4 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                style={{
                  width: `${(cenario.exposicaoEmpresas / total) * 100}%`,
                  backgroundColor: "#2563eb",
                }}
                title={`Empresas: ${fmtBRL(cenario.exposicaoEmpresas)}`}
              />
              <div
                style={{
                  width: `${(cenario.exposicaoEducacao / total) * 100}%`,
                  backgroundColor: "#16a34a",
                }}
                title={`Educação: ${fmtBRL(cenario.exposicaoEducacao)}`}
              />
              <div
                style={{
                  width: `${(cenario.exposicaoSaude / total) * 100}%`,
                  backgroundColor: "#dc2626",
                }}
                title={`Saúde: ${fmtBRL(cenario.exposicaoSaude)}`}
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-4 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-[#2563eb]" />
                <span>
                  Empresas: <strong>{fmtBRL(cenario.exposicaoEmpresas)}</strong>{" "}
                  ({((cenario.exposicaoEmpresas / total) * 100).toFixed(1)}%)
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-[#16a34a]" />
                <span>
                  Educação:{" "}
                  <strong>{fmtBRL(cenario.exposicaoEducacao)}</strong> (
                  {((cenario.exposicaoEducacao / total) * 100).toFixed(1)}%)
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-[#dc2626]" />
                <span>
                  Saúde: <strong>{fmtBRL(cenario.exposicaoSaude)}</strong> (
                  {((cenario.exposicaoSaude / total) * 100).toFixed(1)}%)
                </span>
              </div>
            </div>
          </div>
        </Section>

        {/* ═══ 2. RESIDÊNCIAS (CNEFE + CEPAL) ═══ */}
        <Section
          id="cen-residencias"
          num="2"
          title="Residências: Domicílios Atingidos e Dano (CEPAL)"
        >
          <Note type="info">
            Não somar com a exposição física acima: aqui é a estimativa média de
            dano da CEPAL (R$ 16.869,18 por moradia afetada em maio/2024),
            extrapolada para a mancha deste cenário. Apartamentos de andares altos
            contam como atingidos.
          </Note>
          {cenario.domicilios === undefined ? (
            <p className="text-sm text-slate-500">
              Dados de residências indisponíveis para este cenário.
            </p>
          ) : (
            <div className="my-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#b3cdd8]/70 bg-white p-4 shadow-xs">
                <div
                  className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase"
                  style={{ color: COR_RESIDENCIAS }}
                >
                  <House size={13} strokeWidth={2.5} /> Domicílios Atingidos
                </div>
                <div className="mt-2 text-2xl font-black text-slate-800 tabular-nums">
                  {fmtN(cenario.domicilios)}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                  {fmtPct(cenario.domicilios, totais.domicilios)} de{" "}
                  {fmtN(totais.domicilios)} domicílios
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                <div className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  Tipologia (CNEFE)
                </div>
                <div className="mt-2 text-lg font-black text-slate-800 tabular-nums">
                  {fmtN(cenario.casasOutros ?? 0)} casas
                </div>
                <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                  <strong>{fmtN(cenario.apartamentos ?? 0)}</strong>{" "}
                  apartamentos
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                <div
                  className="text-[11px] font-bold tracking-wider uppercase"
                  style={{ color: COR_RESIDENCIAS }}
                >
                  Dano Estimado (CEPAL)
                </div>
                <div className="mt-2 text-2xl font-black text-slate-800 tabular-nums">
                  {fmtBRL(cenario.danoResidencial ?? 0)}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  Extrapolação · fora do total
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                <div className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  Estrutura vs. Bens
                </div>
                <div className="mt-2 text-base font-black text-slate-800 tabular-nums">
                  {fmtBRL(cenario.danoEstrutura ?? 0)}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                  Bens domésticos:{" "}
                  <strong>{fmtBRL(cenario.danoBens ?? 0)}</strong>
                </div>
              </div>
            </div>
          )}
        </Section>

        {/* ═══ 3. TERRITÓRIO, INFRAESTRUTURA E POPULAÇÃO ═══ */}
        <Section
          id="cen-territorio"
          num="3"
          title="Território, Infraestrutura e População"
        >
          <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#7c3aed] uppercase">
                <Users size={13} strokeWidth={2.5} /> População Atingida
              </div>
              <div className="mt-2 text-2xl font-black text-slate-800 tabular-nums">
                {cenario.populacao !== undefined
                  ? fmtN(cenario.populacao)
                  : "—"}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                {cenario.populacao !== undefined
                  ? `${fmtPct(cenario.populacao, totais.populacao)} de ${fmtN(totais.populacao)} hab.`
                  : "WorldPop 2024"}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#e67e22] uppercase">
                <Route size={13} strokeWidth={2.5} /> Ruas Atingidas
              </div>
              <div className="mt-2 text-2xl font-black text-slate-800 tabular-nums">
                {cenario.ruas !== undefined ? fmtN(cenario.ruas) : "—"}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                {cenario.ruas !== undefined
                  ? `${fmtPct(cenario.ruas, totais.ruas)} de ${fmtN(totais.ruas)} logradouros`
                  : "Logradouros"}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#27ae60] uppercase">
                <LandPlot size={13} strokeWidth={2.5} /> Quadras e Terrenos
              </div>
              <div className="mt-2 text-xl font-black text-slate-800 tabular-nums">
                {cenario.quadras !== undefined ? fmtN(cenario.quadras) : "—"}{" "}
                quadras
              </div>
              <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                <strong>
                  {cenario.terrenos !== undefined
                    ? fmtN(cenario.terrenos)
                    : "—"}
                </strong>{" "}
                terrenos atingidos
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#6B8E23] uppercase">
                <Sprout size={13} strokeWidth={2.5} /> Agricultura & Patrimônio
              </div>
              <div className="mt-2 text-xl font-black text-slate-800 tabular-nums">
                {cenario.agriculturaHa !== undefined
                  ? `${formatoBr(cenario.agriculturaHa, 1)} ha`
                  : "—"}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                {cenario.patrimonio !== undefined && (
                  <span className="inline-flex items-center gap-1">
                    <Landmark size={11} />
                    <strong>{fmtN(cenario.patrimonio)}</strong> bens de
                    patrimônio
                  </span>
                )}
              </div>
            </div>
          </div>

          {cenario.areaHa !== undefined && cenario.areaPorFaixaHa && (
            <div className="rounded-2xl border border-[#b3cdd8]/70 bg-white p-5 shadow-xs">
              <SubTitle>
                Área Alagada por Faixa de Profundidade (
                {formatoBr(cenario.areaHa, 1)} ha
                {cenario.profMaxCm !== undefined
                  ? ` · lâmina máx. ${formatoBr(cenario.profMaxCm, 0)} cm`
                  : ""}
                )
              </SubTitle>
              <div className="mt-3 flex h-4 overflow-hidden rounded-full bg-slate-100">
                {FAIXAS.map(({ chave, rotulo, cor }) => {
                  const ha = cenario.areaPorFaixaHa?.[chave] ?? 0
                  return ha > 0 ? (
                    <div
                      key={chave}
                      title={`${rotulo}: ${formatoBr(ha, 1)} ha`}
                      style={{
                        width: `${(ha / Math.max(cenario.areaHa ?? 1, 1)) * 100}%`,
                        backgroundColor: cor,
                      }}
                    />
                  ) : null
                })}
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                {FAIXAS.map((f) => {
                  const ha = cenario.areaPorFaixaHa?.[f.chave] ?? 0
                  return (
                    <span key={f.chave} className="flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: f.cor }}
                      />
                      {f.rotulo}:{" "}
                      <strong className="tabular-nums">
                        {formatoBr(ha, 1)} ha
                      </strong>
                    </span>
                  )
                })}
              </div>
            </div>
          )}
        </Section>

        {/* ═══ 4. COMPARATIVO DE INTERVENÇÕES DO EVENTO ═══ */}
        {variantesEvento.length > 0 && (
          <Section
            id="cen-intervencoes"
            num="4"
            title="Comparativo com Intervenções neste Evento"
          >
            <p className="mb-4">
              Comparação entre a simulação sem intervenção, com diques e com
              diques + barragens para este mesmo evento.
            </p>
            <DataTable
              destaque={variantesEvento.findIndex(
                ({ dados }) => dados.codigo === cenario.codigo
              )}
              rows={[
                [
                  "Variante",
                  "Exposição (teto)",
                  "Empresas",
                  "Educação",
                  "Saúde",
                  "Domicílios",
                  "Dano CEPAL",
                  "População",
                  "Área (ha)",
                  "Ruas",
                ],
                ...variantesEvento.map(({ interv, dados }) => [
                  <button
                    key={interv.id}
                    type="button"
                    onClick={() => onSelecionarCenario(dados.codigo)}
                    className="text-left font-bold text-[#1E404A] underline-offset-2 hover:underline"
                  >
                    {interv.rotulo}
                  </button>,
                  <strong key="t">{fmtBRL(dados.exposicaoTotal)}</strong>,
                  `${fmtN(dados.nEmpresas)} (${fmtBRL(dados.exposicaoEmpresas)})`,
                  `${fmtN(dados.nEscolas)} (${fmtBRL(dados.exposicaoEducacao)})`,
                  `${fmtN(dados.nSaude)} (${fmtBRL(dados.exposicaoSaude)})`,
                  dados.domicilios !== undefined
                    ? fmtN(dados.domicilios)
                    : "—",
                  dados.danoResidencial !== undefined
                    ? fmtBRL(dados.danoResidencial)
                    : "—",
                  dados.populacao !== undefined ? fmtN(dados.populacao) : "—",
                  dados.areaHa !== undefined
                    ? formatoBr(dados.areaHa, 1)
                    : "—",
                  dados.ruas !== undefined ? fmtN(dados.ruas) : "—",
                ]),
              ]}
            />
            <Note type="info">
              Para ver as perdas operacionais interrompidas (DaLA), acesse{" "}
              <Link
                href="/perdas-operacionais"
                className="font-bold underline underline-offset-2"
              >
                Perdas Operacionais
              </Link>
              .
            </Note>
          </Section>
        )}
      </main>
    </div>
  )
}
