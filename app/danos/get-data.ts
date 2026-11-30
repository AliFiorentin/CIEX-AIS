import { readFileSync } from "fs"
import { join } from "path"
import type { PerdasData } from "../perdas-operacionais/PerdasClient"
import type { Comparativo } from "@/lib/comparativo"
import {
  EVENTOS_SIMULACAO,
  INTERVENCOES,
  nomeEfetivo,
  scenarioSlug,
  type IntervencaoId,
} from "@/lib/cenarios"
import { EXPOSICAO_CENARIOS_EXTRAS } from "@/lib/exposicao-extras"
import type { ResidenciasResumo } from "@/lib/residencias"
import type { DetalheCota, ExposicaoMun } from "./types"

/** Lê um JSON de public/dados_convertidos; `null` se ausente ou inválido (a página degrada sem quebrar). */
function lerJson<T>(arquivo: string): T | null {
  try {
    const p = join(process.cwd(), "public", "dados_convertidos", arquivo)
    return JSON.parse(readFileSync(p, "utf8")) as T
  } catch {
    return null
  }
}

/** Cenários antigos que as simulações substituíram no seletor (os dados continuam em perdas_operacionais.json). */
const SUBSTITUIDOS = new Set(["Cenário Setembro 2023", "Cenário Maio 2024"])

/**
 * Dados da página Perdas Operacionais, lidos no servidor: as 4 simulações (a base "sem intervenção" de cada evento, em
 * ordem cronológica) e depois os cenários da origem que seguem no seletor (Maio de 2024 + 50% e 16/05/2024). Os antigos
 * Setembro 2023 e Maio 2024 saem da página porque foram substituídos pelas simulações; as intervenções ficam na seção 4.
 */
export function getPerdasData(): PerdasData {
  const antigos = lerJson<PerdasData>("perdas_operacionais.json") ?? {}
  const sims = lerJson<PerdasData>("perdas_intervencoes.json") ?? {}
  const resultado: PerdasData = {}
  for (const mun of Object.keys(antigos)) {
    const baseSims = Object.entries(sims[mun] ?? {})
      .filter(([nome]) => nome.endsWith(" – Sem intervenção"))
      .map(([nome, v]) => [nome.replace(" – Sem intervenção", ""), v] as const)
    const restantes = Object.entries(antigos[mun]).filter(
      ([nome]) => !SUBSTITUIDOS.has(nome)
    )
    resultado[mun] = Object.fromEntries([...baseSims, ...restantes])
  }
  return resultado
}

/** Comparativo de dano evitado pelas intervenções (intervencoes_comparativo.json); null se o arquivo faltar. */
export function getComparativoData(): Comparativo | null {
  return lerJson<Comparativo>("intervencoes_comparativo.json")
}

/** Dados da página Danos Físicos (exposição por cota), lidos no servidor; null se o arquivo faltar. */
export function getFisicosData(): ExposicaoMun | null {
  const expo = lerJson<ExposicaoMun>("climada_exposicao_rio_grande.json")
  // O detalhe por categoria e por cota vai dentro de `expo.detalhe`.
  if (expo)
    expo.detalhe =
      lerJson<DetalheCota>("climada_cota_detalhe_rio_grande.json") ?? undefined
  return expo
}

/** Resumo de residências (CNEFE 2022 + CEPAL 2024) para Rio Grande; null se o arquivo faltar. */
export function getResidenciasData(): ResidenciasResumo | null {
  return lerJson<ResidenciasResumo>("rio_grande/residencias_resumo.json")
}

export interface CenarioFisicoResumo {
  codigo: string
  nome: string
  rotuloCurto: string
  cor: string
  tipo: "simulacao" | "extrapolacao"
  eventoId?: string
  intervencaoId?: IntervencaoId
  exposicaoTotal: number
  exposicaoEmpresas: number
  exposicaoEducacao: number
  exposicaoSaude: number
  nEmpresas: number
  nEscolas: number
  nSaude: number
  vinculos?: number
  massaSalarial?: number
  matriculas?: number
  patrimonio?: number
  domicilios?: number
  casasOutros?: number
  apartamentos?: number
  danoResidencial?: number
  danoEstrutura?: number
  danoBens?: number
  agriculturaHa?: number
  coberturaHa?: number
  ruas?: number
  quadras?: number
  terrenos?: number
  populacao?: number
  areaHa?: number
  profMaxCm?: number
  areaPorFaixaHa?: Record<string, number>
}

export interface ResumoDanosFisicosData {
  totais: {
    empresas: number
    escolas: number
    saude: number
    domicilios: number
    ruas: number
    quadras: number
    terrenos: number
    populacao: number
  }
  /** Os 6 cenários principais (4 simulações sem intervenção + Maio 2024 + 50% + 16/05/2024). */
  cenarios: CenarioFisicoResumo[]
  /** Todos os 14 cenários (inclui variantes Diques e Diques + barragens das 4 simulações). */
  todosCenarios: CenarioFisicoResumo[]
}

const CORES_EVENTOS: Record<string, string> = {
  "2023-09-29": "#16a34a",
  "2023-11-29": "#0d9488",
  "2024-05-21": "#2563eb",
  "2025-06-28": "#ca8a04",
}

type PopMun = {
  pop_total: number
  cenarios: Record<string, { pop_atingida: number }>
}

type InfraStats = {
  Logradouros?: { ruas_total: number; ruas_atingidas: number }
  Quadras?: { total: number; atingidas: number }
  Terrenos?: { total: number; atingidos: number }
}

const semAcento = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "")

/**
 * Consolida os 6 cenários principais de Rio Grande (4 simulações sem intervenção + Maio 2024 + 50% + 16/05/2024)
 * para a página inicial de Danos Físicos, lendo apenas os JSONs já publicados no servidor.
 */
export function getResumoDanosFisicosData(): ResumoDanosFisicosData {
  const comparativo = getComparativoData()
  const expo = getFisicosData()
  const residencias = getResidenciasData()
  const popAll = lerJson<Record<string, PopMun>>("populacao_atingida.json")
  const popRG = popAll?.["Rio Grande"]

  // Totais municipais (da primeira cota ou dos JSONs base)
  const primeiraCota = expo ? Object.values(expo.por_cota)[0] : undefined
  const refInfra = lerJson<InfraStats>(
    "rio_grande/cenarios/infra_stats_rio_grande___simulacao_de_maio_de_2024_sem_intervencao.json"
  )

  const totais = {
    empresas: primeiraCota?.empresas.n_total ?? 0,
    escolas: primeiraCota?.educacao.n_total ?? 0,
    saude: primeiraCota?.saude.n_total ?? 0,
    domicilios: residencias?.total.domicilios ?? 0,
    ruas: refInfra?.Logradouros?.ruas_total ?? 0,
    quadras: refInfra?.Quadras?.total ?? 0,
    terrenos: refInfra?.Terrenos?.total ?? 0,
    populacao: popRG?.pop_total ?? 0,
  }

  const cenarios: CenarioFisicoResumo[] = []
  const todosCenarios: CenarioFisicoResumo[] = []

  // 1. As 4 simulações × 3 variantes de intervenção
  for (const ev of EVENTOS_SIMULACAO) {
    for (const interv of INTERVENCOES) {
      const v = comparativo?.eventos[ev.id]?.variantes[interv.id]
      if (!v) continue
      const nomeCompleto = nomeEfetivo(ev.nome, interv.id)
      const chave = scenarioSlug(nomeCompleto)
      const res = residencias?.cenarios[chave]
      const codigo =
        interv.id === "sem-intervencao"
          ? ev.codigo
          : `${ev.codigo}--${interv.id}`
      const item: CenarioFisicoResumo = {
        codigo,
        nome: nomeCompleto,
        rotuloCurto:
          interv.id === "sem-intervencao"
            ? ev.nome.replace("Simulação de ", "")
            : `${ev.nome.replace("Simulação de ", "")} – ${interv.rotulo}`,
        cor: CORES_EVENTOS[ev.id] ?? "#1E404A",
        tipo: "simulacao",
        eventoId: ev.id,
        intervencaoId: interv.id,
        exposicaoTotal: v.exposicao_total ?? 0,
        exposicaoEmpresas: v.exposicao_empresas ?? 0,
        exposicaoEducacao: v.exposicao_educacao ?? 0,
        exposicaoSaude: v.exposicao_saude ?? 0,
        nEmpresas: v.empresas,
        nEscolas: v.escolas,
        nSaude: v.unidades_saude,
        vinculos: v.vinculos,
        massaSalarial: v.massa_salarial,
        matriculas: v.matriculas,
        patrimonio: v.patrimonio,
        domicilios: res?.domicilios,
        casasOutros: res?.casas_outros,
        apartamentos: res?.apartamentos,
        danoResidencial: res?.dano_brl,
        danoEstrutura: res?.dano_estrutura_brl,
        danoBens: res?.dano_bens_brl,
        agriculturaHa: v.agricultura_ha,
        coberturaHa: v.cobertura_ha,
        ruas: v.logradouros,
        quadras: v.quadras,
        terrenos: v.terrenos,
        populacao: v.populacao,
        areaHa: v.area_ha,
        profMaxCm: v.prof_max_cm,
        areaPorFaixaHa: v.area_por_faixa_ha,
      }
      todosCenarios.push(item)
      if (interv.id === "sem-intervencao") {
        cenarios.push({ ...item, nome: ev.nome })
      }
    }
  }

  // 2. Cenários adicionais (Maio 2024 + 50% e 16/05/2024)
  const extras: {
    codigo: string
    nome: string
    rotuloCurto: string
    cor: string
  }[] = [
    {
      codigo: "maio-2024-mais-50",
      nome: "Simulação de Maio de 2024 + 50%",
      rotuloCurto: "Maio de 2024 + 50%",
      cor: "#dc2626",
    },
    {
      codigo: "lagoa-chuva-16-05-2024",
      nome: "Nível da Lagoa + Chuva Acumulada – 16/05/2024",
      rotuloCurto: "Lagoa + Chuva (16/05/2024)",
      cor: "#7c3aed",
    },
  ]

  for (const ex of extras) {
    const exp = EXPOSICAO_CENARIOS_EXTRAS[ex.nome]
    if (!exp) continue
    const chave = scenarioSlug(ex.nome)
    const res = residencias?.cenarios[chave]
    const infra = lerJson<InfraStats>(
      `rio_grande/cenarios/infra_stats_${chave}.json`
    )
    const agri = lerJson<Record<string, number>>(
      `rio_grande/cenarios/agricultura_stats_${chave}.json`
    )
    const popItem =
      popRG?.cenarios[semAcento(ex.nome)] ??
      popRG?.cenarios[semAcento(ex.nome).replace("–", "-")]

    const item: CenarioFisicoResumo = {
      codigo: ex.codigo,
      nome: ex.nome,
      rotuloCurto: ex.rotuloCurto,
      cor: ex.cor,
      tipo: "extrapolacao",
      exposicaoTotal: exp.total,
      exposicaoEmpresas: exp.empresas,
      exposicaoEducacao: exp.educacao,
      exposicaoSaude: exp.saude,
      nEmpresas: exp.nEmpresas,
      nEscolas: exp.nEscolas,
      nSaude: exp.nSaude,
      domicilios: res?.domicilios,
      casasOutros: res?.casas_outros,
      apartamentos: res?.apartamentos,
      danoResidencial: res?.dano_brl,
      danoEstrutura: res?.dano_estrutura_brl,
      danoBens: res?.dano_bens_brl,
      agriculturaHa: agri
        ? Object.values(agri).reduce((s, val) => s + val, 0)
        : 0,
      ruas: infra?.Logradouros?.ruas_atingidas,
      quadras: infra?.Quadras?.atingidas,
      terrenos: infra?.Terrenos?.atingidos,
      populacao: popItem?.pop_atingida,
    }
    cenarios.push(item)
    todosCenarios.push(item)
  }

  return { totais, cenarios, todosCenarios }
}
