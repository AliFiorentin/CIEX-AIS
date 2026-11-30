"use client"

import { useEffect, useMemo, useState } from "react"
import { Source, Layer } from "react-map-gl/maplibre"
import { scenarioSlug } from "@/lib/cenarios"
import {
  COR_CELULA_GRADE,
  gradeParaGeoJSON,
  type ResidenciasGrade,
} from "@/lib/residencias"
import { fetchResidenciasGrade } from "@/hooks/useResidencias"

interface Props {
  ativa: boolean
  cenario: string
  mostraImpacto: boolean
  cotasAtivo: boolean
  nCotasAtingidas: number
}

/** Grade de ~100 m de domicílios (camada "Residências"), baixada só quando ligada. */
export function ResidenciasLayer({
  ativa,
  cenario,
  mostraImpacto,
  cotasAtivo,
  nCotasAtingidas,
}: Props) {
  const [grade, setGrade] = useState<ResidenciasGrade | null>(null)

  useEffect(() => {
    if (!ativa || grade) return
    let active = true
    fetchResidenciasGrade().then((g) => {
      if (active && g) setGrade(g)
    })
    return () => {
      active = false
    }
  }, [ativa, grade])

  const k = cotasAtivo && mostraImpacto ? nCotasAtingidas : null
  const chave = !cotasAtivo && mostraImpacto ? scenarioSlug(cenario) : null

  const dados = useMemo(
    () =>
      grade
        ? gradeParaGeoJSON(grade, { chave, k })
        : { type: "FeatureCollection" as const, features: [] },
    [grade, chave, k]
  )

  if (!ativa) return null

  return (
    <Source id="residencias-geo" type="geojson" data={dados}>
      <Layer
        id="residencias-fill"
        // acima da mancha / água por cota (anchor-mancha) e abaixo dos pontos:
        // senão as células atingidas ficariam escondidas sob a própria água
        beforeId="anchor-buildings"
        type="fill"
        paint={{ "fill-color": COR_CELULA_GRADE, "fill-opacity": 0.7 }}
      />
    </Source>
  )
}
