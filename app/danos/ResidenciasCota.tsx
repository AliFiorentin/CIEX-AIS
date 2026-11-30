"use client"

import { Section, DataTable, Note } from "@/components/doc-kit"
import { EVENTOS_SIMULACAO, INTERVENCOES, nomeEfetivo } from "@/lib/cenarios"
import {
  resultadoDoCenario,
  type ResidenciasResumo,
} from "@/lib/residencias"
import { GraficoBarrasEmpilhadas } from "./GraficosDanos"
import { fmtBRL, fmtN } from "./helpers"

const CENARIOS_TABELA: string[] = [
  ...EVENTOS_SIMULACAO.flatMap((e) =>
    INTERVENCOES.map((i) => nomeEfetivo(e.nome, i.id))
  ),
  "Simulação de Maio de 2024 + 50%",
  "Nível da Lagoa + Chuva Acumulada – 16/05/2024",
]

/** Residências na página Danos Físicos: domicílios atingidos e dano estimado pela CEPAL por cota e por cenário. */
export function ResidenciasCota({
  cota,
  num,
  resumo,
}: {
  cota: string
  num: string
  resumo: ResidenciasResumo | null
}) {
  if (!resumo) {
    return (
      <Section id="c-residencias" num={num} title="Residências (CNEFE + CEPAL)">
        <p className="text-sm text-slate-500">
          Dados de residências indisponíveis.
        </p>
      </Section>
    )
  }

  const { valores, por_cota, sem_dado } = resumo.cotas
  const cotas = valores.map((v) => v.toFixed(2))
  const achada = cotas.indexOf(parseFloat(cota).toFixed(2))
  const idx = achada >= 0 ? achada : cotas.length - 1
  const atual = por_cota[idx]

  return (
    <Section id="c-residencias" num={num} title="Residências (CNEFE + CEPAL)">
      <p>
        Domicílios particulares (CNEFE, Censo 2022) sob água em cada cota e o
        dano estimado pelo valor médio por moradia afetada da CEPAL (2024) para
        Rio Grande (R${" "}
        {resumo.valor_unitario_brl.total
          .toLocaleString("pt-BR", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}{" "}
        por moradia: estrutura e bens domésticos). Destaque: cota {cotas[idx]}{" "}
        m.
      </p>

      <div className="my-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          [
            "Domicílios atingidos",
            `${fmtN(atual.domicilios)} de ${fmtN(resumo.total.domicilios)}`,
          ],
          ["Apartamentos", fmtN(atual.apartamentos)],
          ["Dano estimado (CEPAL)", fmtBRL(atual.dano_brl)],
        ].map(([rotulo, v]) => (
          <div
            key={rotulo}
            className="rounded-xl border border-[#b3cdd8] bg-white px-4 py-3 shadow-xs"
          >
            <p className="text-[10px] font-black tracking-wider text-[#2f6a83] uppercase">
              {rotulo}
            </p>
            <p className="mt-0.5 text-xl leading-tight font-black text-slate-800 tabular-nums">
              {v}
            </p>
          </div>
        ))}
      </div>

      <GraficoBarrasEmpilhadas
        titulo="Dano residencial estimado (CEPAL) por cota — estrutura e bens domésticos (R$)"
        categorias={cotas}
        series={[
          {
            nome: "Estrutura",
            cor: "#4a3aa7",
            valores: por_cota.map((r) => r.dano_estrutura_brl),
          },
          {
            nome: "Bens domésticos",
            cor: "#9b8de0",
            valores: por_cota.map((r) => r.dano_bens_brl),
          },
        ]}
      />

      <DataTable
        destaque={idx}
        rows={[
          [
            "Cota (m)",
            "Domicílios",
            "Casas e outros",
            "Apartamentos",
            "Estrutura",
            "Bens",
            "Dano (CEPAL)",
          ],
          ...por_cota.map((r, i) => [
            <span
              key="c"
              className={i === idx ? "font-black text-amber-800" : "font-bold"}
            >
              {cotas[i]}
            </span>,
            fmtN(r.domicilios),
            fmtN(r.casas_outros),
            fmtN(r.apartamentos),
            fmtBRL(r.dano_estrutura_brl),
            fmtBRL(r.dano_bens_brl),
            fmtBRL(r.dano_brl),
          ]),
        ]}
      />

      <h3 className="mt-6 mb-2 text-base font-bold text-[#1E404A]">
        Domicílios atingidos e dano residencial por cenário
      </h3>
      <DataTable
        rows={[
          [
            "Cenário",
            "Domicílios",
            "Apartamentos",
            "Estrutura",
            "Bens",
            "Dano (CEPAL)",
            "Tipo",
          ],
          ...CENARIOS_TABELA.map((cen) => {
            const r = resultadoDoCenario(resumo, cen, { ativo: false, k: 0 })
            if (!r) return [cen, "—", "—", "—", "—", "—", "—"]
            return [
              cen,
              fmtN(r.domicilios),
              fmtN(r.apartamentos),
              fmtBRL(r.dano_estrutura_brl),
              fmtBRL(r.dano_bens_brl),
              fmtBRL(r.dano_brl),
              r.tipo === "referencia" ? "Referência CEPAL" : "Extrapolação",
            ]
          }),
        ]}
      />

      <Note type="info">
        O dano residencial é proporcional ao número de domicílios atingidos
        (extrapolação da intensidade média do evento de maio/2024 da CEPAL: em
        cotas baixas tende a superestimar, pois não considera profundidade nem
        andar). <strong>Não somar</strong> ao valor exposto dos demais setores
        nem às Perdas Operacionais. Apartamentos de andares altos contam como
        atingidos.
        {sem_dado > 0 &&
          ` Na série por cota, ${fmtN(sem_dado)} domicílios estão fora da grade de cotas e não entram na contagem.`}
      </Note>
    </Section>
  )
}
