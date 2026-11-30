"use client"

import { useEffect, useState } from "react"
import type { ResidenciasResumo } from "@/lib/residencias"

const URL_RESIDENCIAS =
  "/dados_convertidos/rio_grande/residencias_resumo.json"
let cache: ResidenciasResumo | null = null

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
