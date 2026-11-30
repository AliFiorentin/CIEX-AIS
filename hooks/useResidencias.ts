"use client"

import { useEffect, useState } from "react"
import type { ResidenciasGrade, ResidenciasResumo } from "@/lib/residencias"

const URL_RESIDENCIAS =
  "/dados_convertidos/rio_grande/residencias_resumo.json"
const URL_GRADE = "/dados_convertidos/rio_grande/residencias_grade.json"
let cache: ResidenciasResumo | null = null
let gradeCache: ResidenciasGrade | null = null
let gradeInFlight: Promise<ResidenciasGrade | null> | null = null

/**
 * Carrega a grade (~100 m) de domicílios uma única vez e compartilha entre
 * o mapa principal e os dois lados do mapa comparador.
 */
export function fetchResidenciasGrade(): Promise<ResidenciasGrade | null> {
  if (gradeCache) return Promise.resolve(gradeCache)
  if (gradeInFlight) return gradeInFlight
  gradeInFlight = fetch(URL_GRADE)
    .then((r) => {
      if (!r.ok) throw new Error(`${URL_GRADE}: ${r.status}`)
      return r.json() as Promise<ResidenciasGrade>
    })
    .then((g) => {
      gradeCache = g
      return g
    })
    .catch((e) => {
      console.error(e)
      return null
    })
    .finally(() => {
      gradeInFlight = null
    })
  return gradeInFlight
}

/**
 * Carrega o resumo de residências (CNEFE 2022 + dano CEPAL) de Rio Grande.
 * Compartilha cache em memória entre Painel, ResumoPerdasDanos, CotasPanel e Comparador.
 */
export function useResidencias(): {
  resumo: ResidenciasResumo | null
  carregando: boolean
  erro: boolean
} {
  const [resumo, setResumo] = useState<ResidenciasResumo | null>(cache)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    if (cache) return
    const ctrl = new AbortController()
    fetch(URL_RESIDENCIAS, { signal: ctrl.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`${URL_RESIDENCIAS}: ${r.status}`)
        return r.json() as Promise<ResidenciasResumo>
      })
      .then((json) => {
        cache = json
        setResumo(json)
        setErro(false)
      })
      .catch((e) => {
        if (e?.name !== "AbortError") {
          console.error(e)
          setErro(true)
        }
      })
    return () => ctrl.abort()
  }, [])

  return { resumo, carregando: !resumo && !erro, erro }
}
