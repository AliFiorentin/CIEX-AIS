import { FisicosClient } from "@/app/danos-fisicos/FisicosClient"
import {
  getComparativoData,
  getFisicosData,
  getResidenciasData,
  getResumoDanosFisicosData,
} from "@/app/danos/get-data"
import { RouteModal } from "@/components/RouteModal"

export default function DanosFisicosModal() {
  return (
    <RouteModal>
      <FisicosClient
        resumoFisicos={getResumoDanosFisicosData()}
        expo={getFisicosData()}
        comparativo={getComparativoData()}
        residencias={getResidenciasData()}
      />
    </RouteModal>
  )
}
