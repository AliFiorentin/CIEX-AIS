import { scenarioSlug } from "./cenarios.ts"

// Camada de Residências: arquivos gerados por pipeline/gerar_residencias.py
// (CNEFE/Censo 2022 x cenários e cotas de Rio Grande, com o dano médio por moradia afetada da CEPAL).

export interface ResidenciasFeature {
  type: "Feature"
  geometry: {
    type: "Polygon"
    coordinates: number[][][]
  }
  properties: {
    n: number
    a: number
    v: number | null
    sd: boolean
  }
}

export interface ResidenciasFeatureCollection {
  type: "FeatureCollection"
  features: ResidenciasFeature[]
}

export interface ResultadoResidencias {
  domicilios: number
  casas_outros: number
  apartamentos: number
  dano_brl: number
  dano_estrutura_brl: number
  dano_bens_brl: number
  /** "referencia" só no Cenário ADA; os demais aplicam a média de 2024 a outra mancha. */
  tipo: "referencia" | "extrapolacao"
}

export interface ResidenciasResumo {
  municipio: string
  fonte: { domicilios: string; dano: string }
  total: { domicilios: number; casas_outros: number; apartamentos: number }
  valor_unitario_brl: { total: number; estrutura: number; bens: number }
  /** chave = nome do GeoJSON do cenário, ex.: rio_grande___simulacao_de_maio_de_2024_sem_intervencao */
  cenarios: Record<string, ResultadoResidencias>
  cotas: {
    valores: number[]
    /** por_cota[i] acumula até a cota i */
    por_cota: ResultadoResidencias[]
    sem_dado: number
  }
}

/**
 * Célula: [i, j, domicílios, apartamentos, atingidos por cenário, atingidos acumulados
 * por cota, domicílios fora da grade de cotas]
 */
export type CelulaResidencias = [
  number,
  number,
  number,
  number,
  number[],
  number[],
  number,
]

export interface ResidenciasGrade {
  /** tamanho da célula em graus (~100 m); canto sudoeste = (i * dlon, j * dlat) */
  dlon: number
  dlat: number
  cenarios: string[]
  cotas: number[]
  celulas: CelulaResidencias[]
}

/** Cor de identidade da camada Residências (alinhada ao Dashboard do BID). */
export const COR_RESIDENCIAS = "#4a3aa7"

/** Rampas da grade no mapa (e na legenda): [domicílios na célula, cor]. */
export const GRADE_TOTAL: [number, string][] = [
  [1, "#d9d4f0"],
  [50, "#4a3aa7"],
]
export const GRADE_ATINGIDOS: [number, string][] = [
  [1, "#f4b4ae"],
  [10, "#e34948"],
  [50, "#8f1d18"],
]
export const GRADE_SEM_ATINGIDO = "#aeaca3"
/** Por cota: célula sem atingido mas com domicílio fora da grade (não é "seco"). */
export const GRADE_SEM_DADO = "#e8c35a"

const rampa = (campo: string, paradas: [number, string][]) => [
  "interpolate",
  ["linear"],
  ["to-number", ["get", campo]],
  ...paradas.flat(),
]

/** Expressão MapLibre de cor das células de 100 m (reutilizada no mapa principal e no comparador). */
// sd: por cota, sem dado; v = null: sem cenário (cor pelo total); v = 0: nenhum atingido.
export const COR_CELULA_GRADE = [
  "case",
  ["==", ["get", "sd"], true],
  GRADE_SEM_DADO,
  ["==", ["get", "v"], null],
  rampa("n", GRADE_TOTAL),
  ["==", ["get", "v"], 0],
  GRADE_SEM_ATINGIDO,
  rampa("v", GRADE_ATINGIDOS),
] as any

/** Quantas cotas da grade são atingidas até o valor numérico informado (0 = nenhuma). */
export function indiceCotaNaGrade(
  cotas: readonly number[],
  cota: number | null | undefined
): number {
  if (cota == null) return 0
  return cotas.filter((v) => v <= cota + 1e-6).length
}

/**
 * Quadrados da grade com `n` (domicílios), `a` (apartamentos), `v` (atingidos) e
 * `sd` (por cota, sem atingido e com domicílio sem dado de cota).
 * `k` numérico usa a cota (0 = nenhuma); senão `chave` escolhe o cenário;
 * sem cenário (ou cenário desconhecido) `v` é null.
 */
export function gradeParaGeoJSON(
  g: ResidenciasGrade,
  escolha: { chave: string | null; k: number | null }
): ResidenciasFeatureCollection {
  const { chave, k } = escolha
  const cen = chave === null ? -1 : g.cenarios.indexOf(chave)
  return {
    type: "FeatureCollection",
    features: g.celulas.map(([i, j, n, a, porCenario, porCota, fora]) => {
      const o = i * g.dlon
      const s = j * g.dlat
      const l = o + g.dlon
      const t = s + g.dlat
      const v =
        k !== null
          ? k === 0
            ? 0
            : (porCota[k - 1] ?? 0)
          : cen >= 0
            ? porCenario[cen]
            : null
      return {
        type: "Feature",
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [o, s],
              [l, s],
              [l, t],
              [o, t],
              [o, s],
            ],
          ],
        },
        properties: { n, a, v, sd: k !== null && v === 0 && fora > 0 },
      }
    }),
  }
}

const SEM_AGUA: ResultadoResidencias = {
  domicilios: 0,
  casas_outros: 0,
  apartamentos: 0,
  dano_brl: 0,
  dano_estrutura_brl: 0,
  dano_bens_brl: 0,
  tipo: "extrapolacao",
}

/** `cota.k` = quantas cotas já foram atingidas (0 = nenhuma). */
export function resultadoDoCenario(
  d: ResidenciasResumo,
  cenario: string,
  cota: { ativo: boolean; k: number }
): ResultadoResidencias | null {
  if (cota.ativo)
    return cota.k === 0 ? SEM_AGUA : (d.cotas.por_cota[cota.k - 1] ?? null)
  if (!cenario || cenario === "(nenhum)") return null
  return d.cenarios[scenarioSlug(cenario)] ?? null
}

/** Resultado por cota dado o valor numérico da cota atual (ex.: 2.5 ou 2.6215). */
export function resultadoNaCota(
  d: ResidenciasResumo | null | undefined,
  cota: number | null
): ResultadoResidencias | null {
  if (!d || cota === null) return null
  const k = d.cotas.valores.filter((v) => v <= cota + 1e-6).length
  return resultadoDoCenario(d, "", { ativo: true, k })
}
