"use client"

import { useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  Building2,
  GraduationCap,
  HeartPulse,
  House,
  Route,
  Users,
  Waves,
  Wheat,
  type LucideIcon,
} from "lucide-react"
import { Section, SubTitle, DataTable, Note } from "@/components/doc-kit"
import type { Comparativo } from "@/lib/comparativo"
import { EVENTOS_SIMULACAO, INTERVENCOES, nomeEfetivo } from "@/lib/cenarios"
import {
  COR_RESIDENCIAS,
  resultadoDoCenario,
  type ResidenciasResumo,
} from "@/lib/residencias"
import type {
  CenarioFisicoResumo,
  ResumoDanosFisicosData,
} from "../danos/get-data"
import { fmtBRL, fmtN, fmtPct } from "../danos/helpers"
import { BarrasHorizontais } from "./BarrasHorizontais"
import { IntervencoesFisicos } from "./IntervencoesFisicos"

const PRIMARY = "#1E404A"
const CENARIO_PADRAO = "Simulação de Maio de 2024"

const CENARIOS_RESIDENCIAS_TABELA: string[] = [
  ...EVENTOS_SIMULACAO.flatMap((e) =>
    INTERVENCOES.map((i) => nomeEfetivo(e.nome, i.id))
  ),
  "Simulação de Maio de 2024 + 50%",
  "Nível da Lagoa + Chuva Acumulada – 16/05/2024",
]

interface CartaoDef {
  id: string
  titulo: string
  cor: string
  icone: LucideIcon
  valor: (c: CenarioFisicoResumo) => string
  detalhe: (
    c: CenarioFisicoResumo,
    t: ResumoDanosFisicosData["totais"]
  ) => string
}

const CARTOES: CartaoDef[] = [
  {
    id: "total",
    titulo: "Exposição física",
    cor: "#334155",
    icone: Waves,
    valor: (c) => fmtBRL(c.exposicaoTotal),
    detalhe: () => "empresas, educação e saúde (teto)",
  },
  {
    id: "empresas",
    titulo: "Empresas",
    cor: "#2563eb",
    icone: Building2,
    valor: (c) => fmtBRL(c.exposicaoEmpresas),
    detalhe: (c, t) =>
      `${fmtN(c.nEmpresas)} de ${fmtN(t.empresas)} (${fmtPct(c.nEmpresas, t.empresas)})`,
  },
  {
    id: "educacao",
    titulo: "Educação",
    cor: "#16a34a",
    icone: GraduationCap,
    valor: (c) => fmtBRL(c.exposicaoEducacao),
    detalhe: (c, t) =>
      `${fmtN(c.nEscolas)} de ${fmtN(t.escolas)} escolas (${fmtPct(c.nEscolas, t.escolas)})`,
  },
  {
    id: "saude",
    titulo: "Saúde",
    cor: "#dc2626",
    icone: HeartPulse,
    valor: (c) => fmtBRL(c.exposicaoSaude),
    detalhe: (c, t) =>
      `${fmtN(c.nSaude)} de ${fmtN(t.saude)} unidades (${fmtPct(c.nSaude, t.saude)})`,
  },
  {
    id: "residencias",
    titulo: "Residências (dano CEPAL)",
    cor: COR_RESIDENCIAS,
    icone: House,
    valor: (c) =>
      c.danoResidencial !== undefined ? fmtBRL(c.danoResidencial) : "—",
    detalhe: (c, t) =>
      c.domicilios !== undefined
        ? `${fmtN(c.domicilios)} de ${fmtN(t.domicilios)} domicílios (fora do total)`
        : "sem dado",
  },
  {
    id: "agricultura",
    titulo: "Agricultura",
    cor: "#6B8E23",
    icone: Wheat,
    valor: (c) =>
      c.agriculturaHa !== undefined
        ? `${c.agriculturaHa.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ha`
        : "—",
    detalhe: () => "lavoura temporária sob água",
  },
  {
    id: "ruas",
    titulo: "Ruas atingidas",
    cor: "#e67e22",
    icone: Route,
    valor: (c) => (c.ruas !== undefined ? fmtN(c.ruas) : "—"),
    detalhe: (c, t) =>
      c.ruas !== undefined
        ? `${fmtPct(c.ruas, t.ruas)} de ${fmtN(t.ruas)} logradouros`
        : "sem dado",
  },
  {
    id: "populacao",
    titulo: "População atingida",
    cor: "#7c3aed",
    icone: Users,
    valor: (c) => (c.populacao !== undefined ? fmtN(c.populacao) : "—"),
    detalhe: (c, t) =>
      c.populacao !== undefined
        ? `${fmtPct(c.populacao, t.populacao)} de ${fmtN(t.populacao)} hab.`
        : "sem dado",
  },
]

const fmtHa = (v: number | undefined) =>
  v === undefined
    ? "—"
    : `${v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ha`

/**
 * Página inicial (Resumo Geral) de Danos Físicos em Rio Grande: escolha de cenário para abrir
 * a página detalhada de cada um, resumo das camadas, comparativo horizontal, tabela consolidada,
 * residências (CNEFE + CEPAL) e intervenções.
 */
export function ResumoFisicosView({
  resumo,
  comparativo,
  residencias,
  abrirCenario,
  irParaCotas,
}: {
  resumo: ResumoDanosFisicosData
  comparativo: Comparativo | null
  residencias: ResidenciasResumo | null
  abrirCenario: (codigo: string) => void
  irParaCotas: () => void
}) {
  const [selecionado, setSelecionado] = useState<string>(CENARIO_PADRAO)
  const { cenarios, todosCenarios, totais } = resumo
  const ativo = cenarios.find((c) => c.nome === selecionado) ?? cenarios[0]

  const itensIndice: [string, string][] = [
    ["#escolha-cenario", "1. Escolha o cenário"],
    ["#resumo-cenario", "2. Resumo por Camada"],
    ["#comparativo-cenarios", "3. Comparativo dos Cenários"],
    ["#residencias-cenarios", "4. Residências (CEPAL)"],
    ["#c-intervencoes", "5. Intervenções e exposição evitada"],
  ]

  const codigoPorNome = (nome: string) =>
    todosCenarios.find((x) => x.nome === nome)?.codigo

  return (
    <div className="mx-auto flex max-w-[1440px] items-start gap-8 px-6 py-10">
      {/* ── Sidebar (Índice fixo) ────────────────────────────────────────────── */}
      <aside className="hidden w-52 shrink-0 lg:block">
        <div className="sticky top-[56px] flex flex-col gap-3">
          <nav className="rounded-xl border border-[#c7d6d9] bg-white p-4 shadow-sm">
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
            <button
              type="button"
              onClick={irParaCotas}
              className="mt-3 flex w-full items-center justify-between rounded-lg border border-[#b3cdd8] bg-[#eef5f7] px-2.5 py-1.5 text-[11px] font-bold text-[#1E404A] transition-colors hover:bg-[#dcebef]"
            >
              <span>Ver por cota (21/05)</span>
              <ArrowRight size={12} />
            </button>
          </nav>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        {/* ═══ 1. ESCOLHA O CENÁRIO (PÁGINA DEDICADA POR CENÁRIO) ═══ */}
        <Section
          id="escolha-cenario"
          num="1"
          title="Escolha um cenário para abrir o detalhamento"
        >
          <p className="mb-4">
            Clique em qualquer cenário abaixo para abrir a página completa
            daquele evento (com composição setorial, residências, infraestrutura,
            faixas de profundidade e variantes de intervenção), ou selecione{" "}
            <button
              type="button"
              onClick={irParaCotas}
              className="font-bold text-[#1E404A] underline underline-offset-2"
            >
              Por Cota (21/05/2024)
            </button>
            .
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {cenarios.map((c) => (
              <button
                key={c.codigo}
                type="button"
                onClick={() => abrirCenario(c.codigo)}
                className="hover-lift group flex flex-col rounded-2xl border border-[#b3cdd8]/70 border-l-[6px] bg-white px-4 py-3.5 text-left shadow-xs transition-all hover:border-[#1E404A]"
                style={{ borderLeftColor: c.cor }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs leading-snug font-black text-slate-800">
                    {c.rotuloCurto}
                  </span>
                  <ArrowRight
                    size={14}
                    className="mt-0.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#1E404A]"
                  />
                </div>
                <span className="mt-2 text-xl leading-none font-black text-[#1E404A] tabular-nums">
                  {fmtBRL(c.exposicaoTotal)}
                </span>
                <span className="mt-1 text-[11px] text-slate-500 tabular-nums">
                  Exposição física (teto)
                  {c.domicilios !== undefined &&
                    ` · ${fmtN(c.domicilios)} domicílios`}
                </span>
              </button>
            ))}

            <button
              type="button"
              onClick={irParaCotas}
              className="hover-lift group flex flex-col rounded-2xl border border-[#b3cdd8]/70 border-l-[6px] bg-white px-4 py-3.5 text-left shadow-xs transition-all hover:border-[#1E404A]"
              style={{ borderLeftColor: "#0891b2" }}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs leading-snug font-black text-slate-800">
                  Simulação por Cotas (21/05/2024)
                </span>
                <ArrowRight
                  size={14}
                  className="mt-0.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#1E404A]"
                />
              </div>
              <span className="mt-2 text-xl leading-none font-black text-[#0891b2]">
                1,00 a 2,62 m
              </span>
              <span className="mt-1 text-[11px] text-slate-500">
                5 níveis d&rsquo;água · mapa e detalhe por cota
              </span>
            </button>
          </div>
        </Section>

        {/* ═══ 2. RESUMO POR CAMADA DO CENÁRIO EM DESTAQUE ═══ */}
        <Section
          id="resumo-cenario"
          num="2"
          title="Resumo dos Cenários de Danos Físicos"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label="Cenário em destaque"
            >
              {cenarios.map((c) => {
                const on = c.nome === ativo?.nome
                return (
                  <button
                    key={c.codigo}
                    type="button"
                    onClick={() => setSelecionado(c.nome)}
                    className="rounded-full border px-3 py-1 text-[11px] font-bold transition-all duration-150"
                    style={
                      on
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
            {ativo && (
              <button
                type="button"
                onClick={() => abrirCenario(ativo.codigo)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1E404A] px-3.5 py-1.5 text-[11px] font-bold text-white shadow-xs transition-colors hover:bg-[#255362]"
              >
                Abrir {ativo.rotuloCurto}
                <ArrowRight size={12} />
              </button>
            )}
          </div>

          {ativo && (
            <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {CARTOES.map((card) => {
                const Icone = card.icone
                return (
                  <div
                    key={card.id}
                    className="rounded-2xl border border-[#b3cdd8]/70 bg-white px-5 py-4 shadow-xs"
                  >
                    <p className="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-[#2f6a83] uppercase">
                      <Icone
                        size={14}
                        strokeWidth={2.5}
                        style={{ color: card.cor }}
                        aria-hidden
                      />
                      {card.titulo}
                    </p>
                    <p className="mt-2 text-2xl leading-none font-black text-slate-800 tabular-nums">
                      {card.valor(ativo)}
                    </p>
                    <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
                      {card.detalhe(ativo, totais)}
                    </p>
                  </div>
                )
              })}
            </div>
          )}

          <Note type="warning">
            <strong>
              Exposição física é o teto do dano, não perda líquida.
            </strong>{" "}
            Sem profundidade contínua nas manchas binárias, cada empresa, escola
            ou unidade de saúde entra com 100% do seu valor de reposição
            (CUB/RS + conteúdo). O <strong>dano residencial (CEPAL)</strong> é a
            extrapolação da média observada em maio/2024 (R$ 16.869,18/moradia)
            e <strong>não entra</strong> na soma da exposição física nem nas{" "}
            <Link
              href="/perdas-operacionais"
              className="font-bold underline underline-offset-2"
            >
              Perdas Operacionais (DaLA)
            </Link>
            .
          </Note>
        </Section>

        {/* ═══ 3. COMPARATIVO ENTRE TODOS OS CENÁRIOS ═══ */}
        <Section
          id="comparativo-cenarios"
          num="3"
          title="Comparativo entre Todos os Cenários"
        >
          <p className="mb-4">
            Todos os cenários avaliados em Rio Grande, por camada. Clique em
            qualquer cenário para abrir sua página detalhada.
          </p>

          <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <BarrasHorizontais
              titulo="Exposição física total (R$)"
              cor="#1E404A"
              itens={cenarios.map((c) => ({
                rotulo: c.rotuloCurto,
                valor: c.exposicaoTotal,
                texto: fmtBRL(c.exposicaoTotal),
                onClick: () => abrirCenario(c.codigo),
              }))}
            />
            <BarrasHorizontais
              titulo="Empresas (valor exposto)"
              cor="#2563eb"
              itens={cenarios.map((c) => ({
                rotulo: c.rotuloCurto,
                valor: c.exposicaoEmpresas,
                texto: fmtBRL(c.exposicaoEmpresas),
                onClick: () => abrirCenario(c.codigo),
              }))}
            />
            <BarrasHorizontais
              titulo="Educação (valor exposto)"
              cor="#16a34a"
              itens={cenarios.map((c) => ({
                rotulo: c.rotuloCurto,
                valor: c.exposicaoEducacao,
                texto: fmtBRL(c.exposicaoEducacao),
                onClick: () => abrirCenario(c.codigo),
              }))}
            />
            <BarrasHorizontais
              titulo="Saúde (valor exposto)"
              cor="#dc2626"
              itens={cenarios.map((c) => ({
                rotulo: c.rotuloCurto,
                valor: c.exposicaoSaude,
                texto: fmtBRL(c.exposicaoSaude),
                onClick: () => abrirCenario(c.codigo),
              }))}
            />
            <BarrasHorizontais
              titulo="Dano residencial (CEPAL)"
              cor={COR_RESIDENCIAS}
              itens={cenarios.map((c) => ({
                rotulo: c.rotuloCurto,
                valor: c.danoResidencial,
                texto:
                  c.danoResidencial !== undefined
                    ? fmtBRL(c.danoResidencial)
                    : "—",
                onClick: () => abrirCenario(c.codigo),
              }))}
            />
            <BarrasHorizontais
              titulo="População atingida (WorldPop)"
              cor="#7c3aed"
              itens={cenarios.map((c) => ({
                rotulo: c.rotuloCurto,
                valor: c.populacao,
                texto: c.populacao !== undefined ? fmtN(c.populacao) : "—",
                onClick: () => abrirCenario(c.codigo),
              }))}
            />
          </div>

          <SubTitle>Tabela consolidada por cenário</SubTitle>
          <DataTable
            destaque={cenarios.findIndex((c) => c.nome === ativo?.nome)}
            rows={[
              [
                "Cenário",
                "Exposição física",
                "Empresas",
                "Educação",
                "Saúde",
                "Domicílios",
                "Dano residencial",
                "População",
                "Ruas",
                "Área agrícola",
              ],
              ...cenarios.map((c) => [
                <button
                  key="n"
                  type="button"
                  onClick={() => abrirCenario(c.codigo)}
                  className="text-left font-bold text-[#1E404A] underline underline-offset-2"
                >
                  {c.rotuloCurto}
                </button>,
                <strong key="t" className="text-slate-900">
                  {fmtBRL(c.exposicaoTotal)}
                </strong>,
                `${fmtN(c.nEmpresas)} (${fmtBRL(c.exposicaoEmpresas)})`,
                `${fmtN(c.nEscolas)} (${fmtBRL(c.exposicaoEducacao)})`,
                `${fmtN(c.nSaude)} (${fmtBRL(c.exposicaoSaude)})`,
                c.domicilios !== undefined ? fmtN(c.domicilios) : "—",
                c.danoResidencial !== undefined
                  ? fmtBRL(c.danoResidencial)
                  : "—",
                c.populacao !== undefined ? fmtN(c.populacao) : "—",
                c.ruas !== undefined ? fmtN(c.ruas) : "—",
                fmtHa(c.agriculturaHa),
              ]),
            ]}
          />
        </Section>

        {/* ═══ 4. RESIDÊNCIAS POR CENÁRIO (INCLUINDO INTERVENÇÕES) ═══ */}
        <Section
          id="residencias-cenarios"
          num="4"
          title="Residências: Domicílios Atingidos e Dano (CEPAL)"
        >
          <Note type="info">
            Não somar com a exposição física acima: aqui é a estimativa média de
            dano da CEPAL (R$ 16.869,18 por moradia afetada, estrutura e bens),
            não valor de reposição a 100%.
          </Note>
          {!residencias ? (
            <p className="text-sm text-slate-500">
              Dados de residências indisponíveis.
            </p>
          ) : (
            <>
              <DataTable
                rows={[
                  [
                    "Cenário",
                    "Domicílios",
                    "Casas e outros",
                    "Apartamentos",
                    "Estrutura",
                    "Bens",
                    "Dano (CEPAL)",
                  ],
                  ...CENARIOS_RESIDENCIAS_TABELA.map((cen) => {
                    const r = resultadoDoCenario(residencias, cen, {
                      ativo: false,
                      k: 0,
                    })
                    const cod = codigoPorNome(cen)
                    if (!r) return [cen, "—", "—", "—", "—", "—", "—"]
                    return [
                      cod ? (
                        <button
                          key="c"
                          type="button"
                          onClick={() => abrirCenario(cod)}
                          className="text-left font-bold text-[#1E404A] underline underline-offset-2"
                        >
                          {cen}
                        </button>
                      ) : (
                        cen
                      ),
                      fmtN(r.domicilios),
                      fmtN(r.casas_outros),
                      fmtN(r.apartamentos),
                      fmtBRL(r.dano_estrutura_brl),
                      fmtBRL(r.dano_bens_brl),
                      fmtBRL(r.dano_brl),
                    ]
                  }),
                ]}
              />
              <p className="text-[11px] text-slate-500">
                Rio Grande: {fmtN(residencias.total.domicilios)} domicílios
                particulares ({fmtN(residencias.total.casas_outros)} casas e
                outros; {fmtN(residencias.total.apartamentos)} apartamentos).
                Fonte: CNEFE/Censo 2022 (IBGE) e CEPAL (2024), Quadros 28 e 31.
              </p>
            </>
          )}
        </Section>

        {/* ═══ 5. INTERVENÇÕES E EXPOSIÇÃO EVITADA ═══ */}
        <IntervencoesFisicos
          comparativo={comparativo}
          residencias={residencias}
          num={5}
        />
      </main>
    </div>
  )
}
