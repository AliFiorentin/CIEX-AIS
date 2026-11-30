export interface ExposicaoCenario {
  total: number
  empresas: number
  educacao: number
  saude: number
  nEmpresas: number
  nEscolas: number
  nSaude: number
}

/**
 * Exposição física em R$ (valor de reposição de tudo o que molha, teto do dano físico) e contagens
 * dentro do limite municipal calculadas com as mesmas regras do CLIMADA (pipeline/valor_reposicao.py)
 * para os cenários fora das 12 simulações de intervenção.
 */
export const EXPOSICAO_CENARIOS_EXTRAS: Record<string, ExposicaoCenario> = {
  "Simulação de Maio de 2024 + 50%": {
    total: 1992973483.17,
    empresas: 1341411063.84,
    educacao: 284331138.21,
    saude: 367231281.12,
    nEmpresas: 2394,
    nEscolas: 96,
    nSaude: 393,
  },
  "Nível da Lagoa + Chuva Acumulada – 16/05/2024": {
    total: 1297577037.15,
    empresas: 1034766592.02,
    educacao: 217012688.73,
    saude: 45797756.4,
    nEmpresas: 1889,
    nEscolas: 77,
    nSaude: 84,
  },
}
