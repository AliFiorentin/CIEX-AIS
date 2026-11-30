// Reconstrói FeatureCollections de pontos atingidos a partir do índice compacto
// `rio_grande/cenarios_pontos.json` + camadas `*_BASE.geojson` já em memória,
// eliminando 64 arquivos GeoJSON redundantes e 4 requisições HTTP por troca de cenário.

export type SetorPonto = "empresas" | "educacao" | "saude" | "patrimonio"

export type CenariosPontosIndice = Record<
  string,
  Partial<Record<SetorPonto, number[]>>
>

export function filtrarBasePorIndices<T extends { features?: any[] }>(
  base: T | null | undefined,
  indices: number[] | null | undefined
): { type: "FeatureCollection"; features: any[] } | null {
  if (!base?.features || !Array.isArray(indices)) return null
  const features: any[] = []
  for (let i = 0; i < indices.length; i++) {
    const idx = indices[i]
    if (idx >= 0 && idx < base.features.length) {
      features.push(base.features[idx])
    }
  }
  return { type: "FeatureCollection", features }
}

export function atingidosDoIndice(
  indice: CenariosPontosIndice | null | undefined,
  scenarioSlug: string,
  setor: SetorPonto,
  base: { features?: any[] } | null | undefined
): { type: "FeatureCollection"; features: any[] } | null {
  const idxs = indice?.[scenarioSlug]?.[setor]
  if (!idxs) return null
  return filtrarBasePorIndices(base, idxs)
}
