import test from "node:test"
import assert from "node:assert/strict"
import {
  atingidosDoIndice,
  filtrarBasePorIndices,
  type CenariosPontosIndice,
} from "./pontos-atingidos.ts"

const BASE = {
  type: "FeatureCollection" as const,
  features: [
    { type: "Feature", properties: { id: 10 }, geometry: { type: "Point", coordinates: [-52.1, -32.0] } },
    { type: "Feature", properties: { id: 20 }, geometry: { type: "Point", coordinates: [-52.2, -32.1] } },
    { type: "Feature", properties: { id: 30 }, geometry: { type: "Point", coordinates: [-52.3, -32.2] } },
  ],
}

test("filtrarBasePorIndices devolve exatamente as feições nos índices indicados", () => {
  const res = filtrarBasePorIndices(BASE, [0, 2])
  assert.ok(res)
  assert.equal(res.type, "FeatureCollection")
  assert.deepEqual(
    res.features.map((f) => f.properties.id),
    [10, 30]
  )
})

test("filtrarBasePorIndices ignora índices fora do intervalo e aceita lista vazia", () => {
  const vazio = filtrarBasePorIndices(BASE, [])
  assert.deepEqual(vazio, { type: "FeatureCollection", features: [] })

  const fora = filtrarBasePorIndices(BASE, [-1, 1, 99])
  assert.deepEqual(
    fora?.features.map((f) => f.properties.id),
    [20]
  )
})

test("filtrarBasePorIndices devolve null quando base ou índices faltam", () => {
  assert.equal(filtrarBasePorIndices(null, [0]), null)
  assert.equal(filtrarBasePorIndices(BASE, undefined), null)
})

test("atingidosDoIndice seleciona cenário e setor corretos", () => {
  const indice: CenariosPontosIndice = {
    rio_grande___cenario_maio_2024: { empresas: [1, 2], educacao: [0] },
  }
  const emp = atingidosDoIndice(indice, "rio_grande___cenario_maio_2024", "empresas", BASE)
  assert.deepEqual(
    emp?.features.map((f) => f.properties.id),
    [20, 30]
  )
  assert.equal(
    atingidosDoIndice(indice, "rio_grande___inexistente", "empresas", BASE),
    null
  )
})
