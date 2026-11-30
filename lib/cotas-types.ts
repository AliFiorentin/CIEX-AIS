// Saída de pipeline/climada_cota_detalhe.py (climada_cota_detalhe_{slug}.json): o que fica sob
// água em cada cota do rio, por categoria.
interface DetalheGrupoCota {
  nome: string
  n: number
  valor_exposto_brl: number
  empregados?: number
  massa_salarial_brl?: number
  salario_medio_brl?: number
  leitos?: number
  profissionais?: number
  matriculas?: number
  docentes?: number
}
export interface DetalheCotaValores {
  empresas: {
    n: number
    empregados: number
    massa_salarial_brl: number
    salario_medio_brl: number
    valor_exposto_brl: number
    setores: DetalheGrupoCota[]
  }
  saude: {
    n: number
    leitos: number
    profissionais: number
    valor_exposto_brl: number
    tipos: DetalheGrupoCota[]
  }
  educacao: {
    n: number
    matriculas: number
    docentes: number
    valor_exposto_brl: number
    dependencias: DetalheGrupoCota[]
  }
  agricultura?: { area_ha: number; culturas: Record<string, number> }
}
/** Saída de pipeline/climada_cota_pontos.py (cota_pontos.json): cota de entrada de cada ponto das bases. */
export interface CotaPontos {
  cotas: number[]
  /** nº de pontos de cada BASE (valida o alinhamento com {setor}_BASE.geojson) */
  n: Record<string, number>
  /** por ponto, na ordem da BASE: k>=1 índice da 1ª cota molhada, 0 nunca molhado, -1 fora do município */
  idx: Record<string, number[]>
}
export interface DetalheCotaMun {
  municipio: string
  totais: Record<string, { n: number }>
  por_cota: Record<string, DetalheCotaValores>
}

/** Perdas operacionais (DaLA) acumuladas até uma cota (perdas_cotas.json, pipeline/calcular_perdas_cotas.py). */
export interface PerdasCota {
  dias_agudo: number
  dias_efetivos: number
  empresas_vab: number
  educacao_perdas: number
  educacao_custo_adicional: number
  saude_producao: number
  agricultura_perdas: number
  total: number
}
export interface PerdasCotasJson {
  "Rio Grande": {
    _metodologia?: string
    /** chave = cota no formato de climada_cota_detalhe (ex.: "2.6215") */
    por_cota: Record<string, PerdasCota>
  }
}
