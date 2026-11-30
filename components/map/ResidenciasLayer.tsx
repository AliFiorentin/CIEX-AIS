"use client"

import { useEffect, useMemo, useState } from "react"
import { Source, Layer } from "react-map-gl/maplibre"
import { scenarioSlug } from "@/lib/cenarios"
import {
  GRADE_ATINGIDOS,
  GRADE_SEM_ATINGIDO,
  GRADE_SEM_DADO,
  GRADE_TOTAL,
  gradeParaGeoJSON,
  type ResidenciasGrade,
} from "@/lib/residencias"

const URL_GRADE = "/dados_convertidos/rio_grande/residencias_grade.json"
let cacheGrade: ResidenciasGrade | null = null

const rampa = (campo: string, paradas: [number, string][]) => [
  "interpolate",
  ["linear"],
  ["to-number", ["get", campo]],
  ...paradas.flat(),
]

// sd: por cota, sem dado; v = null: sem cenário (cor pelo total); v = 0: nenhum atingido.
const COR_CELULA = [
  "case",
  ["==", ["get", "sd"], true],
  GRADE_SEM_DADO,
  ["==", ["get", "v"], null],
  rampa("n", GRADE_TOTAL),
  ["==", ["get", "v"], 0],
  GRADE_SEM_ATINGIDO,
  rampa("v", GRADE_ATINGIDOS),
] as any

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
  const [grade, setGrade] = useState<ResidenciasGrade | null>(cacheGrade)

  useEffect(() => {
    if (!ativa || cacheGrade) return
    const controller = new AbortController()
    fetch(URL_GRADE, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`${URL_GRADE}: ${r.status}`)
        return r.json()
      })
      .then((g: ResidenciasGrade) => {
        cacheGrade = g
        if (!controller.signal.aborted) setGrade(g)
      })
      .catch((e) => {
        if (!controller.signal.aborted) console.error(e)
      })
    return () => controller.abort()
  }, [ativa])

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
        paint={{ "fill-color": COR_CELULA, "fill-opacity": 0.7 }}
      />
    </Source>
  )
}
