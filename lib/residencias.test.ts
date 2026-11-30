import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { join } from "node:path"
import {
  gradeParaGeoJSON,
  indiceCotaNaGrade,
  resultadoDoCenario,
  resultadoNaCota,
  type ResidenciasGrade,
  type ResidenciasResumo,
} from "./residencias.ts"
import { todosNomesEfetivos } from "./cenarios.ts"

const RAIZ = fileURLToPath(new URL("../", import.meta.url))
const RESUMO: ResidenciasResumo = JSON.parse(
  readFileSync(
    join(RAIZ, "public/dados_convertidos/rio_grande/residencias_resumo.json"),
    "utf8"
  )
)

test("residencias_resumo cobre todas as 12 simulações de intervenção e cenários extras", () => {
  const nomes = [
    ...todosNomesEfetivos(),
    "Simulação de Maio de 2024 + 50%",
    "Nível da Lagoa + Chuva Acumulada – 16/05/2024",
  ]
  for (const nome of nomes) {
    const r = resultadoDoCenario(RESUMO, nome, { ativo: false, k: 0 })
    assert.ok(r, `cenário ausente em residencias_resumo.json: ${nome}`)
    assert.equal(r.domicilios, r.casas_outros + r.apartamentos)
    assert.ok(r.domicilios > 0, `domicílios zerados em ${nome}`)
  }
})

test("resultadoDoCenario por cota devolve zero em k=0 e cumulativo em k=1..N", () => {
  const zero = resultadoDoCenario(RESUMO, "", { ativo: true, k: 0 })
  assert.equal(zero?.domicilios, 0)
  assert.equal(zero?.dano_brl, 0)

  let prev = 0
  for (let k = 1; k <= RESUMO.cotas.valores.length; k++) {
    const r = resultadoDoCenario(RESUMO, "", { ativo: true, k })
    assert.ok(r)
    assert.ok(r.domicilios >= prev)
    prev = r.domicilios
  }
})

test("resultadoNaCota usa a última cota alcançada", () => {
  assert.equal(resultadoNaCota(RESUMO, 0.5)?.domicilios, 0)
  assert.equal(
    resultadoNaCota(RESUMO, 2.0)?.domicilios,
    RESUMO.cotas.por_cota[2].domicilios
  )
  assert.equal(
    resultadoNaCota(RESUMO, 2.6215)?.domicilios,
    RESUMO.cotas.por_cota[RESUMO.cotas.por_cota.length - 1].domicilios
  )
})

test("gradeParaGeoJSON seleciona cenário, cota e marca sem dado corretamente", () => {
  const g: ResidenciasGrade = {
    dlon: 0.001,
    dlat: 0.001,
    cenarios: ["rio_grande___c1"],
    cotas: [1.0, 2.0],
    celulas: [
      [0, 0, 10, 2, [4], [1, 5], 0],
      [1, 0, 3, 0, [0], [0, 0], 3],
    ],
  }
  const semCen = gradeParaGeoJSON(g, { chave: null, k: null })
  assert.equal(semCen.features[0].properties?.v, null)
  assert.equal(semCen.features[1].properties?.sd, false)

  const comCen = gradeParaGeoJSON(g, { chave: "rio_grande___c1", k: null })
  assert.equal(comCen.features[0].properties?.v, 4)
  assert.equal(comCen.features[1].properties?.v, 0)

  const porCota = gradeParaGeoJSON(g, { chave: null, k: 2 })
  assert.equal(porCota.features[0].properties?.v, 5)
  assert.equal(porCota.features[0].properties?.sd, false)
  assert.equal(porCota.features[1].properties?.v, 0)
  assert.equal(porCota.features[1].properties?.sd, true)
})

test("indiceCotaNaGrade retorna quantas cotas foram atingidas", () => {
  const cotas = [1.0, 1.5, 2.0, 2.5, 2.6215]
  assert.equal(indiceCotaNaGrade(cotas, null), 0)
  assert.equal(indiceCotaNaGrade(cotas, 0.5), 0)
  assert.equal(indiceCotaNaGrade(cotas, 1.0), 1)
  assert.equal(indiceCotaNaGrade(cotas, 2.5), 4)
  assert.equal(indiceCotaNaGrade(cotas, 2.6215), 5)
})
