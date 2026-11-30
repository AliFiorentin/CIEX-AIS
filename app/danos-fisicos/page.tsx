import type { Metadata } from "next"
import { FisicosClient } from "./FisicosClient"
import {
  getComparativoData,
  getFisicosData,
  getResidenciasData,
  getResumoDanosFisicosData,
} from "../danos/get-data"

export const metadata: Metadata = {
  title: "Danos Físicos — Rio Grande (RS)",
  description:
    "Resumo dos cenários de inundação, exposição física, dano residencial (CEPAL), cotas de 21/05/2024 e intervenções em Rio Grande/RS.",
}

export default function DanosFisicosPage() {
  return (
    <FisicosClient
      resumoFisicos={getResumoDanosFisicosData()}
      expo={getFisicosData()}
      comparativo={getComparativoData()}
      residencias={getResidenciasData()}
    />
  )
}
