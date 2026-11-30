"use client"

import React, { useState, useMemo, useEffect, useRef, useCallback } from "react"
import Map, {
  Source,
  Layer,
  NavigationControl,
  MapRef,
  Popup,
} from "react-map-gl/maplibre"
import "maplibre-gl/dist/maplibre-gl.css"
import { setWorkerUrl } from "maplibre-gl"
import * as turf from "@turf/turf"
import Image from "next/image"
import * as flatgeobuf from "flatgeobuf"
import Link from "next/link"

import {
  Building2,
  GraduationCap,
  HeartPulse,
  House,
  Wrench,
  Leaf,
  Sprout,
  Landmark,
  Users,
  Layers,
  EyeOff,
  SlidersHorizontal,
  PanelLeft,
  PanelRightClose,
  TrendingDown,
  Info,
  BookOpen,
  Waves,
  ShieldCheck,
  LayoutGrid,
  Route,
  LandPlot,
  RotateCcw,
  GitCompare,
  AlertTriangle,
  X,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent } from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import { DonutChart } from "@/components/ui/donut-chart"
import { FitHeight } from "@/components/FitHeight"
import {
  ResumoPerdasDanos,
  NotasResumoCenario,
} from "@/components/ResumoPerdasDanos"
import { CotaCanvasLayer } from "@/components/CotaCanvasLayer"
import { CotaControle } from "@/components/CotaControle"
import { useCotas, useCotaAtingidos } from "@/hooks/useCotas"
import { useResidencias } from "@/hooks/useResidencias"
import { COTAS_CENARIO, popAtingidaNaCota } from "@/lib/cotas"
import {
  COR_RESIDENCIAS,
  GRADE_ATINGIDOS,
  GRADE_SEM_ATINGIDO,
  GRADE_SEM_DADO,
  GRADE_TOTAL,
  resultadoDoCenario,
} from "@/lib/residencias"
import { ResidenciasLayer } from "@/components/map/ResidenciasLayer"
import { ResidenciasTab } from "@/components/ResidenciasTab"
import { DanoEvitadoPainel, DiferencaAba } from "@/components/DanoEvitadoPainel"
import { calcPct, compactoBr, formatoBr } from "@/lib/formatos"
import { AVISO_COTAS_SIMULACAO, AVISO_MAIO_2024_MAIS_50 } from "@/lib/avisos"
import { PopulacaoKpi } from "@/components/PopulacaoKpi"
import { CotasPanel } from "@/components/CotasPanel"
import { MetricInfoPopover } from "@/components/MetricInfoPopover"
import { CenariosComparatorModal } from "@/components/CenariosComparatorModal"
import {
  ALTURA_SIMULACAO,
  EVENTOS_SIMULACAO,
  INTERVENCAO_PADRAO,
  INTERVENCOES,
  abaDoPainel,
  desmontarEfetivo,
  eventoDoCodigo,
  lerIntervencao,
  nomeEfetivo,
  scenarioSlug,
  slugify,
  temIntervencao,
  todosNomesEfetivos,
  type IntervencaoId,
} from "@/lib/cenarios"
import { detectarPilha, pontosNaPilha } from "@/lib/pilhas"
import { calcEmp, calcEdu, calcSau, STAFF_COLS } from "@/lib/metricas"
import {
  atingidosDoIndice,
  type CenariosPontosIndice,
} from "@/lib/pontos-atingidos"

// maplibre-gl 6 is ESM-only: worker is copied to public/ by `pnpm copy:maplibre`.
setWorkerUrl("/maplibre/maplibre-gl-worker.mjs")

// ─── Constantes ──────────────────────────────────────────────────────────────

const COLORS = {
  empresas: "#2563eb",
  educacao: "#16a34a",
  saude: "#dc2626",
  cenario: "#1d4ed8",
  infra: "#f59e0b",
  agricultura: "#6B8E23",
  patrimonio: "#a16207",
}

const INFRA_COLORS: Record<string, string> = {
  Logradouros: "#e67e22",
  Quadras: "#8e44ad",
  Terrenos: "#27ae60",
}

// Coordenadas geográficas dos rasters MapBiomas (EPSG:4326): [NW, NE, SE, SW]
// Agricultura e Cobertura usam o mesmo TIFF extent (município de Rio Grande)
const RASTER_COORDS: [
  [number, number],
  [number, number],
  [number, number],
  [number, number],
] = [
  [-52.69778, -31.76883],
  [-52.058269, -31.76883],
  [-52.058269, -32.648461],
  [-52.69778, -32.648461],
]

// Paleta para gráficos de rosca
const DONUT_COLORS = [
  "#1e404a",
  "#2563eb",
  "#16a34a",
  "#dc2626",
  "#d97706",
  "#7c3aed",
  "#0891b2",
  "#be185d",
  "#059669",
  "#b45309",
]

// Cores por classe de cobertura (MapBiomas Col.10) — sem classes agricolas
const COBERTURA_COLORS: Record<string, string> = {
  Silvicultura: "#7a5900",
  "Campo Alagado e Area Pantanosa": "#519799",
  "Formacao Campestre": "#d6bc74",
  "Mosaico de Usos": "#E8C06B",
  "Restinga Arborea": "#02d659",
  "Restinga Herbacea": "#ad5100",
}

// Cores por cultura agricola
const AGRI_COLORS: Record<string, string> = {
  Soja: "#D4A017",
  Arroz: "#4FC3F7",
  "Outras Lavouras Temporarias": "#AED581",
}

// CIEX brand
const C = {
  primary: "#1E404A",
  dark: "#163037",
  field: "#255362",
  bg: "#ffffff",
  cardBg: "#f8f9fa",
  border: "#e2e5e2",
  muted: "#6b7a69",
}

// Gradiente de marca CIEX (135°) — usado em cabeçalhos de card, header e painéis
const BRAND_GRADIENT = `linear-gradient(135deg, ${C.primary} 0%, ${C.field} 100%)`

// Efeito "glass" Apple HIG (glassmorphism com saturação e reflexo especular superior)
// `tint` opcional: cor de marca aplicada como fundo translúcido (ex.: header sobre o mapa).
const glassStyle = (opacity = 0.65, tint?: string) =>
  ({
    backgroundColor: tint
      ? `${tint}${Math.round(opacity * 255)
          .toString(16)
          .padStart(2, "0")}`
      : `rgba(255,255,255,${opacity})`,
    backdropFilter: "saturate(190%) blur(20px)",
    WebkitBackdropFilter: "saturate(190%) blur(20px)",
    border: tint
      ? `0.5px solid rgba(255,255,255,0.22)`
      : "0.5px solid rgba(255,255,255,0.7)",
    boxShadow: tint
      ? "0 8px 32px rgba(0,0,0,0.16), inset 0 1px 0 rgba(255,255,255,0.25)"
      : "0 8px 32px rgba(0,0,0,0.06), 0 1px 3px rgba(0,0,0,0.02), inset 0 1px 0 rgba(255,255,255,0.9)",
  }) as const

// Fundo padrão de TODOS os cards/gráficos/elementos do Painel (translúcido com Apple Glass)
const PANEL_CARD_BG = "rgba(255,255,255,0.65)"
const PANEL_TRACK_BG = "rgba(30,64,74,0.08)"

// Tipografia fluida do header (clamp: min, vw, max) — evita quebra em notebooks pequenos
const HEADER_FLUID = {
  logoH: "clamp(20px, 1.8vw, 28px)",
  logoHSecondary: "clamp(17px, 1.55vw, 24px)",
  titleSize: "clamp(11px, 1.05vw, 15px)",
  subtitleSize: "clamp(7px, 0.65vw, 9px)",
  selectLabelSize: "clamp(7px, 0.65vw, 9px)",
  selectTriggerSize: "clamp(9px, 0.85vw, 11px)",
}

// Botões de navegação do cabeçalho (Perdas · Danos Físicos · Metodologia) no padrão Apple Capsule Pill
const NAV_LINK_CLASS =
  "apple-pill flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 font-semibold whitespace-nowrap text-white/90 hover:bg-white/20 hover:text-white focus-visible:outline-none active:scale-[0.97] transition-all duration-150 shadow-xs"
const NAV_LINK_STYLE = {
  fontSize: "var(--btn-size)",
  height: "var(--btn-h)",
} as const

// Tipografia fluida dos cards do painel de análise (clamp: min, vh, max) — o painel rola verticalmente
const PANEL_FLUID = {
  donutCss: "clamp(120px, 19vh, 170px)",
  donutStroke: 22,
  fontValor: "clamp(16px, 2.4vh, 24px)",
  fontLabel: "clamp(8px, 1.05vh, 10px)",
}

// Header em glass tintado com a marca CIEX (gradiente translúcido + blur Apple HIG do mapa por trás)
const HEADER_GLASS = {
  backgroundImage:
    "linear-gradient(135deg, rgba(30,64,74,0.85) 0%, rgba(37,83,98,0.85) 100%)",
  backdropFilter: "saturate(190%) blur(24px)",
  WebkitBackdropFilter: "saturate(190%) blur(24px)",
  border: "0.5px solid rgba(255,255,255,0.22)",
  boxShadow: "0 8px 32px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.3)",
} as const

// Simulações dos eventos (a intervenção é escolhida no seletor ao lado; ver lib/cenarios.ts). Substituem os antigos
// "Cenário Setembro 2023" e "Cenário Maio 2024"; os links antigos (?cenario=setembro-2023 e maio-2024) levam a elas.
const CENARIOS = [
  ...EVENTOS_SIMULACAO.map((e) => e.nome),
  "Simulação de Maio de 2024 + 50%",
  "Nível da Lagoa + Chuva Acumulada – 16/05/2024",
  COTAS_CENARIO, // água avançando por cota (só exposição; ver hooks/useCotas.ts)
]
// Estado inicial das camadas (usado também pelo botão "Reiniciar" do cabeçalho). "Uso e Cobertura da Terra" começa
// desligada no mapa (raster pesado e colorido); a aba Cobertura do Painel aparece sempre e os dados carregam do mesmo jeito.
const CAMADAS_INICIAIS = [
  "Empresas",
  "Saúde",
  "Educação",
  "Agricultura",
  "Infraestrutura",
  "Patrimônio Histórico",
]
const INFRA_INICIAIS = ["Logradouros", "Terrenos"] // deve bater com defaultInfra da carga inicial
// Cenário inicial ao carregar sem permalink — independente da posição no
// array acima, para a ordem de exibição não mudar o comportamento padrão.
const DEFAULT_CENARIO = "Simulação de Maio de 2024"

// Códigos curtos e legíveis para a URL (?cenario=<código>) — independentes do
// slug interno usado nos nomes de arquivo (scenarioSlug/slugify), para não
// acoplar a estética do link compartilhável à convenção de nomenclatura dos
// dados. Todo cenário novo precisa de uma entrada aqui.
const CENARIO_URL_SLUGS: Record<string, string> = {
  "Simulação de Maio de 2024 + 50%": "maio-2024-mais-50",
  "Nível da Lagoa + Chuva Acumulada – 16/05/2024": "lagoa-chuva-16-05-2024",
  ...Object.fromEntries(EVENTOS_SIMULACAO.map((e) => [e.nome, e.codigo])),
  [COTAS_CENARIO]: "todas-as-cotas",
}
const cenarioParaUrl = (nome: string) =>
  CENARIO_URL_SLUGS[nome] ?? slugify(nome)
const VISTA_SIMULACAO = { lng: -52.15651, lat: -32.06074, zoom: 12.37 }
// Câmera de cada cenário (centro e zoom), usada como posição inicial e ao trocar de cenário.
// Cenário sem entrada aqui enquadra a mancha (fitBounds). Uma URL com lng/lat/zoom explícitos tem prioridade.
const CENARIO_VISTA: Record<
  string,
  { lng: number; lat: number; zoom: number }
> = {
  // As 4 simulações usam a mesma vista, qualquer que seja a intervenção (ver vistaDoCenario)
  ...Object.fromEntries(
    EVENTOS_SIMULACAO.map((e) => [e.nome, VISTA_SIMULACAO])
  ),
  "Simulação de Maio de 2024 + 50%": {
    lng: -52.17973,
    lat: -32.101,
    zoom: 11.49,
  },
  "Nível da Lagoa + Chuva Acumulada – 16/05/2024": {
    lng: -52.15801,
    lat: -32.05772,
    zoom: 11.8,
  },
  [COTAS_CENARIO]: { lng: -52.16004, lat: -32.06034, zoom: 12.38 },
}
// Vista de um cenário; o nome efetivo de uma simulação ("... – Diques") vale a vista do evento.
const vistaDoCenario = (cenario: string) =>
  CENARIO_VISTA[desmontarEfetivo(cenario).evento]
// Código de URL → cenário (nome efetivo nas simulações, combinando com `?intervencao=`; inválido cai no padrão).
const urlParaCenario = (codigo: string, intervencao?: string | null) => {
  const nome =
    CENARIOS.find((c) => CENARIO_URL_SLUGS[c] === codigo) ??
    eventoDoCodigo(codigo) // inclui os códigos antigos (setembro-2023, maio-2024, simulacao-29-09-2023...)
  return nome && temIntervencao(nome)
    ? nomeEfetivo(nome, lerIntervencao(intervencao))
    : nome
}

const MOTIVO_SEM_INTERVENCAO =
  "Disponível nas simulações de Setembro de 2023, Novembro de 2023, Maio de 2024 e Junho de 2025"
const AVISO_SIMULACAO =
  'Simulação hidrodinâmica (modelo TELEMAC): não é previsão nem dado observado. Área atingida = lâmina d\'água ≥ 10 cm. "Sem intervenção" é a base de comparação das intervenções (dano evitado), não o evento real.'
const avisoDoCenario = (cenario: string) =>
  temIntervencao(desmontarEfetivo(cenario).evento)
    ? AVISO_SIMULACAO
    : AVISO_MANCHA_BINARIA

const AVISO_MANCHA_BINARIA =
  "Mancha binária: áreas com lâmina d'água ≥ 10 cm decorrente de acúmulo de chuva. Não indica extensão de alagamento contínuo nem profundidade além do limiar mínimo."

// Manchas estilizadas por raster (altura da lâmina d'água), em vez do
// preenchimento de cor única usado pelos demais cenários. Bounds e paleta
// derivados do estilo QGIS (.qml) original — ver pipeline/converter_manchas_altura.py
// e README.md ("Manchas de altura da lâmina d'água") para a metodologia completa.
// A área atingida é a união das duas simulações (nível da lagoa + chuva
// acumulada); no raster, a classificação da Lagoa tem prioridade onde as
// duas se sobrepõem, com o lilás da Chuva preenchendo o restante.
const ALTURA_MANCHAS: Record<
  string,
  {
    coords: [
      [number, number],
      [number, number],
      [number, number],
      [number, number],
    ]
    legenda: { label: string; cor: string }[]
  }
> = {
  "Nível da Lagoa + Chuva Acumulada – 16/05/2024": {
    coords: [
      [-52.204013, -32.023926], // NW — preencher com o output do script
      [-52.071023, -32.023926], // NE
      [-52.071023, -32.1052], // SE
      [-52.204013, -32.1052], // SW
    ],
    legenda: [
      { label: "45–64 cm", cor: "#4b0082" },
      { label: "65–84 cm", cor: "#00ffff" },
      { label: "85–104 cm", cor: "#00ff00" },
      { label: "105–124 cm", cor: "#ffff00" },
      { label: "125–144 cm", cor: "#ff7f00" },
      { label: "≥145 cm", cor: "#ff0000" },
      { label: "Chuva acumulada ≥10cm", cor: "#ba82e6" },
    ],
  },
  // as 12 simulações com intervenção compartilham limites e legenda (lib/cenarios.ts)
  ...Object.fromEntries(
    todosNomesEfetivos().map((nome) => [nome, ALTURA_SIMULACAO])
  ),
}

const INFRA_LAYERS = ["Logradouros", "Quadras", "Terrenos"]

// Polígono do mundo todo, para o véu claro sobre o mapa-base
const VEU_MUNDO: GeoJSON.Feature<GeoJSON.Polygon> = {
  type: "Feature",
  properties: {},
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [-180, -85],
        [180, -85],
        [180, 85],
        [-180, 85],
        [-180, -85],
      ],
    ],
  },
}
const EMPTY_GEO: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: [],
}

const INFRA_TAMANHOS_MB: Record<string, number> = {
  Terrenos: 17,
}

const STAFF_LABELS: Record<string, string> = {
  staff_acs_endemias: "ACS/Endemias",
  staff_admin_gestao_apoio: "Admin/Gestão",
  staff_diag_lab_imagem: "Diag/Imagem",
  staff_enfermagem: "Enfermagem",
  staff_farmacia: "Farmácia",
  staff_medicos: "Médicos",
  staff_odontologia: "Odontologia",
  staff_outros: "Outros",
  staff_outros_superior_saude: "Outros (Sup.)",
  staff_servicos_gerais: "Serviços Gerais",
  staff_transporte_urgencia: "Transporte",
}

const DEP_LABELS: Record<string, string> = {
  "1": "Federal",
  "2": "Estadual",
  "3": "Municipal",
  "4": "Privada",
}

// ─── Utilitários ─────────────────────────────────────────────────────────────

// Cenário sem agricultura atingida não tem .fgb (o arquivo é removido por estar vazio). As estatísticas
// agrícolas ({} quando não há nada) existem para todo cenário e dizem isso sem gerar 404 no console.
async function loadAgriculturaAtingida(
  sSlug: string,
  signal?: AbortSignal
): Promise<any> {
  const base = "/dados_convertidos/rio_grande/cenarios"
  try {
    const r = await fetchRobusto(
      `${base}/agricultura_stats_${sSlug}.json`,
      signal ? { signal } : {}
    )
    if (r.ok) {
      const stats = await r.json()
      if (!stats || Object.keys(stats).length === 0) return null
    }
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e
  }
  return loadFGB(`${base}/agricultura_ATINGIDOS_${sSlug}.fgb.gz`, signal)
}

/**
 * fetch com novas tentativas (até 3, com espera crescente) para falha de rede e para 5xx/408/429: na abertura do painel
 * dezenas de arquivos são pedidos de uma vez e, sem isto, um pedido que falhava virava "dado ausente" em silêncio
 * (mapa sem mancha até atualizar a página). Respostas 4xx (ex.: 404, arquivo que não existe) voltam sem repetir.
 */
async function fetchRobusto(
  url: RequestInfo | URL,
  init?: RequestInit,
  tentativas = 3
): Promise<Response> {
  let ultimo: unknown
  for (let i = 0; i < tentativas; i++) {
    try {
      const r = await globalThis.fetch(url, init)
      if (r.ok || (r.status < 500 && r.status !== 408 && r.status !== 429))
        return r
      ultimo = new Error(`HTTP ${r.status}`)
    } catch (e) {
      if ((e as Error).name === "AbortError") throw e
      ultimo = e
    }
    if (init?.signal?.aborted) break
    await new Promise((res) => setTimeout(res, 400 * (i + 1)))
  }
  throw ultimo
}

async function loadFGB(url: string, signal?: AbortSignal): Promise<any> {
  const res = await fetchRobusto(url, signal ? { signal } : {})
  if (!res.ok || !res.body) return null
  const stream =
    url.endsWith(".gz") && typeof DecompressionStream !== "undefined"
      ? res.body.pipeThrough(new DecompressionStream("gzip"))
      : res.body
  const features: any[] = []
  for await (const f of flatgeobuf.geojson.deserialize(stream)) {
    features.push(f)
  }
  return { type: "FeatureCollection", features }
}

// slugify e scenarioSlug vêm de @/lib/cenarios (mesma regra de pipeline/cenarios_intervencao.py)

const normalizeDep = (val: string) => DEP_LABELS[val] || val

// Remove prefixo numérico de classificação (ex.: "6- Arquitetura Civil Privada" → "Arquitetura Civil Privada")
const normalizeTipologia = (val: string) => val.replace(/^\d+-\s*/, "").trim()

// Seções CNAE 2.0 — a fonte (RAIS) vem em caixa alta e sem acentos; mapeamos para o rótulo correto em pt-BR
const SETOR_LABELS: Record<string, string> = {
  "ADMINISTRACAO PUBLICA, DEFESA E SEGURIDADE SOCIAL":
    "Administração Pública, Defesa e Seguridade Social",
  "AGRICULTURA, PECUARIA, PRODUCAO FLORESTAL, PESCA E AQUICULTURA":
    "Agricultura, Pecuária, Produção Florestal, Pesca e Aquicultura",
  "AGUA, ESGOTO, GESTAO DE RESIDUOS E DESCONTAMINACAO":
    "Água, Esgoto, Gestão de Resíduos e Descontaminação",
  "ALOJAMENTO E ALIMENTACAO": "Alojamento e Alimentação",
  "ARTES, CULTURA, ESPORTE E RECREACAO": "Artes, Cultura, Esporte e Recreação",
  "ATIVIDADES ADMINISTRATIVAS E SERVICOS COMPLEMENTARES":
    "Atividades Administrativas e Serviços Complementares",
  "ATIVIDADES FINANCEIRAS E SEGUROS": "Atividades Financeiras e Seguros",
  "ATIVIDADES IMOBILIARIAS": "Atividades Imobiliárias",
  "ATIVIDADES PROFISSIONAIS, CIENTIFICAS E TECNICAS":
    "Atividades Profissionais, Científicas e Técnicas",
  "COMERCIO; REPARACAO DE VEICULOS": "Comércio; Reparação de Veículos",
  CONSTRUCAO: "Construção",
  EDUCACAO: "Educação",
  "ELETRICIDADE E GAS": "Eletricidade e Gás",
  "INDUSTRIAS DE TRANSFORMACAO": "Indústrias de Transformação",
  "INDUSTRIAS EXTRATIVAS": "Indústrias Extrativas",
  "INFORMACAO E COMUNICACAO": "Informação e Comunicação",
  "OUTRAS ATIVIDADES DE SERVICOS": "Outras Atividades de Serviços",
  "SAUDE HUMANA E SERVICOS SOCIAIS": "Saúde Humana e Serviços Sociais",
  "TRANSPORTE, ARMAZENAGEM E CORREIO": "Transporte, Armazenagem e Correio",
}
const normalizeSetor = (val: string) => SETOR_LABELS[val] || val

// formatoBr, compactoBr e calcPct vêm de @/lib/formatos (compartilhados com as páginas de Perdas e Danos)

// ─── Métricas ────────────────────────────────────────────────────────────────

const calcPatrimonio = (base: any) => {
  if (!base?.features) return { total: 0, tipos: {} as Record<string, number> }
  const tipos: Record<string, number> = {}
  base.features.forEach((f: any) => {
    const t = normalizeTipologia(String(f.properties?.Tipologia || ""))
    if (t) tipos[t] = (tipos[t] || 0) + 1
  })
  return { total: base.features.length, tipos }
}

// ─── Dashboard ───────────────────────────────────────────────────────────────

export default function Dashboard() {
  const mapRef = useRef<MapRef>(null)
  // A câmera já nasce na posição correta (da URL, se houver, senão o enquadramento
  // padrão abaixo) — inicia true para sempre pular a animação de fitBounds do
  // carregamento inicial (nunca é lido/escrito durante o render).
  const hasFlownInitialRef = useRef(true)
  const estiloReaplicadoRef = useRef(false)

  const [initialViewState] = useState(() => {
    const padrao = vistaDoCenario(DEFAULT_CENARIO)
    if (typeof window === "undefined") {
      return {
        longitude: padrao.lng,
        latitude: padrao.lat,
        zoom: padrao.zoom,
        pitch: 0,
        bearing: 0,
      }
    }
    const p = new URLSearchParams(window.location.search)
    const z = p.get("zoom")
    const lat = p.get("lat")
    const lng = p.get("lng")
    // Sem lng/lat/zoom na URL, a câmera nasce na vista do cenário pedido em `?cenario=` (ou do cenário padrão).
    const codigo = p.get("cenario")
    const vista =
      vistaDoCenario((codigo && urlParaCenario(codigo)) || DEFAULT_CENARIO) ??
      padrao

    return {
      longitude: lng ? parseFloat(lng) : vista.lng,
      latitude: lat ? parseFloat(lat) : vista.lat,
      zoom: z ? parseFloat(z) : vista.zoom,
      pitch: 0,
      bearing: 0,
    }
  })
  // Lido diretamente na inicialização (não em useEffect) porque o efeito que
  // carrega base+atingidos+mancha roda antes de qualquer outro useEffect com
  // deps vazias definido mais abaixo no componente — um useEffect separado só
  // para ler `?cenario=` nunca chegaria a tempo de influenciar essa primeira carga.
  const permalinkCenarioRef = useRef<string | null>(
    typeof window === "undefined"
      ? null
      : new URLSearchParams(window.location.search).get("cenario")
  )
  // `?intervencao=` (só vale nas simulações; inválido cai em "sem-intervencao"), lido junto do `?cenario=`
  const permalinkIntervencaoRef = useRef<string | null>(
    typeof window === "undefined"
      ? null
      : new URLSearchParams(window.location.search).get("intervencao")
  )
  const headerRef = useRef<HTMLElement>(null)
  // Deslocamento vertical dos painéis flutuantes; acompanha a altura do header
  // (que cresce quando os botões de camada quebram linha em telas menores).
  const [panelTop, setPanelTop] = useState(90)

  // Nas simulações `cenario` é o nome efetivo ("Simulação de Setembro de 2023 – Diques"): tudo que deriva dele (slug dos
  // arquivos, raster, vista, aviso) segue igual. O evento e a intervenção são derivados logo antes do `return`.
  const [cenario, setCenario] = useState<string>("(nenhum)")
  // Aviso metodológico temporário ao selecionar cenários com mancha binária
  // (ex.: o componente de chuva acumulada da mancha combinada) — some sozinho
  // após 13s ou ao ser fechado manualmente.
  const [avisoMancha, setAvisoMancha] = useState<string | null>(null)

  const [camadas, setCamadas] = useState<string[]>(CAMADAS_INICIAIS)
  const [infraAtivas, setInfraAtivas] = useState<string[]>(INFRA_INICIAIS)
  const [tabAtiva, setTabAtiva] = useState("resumo")
  const [mapReady, setMapReady] = useState(false)
  const [showHeatmapPopulacao, setShowHeatmapPopulacao] = useState(false)
  const [showHeatmapEmpresas, setShowHeatmapEmpresas] = useState(false)
  const [showHeatmapSaude, setShowHeatmapSaude] = useState(false)
  const [showHeatmapEducacao, setShowHeatmapEducacao] = useState(false)

  const [filtroSetor, setFiltroSetor] = useState("(todos)")
  const [filtroDep, setFiltroDep] = useState("(todas)")
  const [filtroTipo, setFiltroTipo] = useState("(todas)")
  const [filtroTipologia, setFiltroTipologia] = useState("(todas)")

  const [showPainelAnalise, setShowPainelAnalise] = useState(true)
  const [showFiltros, setShowFiltros] = useState(true)
  const [showComparador, setShowComparador] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [erroCarga, setErroCarga] = useState(false) // a carga inicial falhou mesmo com novas tentativas
  const [showLegenda, setShowLegenda] = useState(true) // nasce aberta e se recolhe sozinha (como os Filtros)
  const [showMancha, setShowMancha] = useState(true)
  const [showListaLogradouros, setShowListaLogradouros] = useState(false)
  const [showListaEscolas, setShowListaEscolas] = useState(false)
  const [showListaHospitais, setShowListaHospitais] = useState(false)
  const [showListaUBS, setShowListaUBS] = useState(false)
  const [showListaAmbulat, setShowListaAmbulat] = useState(false)

  const [baseEmpresas, setBaseEmpresas] = useState<any>(null)
  const [baseEducacao, setBaseEducacao] = useState<any>(null)
  const [baseSaude, setBaseSaude] = useState<any>(null)
  const [popData, setPopData] = useState<any>(null)
  const [baseCobertura, setBaseCobertura] = useState<any>(null)
  const [baseAgricultura, setBaseAgricultura] = useState<any>(null)
  // Áreas geodésicas (ha) pré-computadas das camadas BASE de cobertura e agricultura (~600 bytes),
  // evitando baixar ~20,5 MB de polígonos base na abertura (ver pipeline/gerar_uso_solo_stats.py).
  const [usoSoloBaseStats, setUsoSoloBaseStats] = useState<{
    agricultura: { tipo_cultura: string; classe?: number; ha: number }[]
    cobertura: { tipo_classe: string; classe?: number; ha: number }[]
  } | null>(null)
  const [baseInfra, setBaseInfra] = useState<Record<string, any>>({})
  // Estatísticas de infra pré-computadas offline (contagens/flags por camada) —
  // permite o Painel mostrar todas as camadas de Infraestrutura mesmo as que
  // não estão ativas no mapa, sem precisar baixar a geometria completa
  // (Terrenos sozinho tem ~28MB). Ver pipeline/gerar_infra_stats.py.
  const [infraStats, setInfraStats] = useState<Record<string, any> | null>(null)
  const [basePatrimonio, setBasePatrimonio] = useState<any>(null)
  // Índice compacto de pontos atingidos por cenário (~50 KB para todos os 16 cenários x 4 setores),
  // substituindo 64 arquivos GeoJSON redundantes e 4 requisições HTTP por troca de cenário.
  const cenariosPontosRef = useRef<CenariosPontosIndice | null>(null)

  const [atingidosEmpresas, setAtingidosEmpresas] = useState<any>(null)
  const [atingidosEducacao, setAtingidosEducacao] = useState<any>(null)
  const [atingidosSaude, setAtingidosSaude] = useState<any>(null)
  const [atingidosCobertura, setAtingidosCobertura] = useState<any>(null)
  const [atingidosAgricultura, setAtingidosAgricultura] = useState<any>(null)
  const [atingidosInfra, setAtingidosInfra] = useState<Record<string, any>>({})
  const [atingidosPatrimonio, setAtingidosPatrimonio] = useState<any>(null)
  const [manchaCenario, setManchaCenario] = useState<any>(null)

  // Cenário "Simulação por Cotas": água avançando por cota (raster) e, a cada cota, os pontos sob a água.
  // Só empresas/educação/saúde têm dado por ponto em cada cota; o resto (cobertura, agricultura, patrimônio,
  // infra) fica vazio neste modo.
  const cotas = useCotas(cenario)
  const residencias = useResidencias()
  const cotaAting = useCotaAtingidos(cotas, {
    empresas: baseEmpresas,
    educacao: baseEducacao,
    saude: baseSaude,
    patrimonio: basePatrimonio,
  })
  useEffect(() => {
    if (!cotas.cotasAtivo) return
    setAtingidosEmpresas(cotaAting.empresas)
    setAtingidosEducacao(cotaAting.educacao)
    setAtingidosSaude(cotaAting.saude)
    setAtingidosPatrimonio(cotaAting.patrimonio)
  }, [cotas.cotasAtivo, cotaAting])

  // População do Painel (KPI do Resumo e da aba "Por cota"): total do município e atingida no cenário ou, na Simulação
  // por Cotas, na cota em exibição (acumulada, como os atingidos). Sem a série de cotas carregada ainda, mostra 0 em vez
  // de "não calculada" piscando.
  const popPainel = useMemo(() => {
    const rg = popData?.["Rio Grande"]
    if (!rg) return null
    const cenSlug = cenario.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    const popCen = cotas.cotasAtivo
      ? cotas.cotaRaster.meta
        ? popAtingidaNaCota(rg.cotas, cotas.cotaRaster.meta.cotas, cotas.nCotas)
        : { pop_atingida: 0, pct_atingida: 0 }
      : cenario !== "(nenhum)"
        ? rg.cenarios?.[cenSlug]
        : null
    return {
      popTotal: rg.pop_total as number,
      popCen,
      rotular: cenario !== "(nenhum)",
    }
  }, [popData, cenario, cotas.cotasAtivo, cotas.cotaRaster.meta, cotas.nCotas])

  const [baseReady, setBaseReady] = useState(false)
  // true = carga inicial ainda em andamento; cenário effect deve ser ignorado até o mount terminar
  const initialLoadDoneRef = useRef(false)
  // Evita que o effect de cenário refaça o fetch/animação logo após a carga inicial
  // (a carga inicial já buscou os dados e ajustou o mapa para o cenário inicial).
  const skipInitialScenarioRef = useRef(false)
  // Evento (sem a intervenção) da última carga de uma simulação: trocar só a intervenção dentro do mesmo evento
  // não precisa do voo da câmera nem dos 5 s de espera (a mancha e os atingidos já estão no mesmo enquadramento).
  const eventoCarregadoRef = useRef<string | null>(null)

  const [cursor, setCursor] = useState("grab")
  const [popupInfo, setPopupInfo] = useState<{
    lngLat: [number, number]
    properties: any
    source: string
  } | null>(null)

  // Carrega base + atingidos + mancha juntos para evitar flash de camadas
  useEffect(() => {
    const ctrl = new AbortController()
    const { signal } = ctrl
    setIsLoading(true)

    // Não zerar o ref aqui: em desenvolvimento o React (StrictMode) roda este efeito duas vezes, e a segunda
    // execução perdia o permalink e caía no cenário padrão (ex.: ?cenario=todas-as-cotas abria Maio 2024).
    const desired = permalinkCenarioRef.current
    // `desired` é o código amigável da URL (CENARIO_URL_SLUGS) — ver o efeito
    // que escreve `?cenario=`, mais abaixo.
    const initialCenario =
      (desired && urlParaCenario(desired, permalinkIntervencaoRef.current)) ||
      // O padrão é uma simulação: precisa do nome efetivo ("... – Sem intervenção"), que é o do arquivo da mancha;
      // com o nome-base a mancha não existia e o painel abria sem cenário até a página ser atualizada.
      nomeEfetivo(DEFAULT_CENARIO, INTERVENCAO_PADRAO)
    const isCotasInicial = initialCenario === COTAS_CENARIO
    const sSlug = scenarioSlug(initialCenario)
    const statsSlug = isCotasInicial
      ? scenarioSlug(nomeEfetivo(DEFAULT_CENARIO, INTERVENCAO_PADRAO))
      : sSlug
    const defaultInfra = ["Logradouros", "Terrenos"] // deve bater com infraAtivas inicial

    const infraAtingidosPromises = isCotasInicial
      ? []
      : defaultInfra.map((infra) => {
          const iSlug = slugify(infra)
          const useFgb = iSlug === "terrenos" || iSlug === "quadras"
          const url = `/dados_convertidos/rio_grande/cenarios/infra_${iSlug}_ATINGIDOS_${sSlug}.${useFgb ? "fgb.gz" : "geojson"}`
          return (
            useFgb
              ? loadFGB(url, signal)
              : fetchRobusto(url, { signal }).then((r) =>
                  r.ok ? r.json() : null
                )
          )
            .then((d: any) => ({ infra, d }))
            .catch(() => ({ infra, d: null }))
        })

    Promise.all([
      // Base
      fetchRobusto("/dados_convertidos/rio_grande/empresas_BASE.geojson", {
        signal,
      }).then((r) => (r.ok ? r.json() : null)),
      fetchRobusto("/dados_convertidos/rio_grande/educacao_BASE.geojson", {
        signal,
      }).then((r) => (r.ok ? r.json() : null)),
      fetchRobusto("/dados_convertidos/rio_grande/saude_BASE.geojson", {
        signal,
      }).then((r) => (r.ok ? r.json() : null)),
      fetchRobusto("/dados_convertidos/rio_grande/patrimonio_BASE.geojson", {
        signal,
      }).then((r) => (r.ok ? r.json() : null)),
      // Índice compacto de pontos atingidos (empresas, educação, saúde, patrimônio) para todos os cenários
      fetchRobusto("/dados_convertidos/rio_grande/cenarios_pontos.json", {
        signal,
      }).then((r) => (r.ok ? r.json() : null)),
      // Mancha (ausente em Simulação por Cotas, que usa raster dinâmico)
      isCotasInicial
        ? Promise.resolve(null)
        : fetchRobusto(
            `/dados_convertidos/rio_grande/cenarios/${sSlug}.geojson`,
            {
              signal,
            }
          ).then((r) => (r.ok ? r.json() : null)),
      // Atingidos poligonais (cobertura e agricultura)
      isCotasInicial
        ? Promise.resolve(null)
        : loadFGB(
            `/dados_convertidos/rio_grande/cenarios/cobertura_ATINGIDOS_${sSlug}.fgb.gz`,
            signal
          ),
      isCotasInicial
        ? Promise.resolve(null)
        : loadAgriculturaAtingida(sSlug, signal),
      fetchRobusto("/dados_convertidos/populacao_atingida.json", {
        signal,
      }).then((r) => (r.ok ? r.json() : null)),
      Promise.all(infraAtingidosPromises),
      fetchRobusto(
        `/dados_convertidos/rio_grande/cenarios/infra_stats_${statsSlug}.json`,
        { signal }
      ).then((r) => (r.ok ? r.json() : null)),
      fetchRobusto("/dados_convertidos/rio_grande/uso_solo_base_stats.json", {
        signal,
      }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(
        ([
          emp,
          edu,
          sau,
          patr,
          cenariosPontosJson,
          mancha,
          aCob,
          aAgr,
          popJson,
          infraResults,
          infraStatsJson,
          usoSoloStatsJson,
        ]) => {
          if (signal.aborted) return
          // Sem a mancha o cenário inicial não existe (exceto Simulação por Cotas, que usa raster próprio)
          if (!isCotasInicial && !mancha)
            throw new Error("mancha do cenário inicial ausente")

          if (popJson) setPopData(popJson)
          if (usoSoloStatsJson) setUsoSoloBaseStats(usoSoloStatsJson)
          cenariosPontosRef.current = cenariosPontosJson

          setBaseEmpresas(emp)
          setBaseEducacao(edu)
          setBaseSaude(sau)
          setBasePatrimonio(patr)
          setManchaCenario(mancha)
          setAtingidosEmpresas(
            isCotasInicial
              ? null
              : atingidosDoIndice(cenariosPontosJson, sSlug, "empresas", emp)
          )
          setAtingidosEducacao(
            isCotasInicial
              ? null
              : atingidosDoIndice(cenariosPontosJson, sSlug, "educacao", edu)
          )
          setAtingidosSaude(
            isCotasInicial
              ? null
              : atingidosDoIndice(cenariosPontosJson, sSlug, "saude", sau)
          )
          setAtingidosCobertura(aCob)
          setAtingidosAgricultura(aAgr)
          setAtingidosPatrimonio(
            isCotasInicial
              ? null
              : atingidosDoIndice(cenariosPontosJson, sSlug, "patrimonio", patr)
          )
          const infraData: Record<string, any> = {}
          ;(infraResults as any[]).forEach(({ infra, d }) => {
            if (d) infraData[infra] = d
          })
          setAtingidosInfra(infraData)
          setInfraStats(infraStatsJson)

          skipInitialScenarioRef.current = true
          eventoCarregadoRef.current = temIntervencao(
            desmontarEfetivo(initialCenario).evento
          )
            ? desmontarEfetivo(initialCenario).evento
            : null
          setCenario(initialCenario)
          initialLoadDoneRef.current = true
          setBaseReady(true)
          setIsLoading(false)

          requestAnimationFrame(() => {
            const map = mapRef.current?.getMap()
            if (map && mancha) {
              if (!hasFlownInitialRef.current) {
                hasFlownInitialRef.current = true
                const bbox = turf.bbox(mancha) as [
                  number,
                  number,
                  number,
                  number,
                ]
                map.fitBounds(bbox, {
                  padding: 40,
                  maxZoom: 11.8,
                  offset: [40, 60],
                  duration: 1500,
                  essential: true,
                })
              }
            }
          })
        }
      )
      .catch((e) => {
        if ((e as Error).name !== "AbortError") {
          console.error(e)
          // Sem isto, falha de rede no carregamento inicial deixava o app preso em loading.
          setIsLoading(false)
          setErroCarga(true)
        }
      })

    return () => ctrl.abort()
  }, [])

  const handleMapMoveEnd = () => {
    const map = mapRef.current?.getMap()
    if (!map) return
    const center = map.getCenter()
    const zoom = map.getZoom()

    const params = new URLSearchParams(window.location.search)
    params.set("lng", center.lng.toFixed(5))
    params.set("lat", center.lat.toFixed(5))
    params.set("zoom", zoom.toFixed(2))
    params.delete("p")
    params.delete("b")
    params.delete("z") // nome antigo do parâmetro (agora `zoom`)

    window.history.replaceState(null, "", `?${params.toString()}`)
  }

  // Timer que limpa os atingidos 5 s depois de "(nenhum)": cancelado ao trocar de cenário antes disso,
  // senão ele zerava os atingidos de "Simulação por Cotas" (ou de outro cenário escolhido em seguida).
  const limpaNenhumTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Cenário → mancha + atingidos (pula todos os runs até o mount terminar)
  useEffect(() => {
    if (!initialLoadDoneRef.current) return
    if (limpaNenhumTimerRef.current) {
      clearTimeout(limpaNenhumTimerRef.current)
      limpaNenhumTimerRef.current = null
    }
    // Pula a execução redundante disparada pelo setCenario da carga inicial
    // (dados e enquadramento do cenário inicial já foram feitos no mount).
    if (skipInitialScenarioRef.current) {
      skipInitialScenarioRef.current = false
      return
    }
    if (cenario === COTAS_CENARIO) {
      eventoCarregadoRef.current = null
      // Sem mancha nem arquivos de cenário: a água vem do raster de cotas (hooks/useCotas.ts).
      // Mantém `infraStats` para que o bloco `total` continue disponível se o usuário voltar a "(Ver Total)".
      setManchaCenario(null)
      setAtingidosCobertura(null)
      setAtingidosAgricultura(null)
      setAtingidosPatrimonio(null)
      setAtingidosInfra({})
      setIsLoading(false)
      const vista = CENARIO_VISTA[COTAS_CENARIO]
      mapRef.current?.getMap().flyTo({
        center: [vista.lng, vista.lat],
        zoom: vista.zoom,
        duration: 2500,
        essential: true,
      })
      return
    }
    if (!cenario || cenario === "(nenhum)") {
      eventoCarregadoRef.current = null
      setManchaCenario(null)
      setAtingidosEmpresas(null)
      setAtingidosEducacao(null)
      setAtingidosSaude(null)
      setAtingidosCobertura(null)
      setAtingidosAgricultura(null)
      setAtingidosPatrimonio(null)
      setAtingidosInfra((prev) => (Object.keys(prev).length === 0 ? prev : {}))
      setIsLoading(false)
      const map = mapRef.current?.getMap()
      if (map)
        map.flyTo({ center: [-52.22, -32.09], zoom: 10.8, duration: 2500 })
      return
    }
    const ctrl = new AbortController()
    const { signal } = ctrl
    const sSlug = scenarioSlug(cenario)
    const eventoDoCenario = desmontarEfetivo(cenario).evento
    const mesmoEvento =
      temIntervencao(eventoDoCenario) &&
      eventoCarregadoRef.current === eventoDoCenario
    eventoCarregadoRef.current = temIntervencao(eventoDoCenario)
      ? eventoDoCenario
      : null
    setIsLoading(true)
    setAtingidosCobertura(null)
    setAtingidosAgricultura(null)
    setAtingidosInfra({})
    setInfraStats(null)

    const infraPromises = infraAtivas.map((infra) => {
      const iSlug = slugify(infra)
      const useFgb = iSlug === "terrenos" || iSlug === "quadras"
      const ext = useFgb ? "fgb.gz" : "geojson"
      const url = `/dados_convertidos/rio_grande/cenarios/infra_${iSlug}_ATINGIDOS_${sSlug}.${ext}`
      return (
        useFgb
          ? loadFGB(url, signal)
          : fetchRobusto(url, { signal }).then((r) => (r.ok ? r.json() : null))
      )
        .then((d: any) => ({ infra, d }))
        .catch(() => ({ infra, d: null }))
    })

    // Setores pontuais vêm direto do índice compacto em memória (0 requisições HTTP).
    const idxPontos = cenariosPontosRef.current
    setAtingidosEmpresas(
      atingidosDoIndice(idxPontos, sSlug, "empresas", baseEmpresas)
    )
    setAtingidosEducacao(
      atingidosDoIndice(idxPontos, sSlug, "educacao", baseEducacao)
    )
    setAtingidosSaude(atingidosDoIndice(idxPontos, sSlug, "saude", baseSaude))
    setAtingidosPatrimonio(
      atingidosDoIndice(idxPontos, sSlug, "patrimonio", basePatrimonio)
    )

    const dataPromises = Promise.all([
      loadFGB(
        `/dados_convertidos/rio_grande/cenarios/cobertura_ATINGIDOS_${sSlug}.fgb.gz`,
        signal
      ),
      loadAgriculturaAtingida(sSlug, signal),
      Promise.all(infraPromises),
      fetchRobusto(
        `/dados_convertidos/rio_grande/cenarios/infra_stats_${sSlug}.json`,
        { signal }
      ).then((r) => (r.ok ? r.json() : null)),
    ])

    const manchaPromise = fetchRobusto(
      `/dados_convertidos/rio_grande/cenarios/${sSlug}.geojson`,
      { signal }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((mancha) => {
        if (signal.aborted) return null
        setManchaCenario(mancha)

        if (!mesmoEvento) {
          const map = mapRef.current?.getMap()
          const vista = vistaDoCenario(cenario)
          if (map && vista) {
            map.flyTo({
              center: [vista.lng, vista.lat],
              zoom: vista.zoom,
              duration: 2500,
              essential: true,
            })
          } else if (map && mancha) {
            const bbox = turf.bbox(mancha) as [number, number, number, number]
            map.fitBounds(bbox, {
              padding: 40,
              maxZoom: 11.8,
              offset: [40, 60],
              duration: 2500,
              essential: true,
            })
          }
        }

        return mancha
      })

    Promise.all([dataPromises, manchaPromise])
      .then((res) => {
        if (!res || signal.aborted) return
        const [[cob, agr, infraResults, infraStatsJson], mancha] = res

        setManchaCenario(mancha)
        setInfraStats(infraStatsJson)
        setAtingidosCobertura(cob)
        setAtingidosAgricultura(agr)

        const newInfraData: Record<string, any> = {}
        ;(infraResults as any[]).forEach(({ infra, d }) => {
          if (d) newInfraData[infra] = d
        })
        // Substitui (não faz merge): camadas que falharam ou não existem no novo
        // cenário não podem herdar a geometria do cenário anterior.
        setAtingidosInfra(newInfraData)

        setIsLoading(false)
      })
      .catch((e) => {
        if ((e as Error).name !== "AbortError") {
          console.error(e)
          setIsLoading(false)
        }
      })

    return () => ctrl.abort()
  }, [cenario]) // eslint-disable-line react-hooks/exhaustive-deps

  // Bases de infra (geometria completa; Terrenos sozinho tem ~17 MB): só são baixadas quando "(Ver Total)" está ativo.
  // Com um cenário ativo o mapa desenha só `atingidosInfra` (e o painel lê `infraStats`), evitando baixar ~20 MB sem uso.
  useEffect(() => {
    if (!baseReady) return
    const ctrl = new AbortController()
    const { signal } = ctrl
    const precisaDaBase = !cenario || cenario === "(nenhum)"

    setBaseInfra((prev) => {
      const u = { ...prev }
      Object.keys(u).forEach((k) => {
        if (!infraAtivas.includes(k)) delete u[k]
      })
      return u
    })

    if (precisaDaBase) {
      const toLoadBase = infraAtivas.filter((i) => !baseInfra[i])
      if (toLoadBase.length > 0) {
        setIsLoading(true)
        Promise.all(
          toLoadBase.map((infra) => {
            const iSlug = slugify(infra)
            const useFgb = iSlug === "terrenos" || iSlug === "quadras"
            const url = `/dados_convertidos/rio_grande/infraestrutura/${iSlug}_BASE.${useFgb ? "fgb.gz" : "geojson"}`
            const p = useFgb
              ? loadFGB(url, signal)
              : fetchRobusto(url, { signal }).then((r) =>
                  r.ok ? r.json() : null
                )
            return p.then((d: any) => ({ infra, d })).catch(() => null)
          })
        ).then((results) => {
          if (signal.aborted) return
          results.forEach((r) => {
            if (r?.d) setBaseInfra((prev) => ({ ...prev, [r.infra]: r.d }))
          })
          setIsLoading(false)
        })
      }
    } else if (cenario !== COTAS_CENARIO) {
      const toLoadAting = infraAtivas.filter((i) => !atingidosInfra[i])
      if (toLoadAting.length > 0) {
        const sSlug = scenarioSlug(cenario)
        toLoadAting.forEach((infra) => {
          const iSlug = slugify(infra)
          const useFgb = iSlug === "terrenos" || iSlug === "quadras"
          const ext = useFgb ? "fgb.gz" : "geojson"
          const url = `/dados_convertidos/rio_grande/cenarios/infra_${iSlug}_ATINGIDOS_${sSlug}.${ext}`
          ;(useFgb
            ? loadFGB(url, signal)
            : fetchRobusto(url, { signal }).then((r) =>
                r.ok ? r.json() : null
              )
          )
            .then((d: any) => {
              if (d && !signal.aborted)
                setAtingidosInfra((prev) => ({ ...prev, [infra]: d }))
            })
            .catch(() => null)
        })
      }
    }

    return () => ctrl.abort()
  }, [infraAtivas, baseReady, cenario]) // eslint-disable-line react-hooks/exhaustive-deps

  // Permalink (leitura do `?cenario=` inicial acontece na inicialização do ref, acima)
  useEffect(() => {
    if (!initialLoadDoneRef.current) return
    const params = new URLSearchParams(window.location.search)
    if (cenario !== "(nenhum)") {
      // nas simulações o cenário é o nome efetivo: `?cenario=` leva o evento e `?intervencao=` a variante
      const { evento, intervencao } = desmontarEfetivo(cenario)
      params.set("cenario", cenarioParaUrl(evento))
      if (intervencao !== "sem-intervencao")
        params.set("intervencao", intervencao)
      else params.delete("intervencao")
    } else {
      params.delete("cenario")
      params.delete("intervencao")
    }
    const qs = params.toString()
    window.history.replaceState(
      null,
      "",
      qs ? `?${qs}` : window.location.pathname
    )
  }, [cenario])

  // Aviso metodológico: mancha binária (componente de chuva acumulada) —
  // some sozinho após 13s, tanto ao trocar de cenário quanto ao ser reaberto
  // sob demanda pelo botão de info do Painel (avisoManchaTimerRef evita dois
  // timers concorrentes fecharem um ao outro cedo demais).
  const avisoManchaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mostrarAvisoMancha = useCallback((texto: string) => {
    if (avisoManchaTimerRef.current) clearTimeout(avisoManchaTimerRef.current)
    setAvisoMancha(texto)
    avisoManchaTimerRef.current = setTimeout(() => setAvisoMancha(null), 13000)
  }, [])

  useEffect(() => {
    if (ALTURA_MANCHAS[cenario]) mostrarAvisoMancha(avisoDoCenario(cenario))
    else if (cenario === COTAS_CENARIO)
      mostrarAvisoMancha(AVISO_COTAS_SIMULACAO)
    else if (cenario === "Simulação de Maio de 2024 + 50%")
      mostrarAvisoMancha(AVISO_MAIO_2024_MAIS_50) // F3: o nome sugere +50% de área; é a água 60 cm mais alta
    else setAvisoMancha(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cenario])

  // Mede a altura do header e reposiciona os painéis (para quando os botões
  // de camada quebram linha em telas menores e o header fica mais alto).
  useEffect(() => {
    const el = headerRef.current
    if (!el) return
    const update = () => setPanelTop(el.offsetTop + el.offsetHeight + 10)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    window.addEventListener("resize", update)
    return () => {
      ro.disconnect()
      window.removeEventListener("resize", update)
    }
  }, [])

  // ─── Handlers ─────────────────────────────────────────────────────────────

  const toggleCamada = (c: string) => {
    setCamadas((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
    )
    setPopupInfo(null)
  }

  const toggleInfra = (infra: string) => {
    const ativando = !infraAtivas.includes(infra)
    const precisaDaBase = !cenario || cenario === "(nenhum)"
    if (
      ativando &&
      precisaDaBase &&
      !baseInfra[infra] &&
      INFRA_TAMANHOS_MB[infra]
    ) {
      if (
        !window.confirm(
          `"${infra}" tem ~${INFRA_TAMANHOS_MB[infra]}MB. Carregar?`
        )
      )
        return
    }
    setInfraAtivas((prev) =>
      prev.includes(infra) ? prev.filter((i) => i !== infra) : [...prev, infra]
    )
    setCamadas((prev) =>
      prev.includes("Infraestrutura") ? prev : [...prev, "Infraestrutura"]
    )
    setPopupInfo(null)
  }

  const toggleMenuInfra = () =>
    setCamadas(
      camadas.includes("Infraestrutura")
        ? camadas.filter((c) => c !== "Infraestrutura")
        : [...camadas, "Infraestrutura"]
    )

  // ─── Dados derivados ───────────────────────────────────────────────────────

  const isCenarioAtivo =
    (cenario !== "(nenhum)" && manchaCenario != null) || cotas.cotaPausada

  const showEmp = baseReady
    ? isCenarioAtivo
      ? atingidosEmpresas
      : baseEmpresas
    : null
  const showEdu = baseReady
    ? isCenarioAtivo
      ? atingidosEducacao
      : baseEducacao
    : null
  const showSau = baseReady
    ? isCenarioAtivo
      ? atingidosSaude
      : baseSaude
    : null
  const showCobertura = baseReady
    ? isCenarioAtivo
      ? atingidosCobertura
      : baseCobertura
    : null
  const showAgricultura = baseReady
    ? isCenarioAtivo
      ? atingidosAgricultura
      : baseAgricultura
    : null
  const showPatrimonio = baseReady
    ? isCenarioAtivo
      ? atingidosPatrimonio
      : basePatrimonio
    : null

  const renderEmp = useMemo(() => {
    if (!showEmp?.features) return null
    if (filtroSetor === "(todos)") return showEmp
    return {
      ...showEmp,
      features: showEmp.features.filter(
        (f: any) => String(f.properties?.CNAE_2 || "") === filtroSetor
      ),
    }
  }, [showEmp, filtroSetor])

  const renderEdu = useMemo(() => {
    if (!showEdu?.features) return null
    if (filtroDep === "(todas)") return showEdu
    return {
      ...showEdu,
      features: showEdu.features.filter(
        (f: any) =>
          normalizeDep(
            String(f.properties?.tp_dependencia || "")
          ).toLowerCase() === filtroDep.toLowerCase()
      ),
    }
  }, [showEdu, filtroDep])

  const renderSau = useMemo(() => {
    if (!showSau?.features) return null
    if (filtroTipo === "(todas)") return showSau
    return {
      ...showSau,
      features: showSau.features.filter(
        (f: any) =>
          String(f.properties?.co_tipo_estabelecimento || "").toLowerCase() ===
          filtroTipo.toLowerCase()
      ),
    }
  }, [showSau, filtroTipo])

  const renderPatrimonio = useMemo(() => {
    if (!showPatrimonio?.features) return null
    if (filtroTipologia === "(todas)") return showPatrimonio
    return {
      ...showPatrimonio,
      features: showPatrimonio.features.filter(
        (f: any) =>
          normalizeTipologia(String(f.properties?.Tipologia || "")) ===
          filtroTipologia
      ),
    }
  }, [showPatrimonio, filtroTipologia])

  const metricasEmp = useMemo(
    () => ({
      base: calcEmp(baseEmpresas),
      impacto: calcEmp(atingidosEmpresas),
    }),
    [baseEmpresas, atingidosEmpresas]
  )
  const metricasEdu = useMemo(
    () => ({
      base: calcEdu(baseEducacao),
      impacto: calcEdu(atingidosEducacao),
    }),
    [baseEducacao, atingidosEducacao]
  )
  const metricasSau = useMemo(
    () => ({ base: calcSau(baseSaude), impacto: calcSau(atingidosSaude) }),
    [baseSaude, atingidosSaude]
  )
  const metricasPatrimonio = useMemo(
    () => ({
      base: calcPatrimonio(basePatrimonio),
      impacto: calcPatrimonio(atingidosPatrimonio),
    }),
    [basePatrimonio, atingidosPatrimonio]
  )

  // O ruído de vetorização (fragmentos < 0,5 ha) é removido na conversão offline
  // (pipeline/filtro_ruido.py, por fragmento e em hectares reais). Como as camadas
  // vêm dissolvidas em 1 MultiPolygon por classe, filtrar aqui por feição cortava a
  // classe inteira (ex.: sumiam culturas com < 0,5 ha atingidos, apesar de reais).
  const featsFiltrados = (gdf: any): { f: any; ha: number }[] =>
    (gdf?.features ?? []).map((f: any) => ({
      f,
      ha: turf.area(f) / 10000,
    }))

  // Lazy-load das geometrias BASE de Cobertura e Agricultura (~20,5 MB somadas): só são baixadas quando
  // "(Ver Total)" está ativo e a respectiva camada está ligada no mapa; os KPIs usam `uso_solo_base_stats.json`.
  useEffect(() => {
    if (!baseReady || (cenario && cenario !== "(nenhum)")) return
    const ctrl = new AbortController()
    const { signal } = ctrl
    if (camadas.includes("Agricultura") && !baseAgricultura) {
      loadFGB("/dados_convertidos/rio_grande/agricultura_BASE.fgb.gz", signal)
        .then((agr) => {
          if (!signal.aborted && agr) setBaseAgricultura(agr)
        })
        .catch((e) => {
          if ((e as Error).name !== "AbortError") console.error(e)
        })
    }
    if (camadas.includes("Uso e Cobertura da Terra") && !baseCobertura) {
      loadFGB("/dados_convertidos/rio_grande/cobertura_BASE.fgb.gz", signal)
        .then((cob) => {
          if (!signal.aborted && cob) setBaseCobertura(cob)
        })
        .catch((e) => {
          if ((e as Error).name !== "AbortError") console.error(e)
        })
    }
    return () => ctrl.abort()
  }, [baseReady, cenario, camadas, baseAgricultura, baseCobertura])

  const featsBaseAgri = useMemo(() => {
    if (usoSoloBaseStats?.agricultura) {
      return usoSoloBaseStats.agricultura.map((item) => ({
        f: { properties: item },
        ha: item.ha,
      }))
    }
    return featsFiltrados(baseAgricultura)
  }, [usoSoloBaseStats, baseAgricultura])
  const featsImpAgri = useMemo(
    () => featsFiltrados(atingidosAgricultura),
    [atingidosAgricultura]
  )
  const metricasAgri = useMemo(
    () => ({
      base: featsBaseAgri,
      impacto: featsImpAgri,
    }),
    [featsBaseAgri, featsImpAgri]
  )

  const featsBaseCob = useMemo(() => {
    if (usoSoloBaseStats?.cobertura) {
      return usoSoloBaseStats.cobertura.map((item) => ({
        f: { properties: item },
        ha: item.ha,
      }))
    }
    return featsFiltrados(baseCobertura)
  }, [usoSoloBaseStats, baseCobertura])
  const featsImpCob = useMemo(
    () => featsFiltrados(atingidosCobertura),
    [atingidosCobertura]
  )
  const metricasCob = useMemo(
    () => ({
      base: featsBaseCob,
      impacto: featsImpCob,
    }),
    [featsBaseCob, featsImpCob]
  )

  const setoresUnicos = useMemo(() => {
    if (!baseEmpresas?.features) return []
    return Array.from(
      new Set(
        baseEmpresas.features
          .map((f: any) => String(f.properties?.CNAE_2 || ""))
          .filter(Boolean)
      )
    ).sort() as string[]
  }, [baseEmpresas])

  const depsUnicas = useMemo(() => {
    if (!baseEducacao?.features) return []
    return Array.from(
      new Set(
        baseEducacao.features
          .map((f: any) =>
            normalizeDep(String(f.properties?.tp_dependencia || ""))
          )
          .filter(Boolean)
      )
    ).sort() as string[]
  }, [baseEducacao])

  const tiposUnicos = useMemo(() => {
    if (!baseSaude?.features) return []
    return Array.from(
      new Set(
        baseSaude.features
          .map((f: any) => String(f.properties?.co_tipo_estabelecimento || ""))
          .filter(Boolean)
      )
    ).sort() as string[]
  }, [baseSaude])

  const tipologiasUnicas = useMemo(() => {
    if (!basePatrimonio?.features) return []
    return Array.from(
      new Set(
        basePatrimonio.features
          .map((f: any) =>
            normalizeTipologia(String(f.properties?.Tipologia || ""))
          )
          .filter(Boolean)
      )
    ).sort() as string[]
  }, [basePatrimonio])

  const empPorSetor = useMemo(() => {
    const agrega = (gdf: any): Record<string, number> => {
      const r: Record<string, number> = {}
      gdf?.features?.forEach((f: any) => {
        const s = String(f.properties?.CNAE_2 || "Sem Setor")
        r[s] = (r[s] || 0) + (Number(f.properties?.Empregados) || 0)
      })
      return r
    }
    return { base: agrega(baseEmpresas), impacto: agrega(atingidosEmpresas) }
  }, [baseEmpresas, atingidosEmpresas])

  const profPorDep = useMemo(() => {
    const agrega = (gdf: any): Record<string, number> => {
      const r: Record<string, number> = {}
      gdf?.features?.forEach((f: any) => {
        const dep = normalizeDep(String(f.properties?.tp_dependencia || ""))
        if (dep) r[dep] = (r[dep] || 0) + (Number(f.properties?.qtd_doc) || 0)
      })
      return r
    }
    return { base: agrega(baseEducacao), impacto: agrega(atingidosEducacao) }
  }, [baseEducacao, atingidosEducacao])

  // Base filtrada pelo filtro ativo (para denominadores de KPI quando filtro está ativo)
  const baseEmpFiltrado = useMemo(() => {
    if (filtroSetor === "(todos)") return baseEmpresas
    return baseEmpresas
      ? {
          ...baseEmpresas,
          features: (baseEmpresas.features || []).filter(
            (f: any) => String(f.properties?.CNAE_2 || "") === filtroSetor
          ),
        }
      : null
  }, [baseEmpresas, filtroSetor])
  const baseEduFiltrado = useMemo(() => {
    if (filtroDep === "(todas)") return baseEducacao
    return baseEducacao
      ? {
          ...baseEducacao,
          features: (baseEducacao.features || []).filter(
            (f: any) =>
              normalizeDep(String(f.properties?.tp_dependencia || "")) ===
              filtroDep
          ),
        }
      : null
  }, [baseEducacao, filtroDep])
  const baseSauFiltrado = useMemo(() => {
    if (filtroTipo === "(todas)") return baseSaude
    return baseSaude
      ? {
          ...baseSaude,
          features: (baseSaude.features || []).filter(
            (f: any) =>
              String(
                f.properties?.co_tipo_estabelecimento || ""
              ).toLowerCase() === filtroTipo.toLowerCase()
          ),
        }
      : null
  }, [baseSaude, filtroTipo])

  // Métricas calculadas sobre o dado filtrado atualmente exibido no mapa
  const renderEmpMetrics = useMemo(() => calcEmp(renderEmp), [renderEmp])
  const renderEduMetrics = useMemo(() => calcEdu(renderEdu), [renderEdu])
  // Pilha de geocodificação: empresas de CEPs diferentes no mesmo ponto (aviso no painel de Empresas).
  const pilhaEmpresas = useMemo(
    () =>
      baseEmpresas?.features ? detectarPilha(baseEmpresas.features) : null,
    [baseEmpresas]
  )
  const empresasNaPilha = useMemo(
    () =>
      pilhaEmpresas && atingidosEmpresas?.features
        ? pontosNaPilha(atingidosEmpresas.features, pilhaEmpresas)
        : 0,
    [pilhaEmpresas, atingidosEmpresas]
  )
  const renderSauMetrics = useMemo(() => calcSau(renderSau), [renderSau])
  const renderPatrimonioMetrics = useMemo(
    () => calcPatrimonio(renderPatrimonio),
    [renderPatrimonio]
  )
  const basePatrimonioFiltrado = useMemo(() => {
    if (filtroTipologia === "(todas)") return basePatrimonio
    return basePatrimonio
      ? {
          ...basePatrimonio,
          features: (basePatrimonio.features || []).filter(
            (f: any) =>
              normalizeTipologia(String(f.properties?.Tipologia || "")) ===
              filtroTipologia
          ),
        }
      : null
  }, [basePatrimonio, filtroTipologia])
  const baseEmpFiltMetrics = useMemo(
    () => calcEmp(baseEmpFiltrado),
    [baseEmpFiltrado]
  )
  const baseEduFiltMetrics = useMemo(
    () => calcEdu(baseEduFiltrado),
    [baseEduFiltrado]
  )
  const baseSauFiltMetrics = useMemo(
    () => calcSau(baseSauFiltrado),
    [baseSauFiltrado]
  )
  const basePatrimonioFiltMetrics = useMemo(
    () => calcPatrimonio(basePatrimonioFiltrado),
    [basePatrimonioFiltrado]
  )

  const setoresChart = useMemo(() => {
    const src = isCenarioAtivo ? atingidosEmpresas : baseEmpresas
    if (!src?.features) return [] as [string, number][]
    const counts: Record<string, number> = {}
    src.features.forEach((f: any) => {
      const s = String(f.properties?.CNAE_2 || "")
      if (s) counts[s] = (counts[s] || 0) + 1
    })
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]) as [
      string,
      number,
    ][]
    const top = sorted.slice(0, 9)
    const outros = sorted.slice(9).reduce((s, [, c]) => s + c, 0)
    if (outros > 0) top.push(["Outros", outros])
    return top
  }, [isCenarioAtivo, atingidosEmpresas, baseEmpresas])

  const interactiveLayerIds = useMemo(() => {
    const ids: string[] = []
    if (camadas.includes("Empresas") && renderEmp?.features)
      ids.push("empresas-cluster", "empresas-point")
    if (camadas.includes("Educação") && renderEdu?.features)
      ids.push("educacao-cluster", "educacao-point")
    if (camadas.includes("Saúde") && renderSau?.features)
      ids.push("saude-cluster", "saude-point")
    if (camadas.includes("Patrimônio Histórico") && renderPatrimonio?.features)
      ids.push("patrimonio-cluster", "patrimonio-point")
    if (camadas.includes("Infraestrutura")) {
      infraAtivas.forEach((nome) => {
        const geo = isCenarioAtivo ? atingidosInfra[nome] : baseInfra[nome]
        if (geo?.features) {
          const sid = `infra-${slugify(nome)}`
          ids.push(`${sid}-fill`, `${sid}-line`, `${sid}-point`)
        }
      })
    }
    return ids
  }, [
    camadas,
    infraAtivas,
    renderEmp,
    renderEdu,
    renderSau,
    renderPatrimonio,
    baseInfra,
    atingidosInfra,
    isCenarioAtivo,
  ])

  // Força ponto layers (empresas/educação/saúde/patrimônio) sempre no topo do z-order
  useEffect(() => {
    if (!baseReady) return
    const map = mapRef.current?.getMap()
    if (!map) return
    const ids = [
      "empresas-cluster",
      "empresas-count",
      "empresas-point",
      "educacao-cluster",
      "educacao-count",
      "educacao-point",
      "saude-cluster",
      "saude-count",
      "saude-point",
      "patrimonio-cluster",
      "patrimonio-count",
      "patrimonio-point",
    ]
    requestAnimationFrame(() => {
      ids.forEach((id) => {
        try {
          if (map.getLayer(id)) map.moveLayer(id)
        } catch {}
      })
    })
  }, [baseReady, camadas, renderEmp, renderEdu, renderSau, renderPatrimonio])

  // ─── Map click ────────────────────────────────────────────────────────────

  const handleMapClick = (event: any) => {
    const feature = event.features?.[0]
    if (!feature) {
      setPopupInfo(null)
      return
    }

    if (feature.source?.startsWith("infra-")) {
      const n = feature.source.replace("infra-", "").toLowerCase()
      if (["terrenos"].includes(n)) {
        setPopupInfo(null)
        return
      }
    }

    if (feature.properties?.cluster) {
      const map = mapRef.current?.getMap()
      if (!map) return
      const source: any = map.getSource(feature.source)
      source?.getClusterExpansionZoom?.(
        feature.properties.cluster_id,
        (err: any, zoom: number) => {
          if (!err)
            map.easeTo({
              center: feature.geometry.coordinates,
              zoom: zoom + 0.5,
              duration: 800,
            })
        }
      )
      return
    }

    const lngLat = ["Point", "MultiPoint"].includes(feature.geometry.type)
      ? [feature.geometry.coordinates[0], feature.geometry.coordinates[1]]
      : [event.lngLat.lng, event.lngLat.lat]

    // Switch panel tab to match clicked layer
    const srcToTab: Record<string, string> = {
      empresas: "empresas",
      educacao: "educacao",
      saude: "saude",
      patrimonio: "patrimonio",
    }
    if (srcToTab[feature.source]) {
      setTabAtiva(srcToTab[feature.source])
      setShowPainelAnalise(true)
    } else if (feature.source?.startsWith("infra-")) {
      setTabAtiva("infra")
      setShowPainelAnalise(true)
    }

    setPopupInfo({
      lngLat: lngLat as [number, number],
      properties: feature.properties,
      source: feature.source,
    })
  }

  // ─── Popup ────────────────────────────────────────────────────────────────

  const renderPopupContent = () => {
    if (!popupInfo) return null
    const { source, properties: p } = popupInfo

    if (source === "empresas")
      return (
        <div className="flex w-60 flex-col gap-1.5 rounded-2xl border border-white/60 bg-white/95 p-3.5 shadow-xl backdrop-blur-xl">
          <strong className="border-b border-slate-100 pb-1 text-[10px] tracking-wider text-blue-700 uppercase">
            🏢 Empresa
          </strong>
          <span className="text-xs leading-tight font-bold text-slate-800">
            {p.CNAE_2 ? normalizeSetor(p.CNAE_2) : "Sem Setor"}
          </span>
          <div className="mt-1 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-1.5">
              <span className="block text-[9px] font-bold text-slate-500 uppercase">
                Empregados
              </span>
              <span className="text-xs font-black text-slate-800">
                {p.Empregados}
              </span>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-1.5">
              <span className="block text-[9px] font-bold text-slate-500 uppercase">
                Massa Sal.
              </span>
              <span className="text-xs font-black text-slate-800">
                R$ {compactoBr(p.Massa_Salarial, 1)}
              </span>
            </div>
          </div>
        </div>
      )

    if (source === "educacao")
      return (
        <div className="flex w-60 flex-col gap-1.5 rounded-2xl border border-white/60 bg-white/95 p-3.5 shadow-xl backdrop-blur-xl">
          <strong className="border-b border-slate-100 pb-1 text-[10px] tracking-wider text-green-700 uppercase">
            🎓 Educação ({normalizeDep(String(p.tp_dependencia || "")) || "N/A"}
            )
          </strong>
          <span className="text-xs leading-tight font-bold text-slate-800">
            {p.no_entidade || "Escola"}
          </span>
          <div className="mt-1 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-1.5">
              <span className="block text-[9px] font-bold text-slate-500 uppercase">
                Professores
              </span>
              <span className="text-xs font-black text-slate-800">
                {p.qtd_doc || 0}
              </span>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-1.5">
              <span className="block text-[9px] font-bold text-slate-500 uppercase">
                Total Alunos
              </span>
              <span className="text-xs font-black text-slate-800">
                {(p.qtd_matri_inf || 0) +
                  (p.qtd_matri_fund || 0) +
                  (p.qtd_matri_med || 0) +
                  (p.qtd_matri_prof || 0) +
                  (p.qtd_matri_eja || 0) +
                  (p.qtd_matri_esp || 0)}
              </span>
            </div>
          </div>
        </div>
      )

    if (source === "saude") {
      const totalProf = STAFF_COLS.reduce((a, c) => a + (p[c] || 0), 0)
      return (
        <div className="flex w-60 flex-col gap-1.5 rounded-2xl border border-white/60 bg-white/95 p-3.5 shadow-xl backdrop-blur-xl">
          <strong className="border-b border-slate-100 pb-1 text-[10px] tracking-wider text-red-700 uppercase">
            🏥 Saúde ({p.co_tipo_estabelecimento || "N/A"})
          </strong>
          <span className="text-xs leading-tight font-bold text-slate-800">
            {p.no_fantasia || p.no_razao_social || "Unidade"}
          </span>
          <div className="mt-1 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-1.5">
              <span className="block text-[9px] font-bold text-slate-500 uppercase">
                Médicos
              </span>
              <span className="text-xs font-black text-slate-800">
                {p.staff_medicos || 0}
              </span>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-1.5">
              <span className="block text-[9px] font-bold text-slate-500 uppercase">
                Enfermagem
              </span>
              <span className="text-xs font-black text-slate-800">
                {p.staff_enfermagem || 0}
              </span>
            </div>
            <div className="col-span-2 rounded-xl border border-slate-100 bg-slate-50/80 p-1.5">
              <span className="block text-[9px] font-bold text-slate-500 uppercase">
                Total Profissionais
              </span>
              <span className="text-xs font-black text-slate-800">
                {totalProf}
              </span>
            </div>
          </div>
        </div>
      )
    }

    if (source === "patrimonio")
      return (
        <div className="flex w-60 flex-col gap-1.5 rounded-2xl border border-white/60 bg-white/95 p-3.5 shadow-xl backdrop-blur-xl">
          <strong
            className="border-b border-slate-100 pb-1 text-[10px] tracking-wider uppercase"
            style={{ color: COLORS.patrimonio }}
          >
            🏛 Patrimônio Histórico (
            {normalizeTipologia(String(p.Tipologia || "")) || "N/A"})
          </strong>
          <span className="text-xs leading-tight font-bold text-slate-800">
            {p.Nome || "Sem nome"}
          </span>
          <div className="flex justify-between gap-2 text-[10px]">
            <span className="font-bold text-slate-500 uppercase">
              Endereço:
            </span>
            <span className="text-right font-medium text-slate-800">
              {p["ENDEREÇO"] || "—"}
            </span>
          </div>
        </div>
      )

    if (source?.startsWith("infra-")) {
      const nomeLower = source.replace("infra-", "")
      let content: React.ReactNode = null
      if (nomeLower === "logradouros" && (p.nome || p.tipo))
        content = (
          <>
            {p.tipo && (
              <div className="flex justify-between gap-2 border-b border-slate-50 pb-0.5 text-[10px]">
                <span className="font-bold text-slate-500 uppercase">
                  Tipo:
                </span>
                <span className="text-right font-medium text-slate-800">
                  {p.tipo}
                </span>
              </div>
            )}
            {p.nome && String(p.nome).length > 1 && (
              <div className="flex justify-between gap-2 text-[10px]">
                <span className="font-bold text-slate-500 uppercase">
                  Nome:
                </span>
                <span className="text-right font-medium text-slate-800">
                  {p.nome}
                </span>
              </div>
            )}
          </>
        )
      else if (nomeLower === "quadras" && (p.codigo || p.Area_m2))
        content = (
          <>
            {p.codigo && (
              <div className="flex justify-between gap-2 border-b border-slate-50 pb-0.5 text-[10px]">
                <span className="font-bold text-slate-500 uppercase">
                  Código:
                </span>
                <span className="text-right font-medium text-slate-800">
                  {p.codigo}
                </span>
              </div>
            )}
            {p.Area_m2 && (
              <div className="flex justify-between gap-2 text-[10px]">
                <span className="font-bold text-slate-500 uppercase">
                  Área:
                </span>
                <span className="text-right font-medium text-slate-800">
                  {Number(p.Area_m2).toFixed(1)} m²
                </span>
              </div>
            )}
          </>
        )
      if (!content) return null
      return (
        <div className="flex w-60 flex-col gap-1.5 rounded-2xl border border-white/60 bg-white/95 p-3.5 shadow-xl backdrop-blur-xl">
          <strong className="border-b border-slate-100 pb-1 text-[10px] tracking-wider text-orange-600 uppercase">
            🏗️ {nomeLower.replace(/_/g, " ")}
          </strong>
          <div className="mt-1 flex flex-col gap-1">{content}</div>
        </div>
      )
    }
    return null
  }

  // ─── Helpers de layout ────────────────────────────────────────────────────

  const possuiInfra = true
  const temCamadaTabular =
    camadas.includes("Empresas") ||
    camadas.includes("Educação") ||
    camadas.includes("Saúde") ||
    camadas.includes("Residências") ||
    camadas.includes("Agricultura") ||
    camadas.includes("Uso e Cobertura da Terra") ||
    camadas.includes("Infraestrutura") ||
    camadas.includes("Patrimônio Histórico")

  useEffect(() => {
    if (tabAtiva === "agricultura" && !camadas.includes("Agricultura"))
      setTabAtiva("empresas")
    if (tabAtiva === "infra" && !camadas.includes("Infraestrutura"))
      setTabAtiva("empresas")
    if (tabAtiva === "patrimonio" && !camadas.includes("Patrimônio Histórico"))
      setTabAtiva("empresas")
  }, [camadas, infraAtivas, tabAtiva])

  // Ao escolher uma intervenção numa simulação, a aba ativa vira "Dano Evitado" (que substitui o "Resumo");
  // ao sair desse modo, volta a "Resumo". Só reage à mudança de modo, não a cada troca de cenário.
  const modoAba = useMemo(() => {
    const { evento, intervencao } = desmontarEfetivo(cenario)
    return abaDoPainel(evento, intervencao)
  }, [cenario])
  useEffect(() => {
    setTabAtiva((atual) =>
      modoAba === "dano-evitado"
        ? "dano-evitado"
        : atual === "dano-evitado"
          ? "resumo"
          : atual
    )
  }, [modoAba])

  // Ao entrar na Simulação por Cotas, abre a aba "Por cota"; ao sair, volta ao "Resumo" (como no dashboard do BID).
  useEffect(() => {
    setTabAtiva((atual) =>
      cotas.cotasAtivo ? "cotas" : atual === "cotas" ? "resumo" : atual
    )
  }, [cotas.cotasAtivo])

  // ─── Render ───────────────────────────────────────────────────────────────

  // Filtros: o painel nasce aberto (descobribilidade) e se recolhe sozinho uma vez, a menos que a pessoa
  // interaja antes. Trocar de cenário reabre e rearma o recolhimento. Os selects de dados ficam em "Filtrar dados".
  const [abertoFiltros, setAbertoFiltros] = useState(false)
  const filtrosInteragiu = useRef(false)
  const filtrosJaRecolheu = useRef(false)
  // Legenda: mesmo esquema dos Filtros (nasce aberta, recolhe sozinha em 6 s se ninguém mexer, reabre ao trocar de cenário).
  const legendaInteragiu = useRef(false)
  const legendaJaRecolheu = useRef(false)
  const primeiraSelecao = useRef(true)
  useEffect(() => {
    if (primeiraSelecao.current) {
      primeiraSelecao.current = false
      return
    }
    filtrosInteragiu.current = false
    filtrosJaRecolheu.current = false
    setShowFiltros(true)
    legendaInteragiu.current = false
    legendaJaRecolheu.current = false
    setShowLegenda(true)
  }, [cenario])
  const filtrosVisiveis =
    showFiltros && (temCamadaTabular || isCenarioAtivo || cotas.cotasAtivo)
  useEffect(() => {
    if (!filtrosVisiveis || filtrosJaRecolheu.current) return
    const t = setTimeout(() => {
      filtrosJaRecolheu.current = true
      if (!filtrosInteragiu.current) setShowFiltros(false)
    }, 6000)
    return () => clearTimeout(t)
  }, [filtrosVisiveis])
  useEffect(() => {
    if (!showLegenda || legendaJaRecolheu.current) return
    const t = setTimeout(() => {
      legendaJaRecolheu.current = true
      if (!legendaInteragiu.current) setShowLegenda(false)
    }, 6000)
    return () => clearTimeout(t)
  }, [showLegenda])
  // Reiniciar: volta ao estado de quando a página abre (cenário padrão sem intervenção, camadas, heatmaps, filtros,
  // painéis e câmera), sem recarregar os dados.
  const reiniciar = () => {
    if (limpaNenhumTimerRef.current) {
      clearTimeout(limpaNenhumTimerRef.current)
      limpaNenhumTimerRef.current = null
    }
    setErroCarga(false)
    setCenario(nomeEfetivo(DEFAULT_CENARIO, INTERVENCAO_PADRAO))
    setCamadas(CAMADAS_INICIAIS)
    setInfraAtivas(INFRA_INICIAIS)
    setShowHeatmapPopulacao(false)
    setShowHeatmapEmpresas(false)
    setShowHeatmapSaude(false)
    setShowHeatmapEducacao(false)
    setFiltroSetor("(todos)")
    setFiltroDep("(todas)")
    setFiltroTipo("(todas)")
    setFiltroTipologia("(todas)")
    setShowMancha(true)
    setShowListaLogradouros(false)
    setShowListaEscolas(false)
    setShowListaHospitais(false)
    setShowListaUBS(false)
    setShowListaAmbulat(false)
    setPopupInfo(null)
    setTabAtiva("resumo")
    setShowPainelAnalise(true)
    // Filtros e Legenda reabrem e voltam a se recolher sozinhos
    filtrosInteragiu.current = false
    filtrosJaRecolheu.current = false
    setShowFiltros(true)
    legendaInteragiu.current = false
    legendaJaRecolheu.current = false
    setShowLegenda(true)
    const vista = vistaDoCenario(DEFAULT_CENARIO)
    mapRef.current?.getMap().flyTo({
      center: [vista.lng, vista.lat],
      zoom: vista.zoom,
      pitch: 0,
      bearing: 0,
      duration: 1500,
      essential: true,
    })
  }
  const nFiltrosAtivos = [
    filtroSetor !== "(todos)",
    filtroDep !== "(todas)",
    filtroTipo !== "(todas)",
    filtroTipologia !== "(todas)",
  ].filter(Boolean).length
  const temFiltroDados =
    camadas.includes("Empresas") ||
    camadas.includes("Educação") ||
    camadas.includes("Saúde") ||
    camadas.includes("Patrimônio Histórico")

  // Evento e intervenção escolhidos (derivados do nome efetivo); usados pelos seletores do cabeçalho e pelo Painel.
  const { evento: eventoSel, intervencao: intervencaoSel } =
    desmontarEfetivo(cenario)

  return (
    <div
      className="relative h-screen w-screen overflow-hidden font-sans text-slate-900"
      style={{ backgroundColor: C.bg }}
    >
      {/* ── Aviso de tamanho: abaixo de 1150 x 650 px mostra só esta tela (sem rolagem/escala) ── */}
      <div className="fixed inset-0 z-[100] hidden flex-col items-center justify-center gap-6 bg-white px-8 text-center telefone:flex">
        <div className="flex items-center gap-3">
          <Image
            src="/CIEX.png"
            alt="CIEX"
            width={120}
            height={42}
            className="h-10 w-auto object-contain"
            style={{ filter: "brightness(0) saturate(100%)", opacity: 0.8 }}
            onError={(e) => (e.currentTarget.style.display = "none")}
          />
          <Image
            src="/GPEA.png"
            alt="GPEA"
            width={120}
            height={36}
            className="h-9 w-auto object-contain"
            onError={(e) => (e.currentTarget.style.display = "none")}
          />
        </div>
        <div className="flex flex-col gap-2">
          <h1
            className="text-xl leading-tight font-black"
            style={{ color: C.primary }}
          >
            Painel de Vulnerabilidade Econômica
          </h1>
          <p className="text-sm text-slate-500">Rio Grande, RS</p>
        </div>
        <div
          className="flex max-w-sm flex-col items-center gap-3 rounded-2xl px-6 py-5"
          style={{ backgroundColor: "#f1f5f4", border: "1px solid #c9d3d1" }}
        >
          <svg
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="none"
            stroke={C.primary}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="2" y="3" width="20" height="14" rx="2" />
            <line x1="8" y1="21" x2="16" y2="21" />
            <line x1="12" y1="17" x2="12" y2="21" />
          </svg>
          <p className="text-sm font-bold" style={{ color: C.primary }}>
            Tamanho de tela insuficiente
          </p>
          <p className="text-xs leading-relaxed text-slate-500">
            O painel precisa de uma janela de, no mínimo,{" "}
            <strong>1150 × 650 px</strong>. Aumente a janela do navegador ou
            acesse em um computador.
          </p>
        </div>
      </div>

      {/* ── Mapa (fundo) ─────────────────────────────────────────────── */}
      <div className="absolute inset-0 z-0">
        <style
          dangerouslySetInnerHTML={{
            __html: `
          .maplibregl-popup-content { background-color: #fff !important; padding: 0 !important; border-radius: 0.75rem !important; box-shadow: 0 20px 25px -5px rgb(0 0 0/.1),0 8px 10px -6px rgb(0 0 0/.1) !important; }
          .maplibregl-popup-tip { border-top-color: #fff !important; border-bottom-color: #fff !important; }
          .maplibregl-popup-close-button { right:6px !important; top:6px !important; font-size:16px !important; color:#64748b !important; z-index:10 !important; }
          .maplibregl-popup-close-button:hover { background-color: transparent !important; color:#000 !important; }
          .maplibregl-ctrl-attrib { display: none !important; }
        `,
          }}
        />
        <Map
          ref={mapRef}
          initialViewState={initialViewState}
          mapStyle="https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json"
          onError={(ev) => {
            // Estilo do mapa-base que não carregou (rede instável na abertura): uma nova tentativa depois de 1,5 s
            const map = ev.target
            if (!estiloReaplicadoRef.current && !map.isStyleLoaded()) {
              estiloReaplicadoRef.current = true
              setTimeout(
                () =>
                  map.setStyle(
                    "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json"
                  ),
                1500
              )
            }
          }}
          interactiveLayerIds={interactiveLayerIds}
          onClick={handleMapClick}
          cursor={cursor}
          onMouseEnter={() => setCursor("pointer")}
          onMouseLeave={() => setCursor("grab")}
          onLoad={() => setMapReady(true)}
          maxPitch={0}
          dragRotate={false}
          pitchWithRotate={false}
          touchPitch={false}
          onMoveEnd={handleMapMoveEnd}
          attributionControl={false}
        >
          {/* Véu claro sobre o mapa-base (ruas, água, rótulos), abaixo de todas as camadas de dados: suaviza o fundo e
              destaca mancha, pontos e demais camadas. O MapLibre não tem desfoque por camada; o véu faz o papel. */}
          <Source id="veu-base" type="geojson" data={VEU_MUNDO}>
            <Layer
              id="veu-base-fill"
              type="fill"
              paint={{ "fill-color": "#eef3f4", "fill-opacity": 0.62 }}
            />
          </Source>

          {/* Âncoras para manter Z-Index correto (primeira coisa a ser renderizada) */}
          <Source id="anchors" type="geojson" data={EMPTY_GEO}>
            <Layer
              id="anchor-mancha"
              type="circle"
              paint={{ "circle-radius": 0, "circle-opacity": 0 }}
            />
            <Layer
              id="anchor-buildings"
              type="circle"
              paint={{ "circle-radius": 0, "circle-opacity": 0 }}
            />
            <Layer
              id="anchor-pts"
              type="circle"
              paint={{ "circle-radius": 0, "circle-opacity": 0 }}
            />
          </Source>

          <NavigationControl
            position="bottom-right"
            style={{
              display: "flex",
              flexDirection: "column",
              height: 84,
              width: 30,
              borderRadius: 10,
              overflow: "hidden",
              boxShadow:
                "0 0 0 1px rgba(0, 0, 0, 0.08), 0 2px 8px rgba(0, 0, 0, 0.04)",
              backgroundColor: "rgba(255, 255, 255, 0.95)",
              border: "none",
              margin: "0 8px 8px 0",
            }}
          />

          {popupInfo && (
            <Popup
              longitude={popupInfo.lngLat[0]}
              latitude={popupInfo.lngLat[1]}
              anchor="bottom"
              onClose={() => setPopupInfo(null)}
              closeButton
              closeOnClick={false}
              className="z-50 !p-0"
              maxWidth="250px"
            >
              {renderPopupContent()}
            </Popup>
          )}

          {/* Polygon/line layers rendered first (below point layers) */}
          {mapReady && baseReady && manchaCenario && showMancha && (
            <Source id="cenario" type="geojson" data={manchaCenario}>
              {!ALTURA_MANCHAS[cenario] && (
                <Layer
                  beforeId="anchor-mancha"
                  id="cenario-fill"
                  type="fill"
                  paint={{ "fill-color": COLORS.cenario, "fill-opacity": 0.25 }}
                />
              )}
              {!ALTURA_MANCHAS[cenario] && (
                <Layer
                  beforeId="anchor-mancha"
                  id="cenario-line"
                  type="line"
                  paint={{
                    "line-color": COLORS.cenario,
                    "line-width": 2,
                    "line-opacity": 0.9,
                  }}
                />
              )}
            </Source>
          )}

          {/* Raster de altura da lâmina d'água (Nível da Lagoa / Chuva Acumulada) */}
          {mapReady &&
            baseReady &&
            manchaCenario &&
            showMancha &&
            ALTURA_MANCHAS[cenario] && (
              <Source
                key={`mancha-altura-${scenarioSlug(cenario)}`}
                id="mancha-altura-img"
                type="image"
                url={`/dados_convertidos/rio_grande/cenarios/altura_raster_${scenarioSlug(cenario)}.png`}
                coordinates={ALTURA_MANCHAS[cenario].coords}
              >
                <Layer
                  beforeId="anchor-mancha"
                  id="mancha-altura-raster"
                  type="raster"
                  paint={{
                    "raster-opacity": 0.85,
                    "raster-resampling": "linear",
                  }}
                />
              </Source>
            )}

          {/* Cenário "Simulação por Cotas": água avançando por cota (canvas recolorido a cada cota) */}
          {mapReady && cotas.cotasAtivo && (
            <CotaCanvasLayer
              raster={cotas.cotaRaster}
              beforeId="anchor-mancha"
            />
          )}

          {/* Raster de População */}
          {mapReady && showHeatmapPopulacao && popData?.["Rio Grande"] && (
            <Source
              id="populacao-img"
              type="image"
              url="/dados_convertidos/rio_grande/populacao.png"
              coordinates={
                popData["Rio Grande"].coordinates as [
                  [number, number],
                  [number, number],
                  [number, number],
                  [number, number],
                ]
              }
            >
              <Layer
                beforeId="anchor-buildings"
                id="populacao-raster"
                type="raster"
                paint={{
                  "raster-opacity": 0.65,
                  "raster-resampling": "nearest",
                }}
              />
            </Source>
          )}

          {/* Heatmap Empresas */}
          {mapReady && showHeatmapEmpresas && renderEmp?.features && (
            <Source id="heatmap-empresas" type="geojson" data={renderEmp}>
              <Layer
                id="heatmap-empresas-layer"
                beforeId="anchor-buildings"
                type="heatmap"
                paint={{
                  "heatmap-weight": [
                    "interpolate",
                    ["linear"],
                    ["get", "massa_salarial"],
                    0,
                    0,
                    100000,
                    0.2,
                    1000000,
                    1,
                  ],
                  "heatmap-intensity": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    10,
                    1,
                    15,
                    3,
                  ],
                  "heatmap-color": [
                    "interpolate",
                    ["linear"],
                    ["heatmap-density"],
                    0,
                    "rgba(0, 0, 255, 0)",
                    0.2,
                    "rgba(29, 78, 216, 0.5)",
                    0.4,
                    "rgba(0, 255, 255, 0.7)",
                    0.6,
                    "rgba(0, 255, 0, 0.8)",
                    0.8,
                    "rgba(255, 255, 0, 0.9)",
                    1,
                    "rgba(255, 0, 0, 1)",
                  ],
                  "heatmap-radius": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    10,
                    15,
                    15,
                    40,
                  ],
                  "heatmap-opacity": 0.8,
                }}
              />
            </Source>
          )}

          {/* Heatmap Saúde */}
          {mapReady && showHeatmapSaude && renderSau?.features && (
            <Source id="heatmap-saude" type="geojson" data={renderSau}>
              <Layer
                id="heatmap-saude-layer"
                beforeId="anchor-buildings"
                type="heatmap"
                paint={{
                  "heatmap-weight": [
                    "interpolate",
                    ["linear"],
                    [
                      "+",
                      ["coalesce", ["get", "staff_medicos"], 0],
                      ["coalesce", ["get", "staff_enfermagem"], 0],
                    ],
                    0,
                    0,
                    10,
                    0.2,
                    50,
                    1,
                  ],
                  "heatmap-intensity": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    10,
                    1,
                    15,
                    3,
                  ],
                  "heatmap-color": [
                    "interpolate",
                    ["linear"],
                    ["heatmap-density"],
                    0,
                    "rgba(0, 0, 255, 0)",
                    0.2,
                    "rgba(185, 28, 28, 0.5)",
                    0.4,
                    "rgba(239, 68, 68, 0.7)",
                    0.6,
                    "rgba(248, 113, 113, 0.8)",
                    0.8,
                    "rgba(255, 255, 0, 0.9)",
                    1,
                    "rgba(255, 0, 0, 1)",
                  ],
                  "heatmap-radius": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    10,
                    15,
                    15,
                    40,
                  ],
                  "heatmap-opacity": 0.8,
                }}
              />
            </Source>
          )}

          {/* Heatmap Educação */}
          {mapReady && showHeatmapEducacao && renderEdu?.features && (
            <Source id="heatmap-educacao" type="geojson" data={renderEdu}>
              <Layer
                id="heatmap-educacao-layer"
                beforeId="anchor-buildings"
                type="heatmap"
                paint={{
                  "heatmap-weight": [
                    "interpolate",
                    ["linear"],
                    [
                      "+",
                      ["coalesce", ["get", "qtd_matri_inf"], 0],
                      ["coalesce", ["get", "qtd_matri_fund"], 0],
                      ["coalesce", ["get", "qtd_matri_med"], 0],
                      ["coalesce", ["get", "qtd_matri_prof"], 0],
                      ["coalesce", ["get", "qtd_matri_eja"], 0],
                      ["coalesce", ["get", "qtd_matri_esp"], 0],
                    ],
                    0,
                    0,
                    100,
                    0.2,
                    500,
                    1,
                  ],
                  "heatmap-intensity": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    10,
                    1,
                    15,
                    3,
                  ],
                  "heatmap-color": [
                    "interpolate",
                    ["linear"],
                    ["heatmap-density"],
                    0,
                    "rgba(0, 0, 255, 0)",
                    0.2,
                    "rgba(21, 128, 61, 0.5)",
                    0.4,
                    "rgba(34, 197, 94, 0.7)",
                    0.6,
                    "rgba(134, 239, 172, 0.8)",
                    0.8,
                    "rgba(255, 255, 0, 0.9)",
                    1,
                    "rgba(255, 0, 0, 1)",
                  ],
                  "heatmap-radius": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    10,
                    15,
                    15,
                    40,
                  ],
                  "heatmap-opacity": 0.8,
                }}
              />
            </Source>
          )}

          {/* Ordem z (do fundo para o topo): Mancha → Infraestrutura → Agricultura → Cobertura → Prédios 3D → Empresas/Educação/Saúde/Patrimônio */}

          {/* Infra em ordem z: Logradouros → Terrenos → Quadras (último=fundo) */}
          {mapReady &&
            baseReady &&
            camadas.includes("Infraestrutura") &&
            ["Logradouros", "Terrenos", "Quadras"].map((nome) => {
              if (!infraAtivas.includes(nome)) return null
              const geo =
                cenario !== "(nenhum)" ? atingidosInfra[nome] : baseInfra[nome]
              if (!geo) return null
              const sid = `infra-${slugify(nome)}`
              const cor = INFRA_COLORS[nome] ?? COLORS.infra
              const corContorno = INFRA_COLORS[nome] ?? "#d97706"
              return (
                <Source key={sid} id={sid} type="geojson" data={geo}>
                  <Layer
                    beforeId="anchor-buildings"
                    id={`${sid}-fill`}
                    type="fill"
                    filter={[
                      "any",
                      ["==", ["geometry-type"], "Polygon"],
                      ["==", ["geometry-type"], "MultiPolygon"],
                    ]}
                    paint={{
                      "fill-color": cor,
                      "fill-opacity": 0.25,
                      "fill-outline-color": corContorno,
                    }}
                  />
                  <Layer
                    beforeId="anchor-buildings"
                    id={`${sid}-line`}
                    type="line"
                    filter={[
                      "any",
                      ["==", ["geometry-type"], "LineString"],
                      ["==", ["geometry-type"], "MultiLineString"],
                    ]}
                    paint={{ "line-color": cor, "line-width": 2.5 }}
                  />
                  <Layer
                    beforeId="anchor-buildings"
                    id={`${sid}-point`}
                    type="circle"
                    filter={[
                      "any",
                      ["==", ["geometry-type"], "Point"],
                      ["==", ["geometry-type"], "MultiPoint"],
                    ]}
                    paint={{
                      "circle-color": cor,
                      "circle-radius": 4.5,
                      "circle-stroke-width": 1.5,
                      "circle-stroke-color": "#fff",
                    }}
                  />
                </Source>
              )
            })}

          <ResidenciasLayer
            ativa={mapReady && camadas.includes("Residências")}
            cenario={cenario}
            mostraImpacto={isCenarioAtivo}
            cotasAtivo={cotas.cotasAtivo}
            nCotasAtingidas={cotas.nCotas}
          />

          {mapReady &&
            camadas.includes("Agricultura") &&
            showAgricultura?.features && (
              <Source id="agricultura" type="geojson" data={showAgricultura}>
                <Layer
                  beforeId="anchor-buildings"
                  id="agricultura-fill"
                  type="fill"
                  paint={{
                    "fill-color": [
                      "match",
                      ["get", "tipo_cultura"],
                      "Soja",
                      "#D4A017",
                      "Arroz",
                      "#4FC3F7",
                      "Outras Lavouras Temporarias",
                      "#AED581",
                      "#888888",
                    ],
                    "fill-opacity": 0.72,
                  }}
                />
                <Layer
                  beforeId="anchor-buildings"
                  id="agricultura-line"
                  type="line"
                  paint={{
                    "line-color": [
                      "match",
                      ["get", "tipo_cultura"],
                      "Soja",
                      "#D4A017",
                      "Arroz",
                      "#4FC3F7",
                      "Outras Lavouras Temporarias",
                      "#AED581",
                      "#888888",
                    ],
                    "line-width": 1,
                    "line-opacity": 0.45,
                  }}
                />
              </Source>
            )}

          {mapReady &&
            camadas.includes("Uso e Cobertura da Terra") &&
            showCobertura?.features && (
              <Source id="cobertura" type="geojson" data={showCobertura}>
                <Layer
                  beforeId="anchor-buildings"
                  id="cobertura-fill"
                  type="fill"
                  paint={{
                    "fill-color": [
                      "match",
                      ["get", "tipo_classe"],
                      "Silvicultura",
                      "#7a5900",
                      "Campo Alagado e Area Pantanosa",
                      "#519799",
                      "Formacao Campestre",
                      "#d6bc74",
                      "Mosaico de Usos",
                      "#E8C06B",
                      "Restinga Arborea",
                      "#02d659",
                      "Restinga Herbacea",
                      "#ad5100",
                      "#888888",
                    ],
                    "fill-opacity": 0.68,
                  }}
                />
                <Layer
                  beforeId="anchor-buildings"
                  id="cobertura-line"
                  type="line"
                  paint={{
                    "line-color": [
                      "match",
                      ["get", "tipo_classe"],
                      "Silvicultura",
                      "#7a5900",
                      "Campo Alagado e Area Pantanosa",
                      "#519799",
                      "Formacao Campestre",
                      "#d6bc74",
                      "Mosaico de Usos",
                      "#E8C06B",
                      "Restinga Arborea",
                      "#02d659",
                      "Restinga Herbacea",
                      "#ad5100",
                      "#888888",
                    ],
                    "line-width": 1,
                    "line-opacity": 0.45,
                  }}
                />
              </Source>
            )}

          {/* Point layers rendered last (above polygon/line layers) */}
          <Source
            id="empresas"
            type="geojson"
            data={
              camadas.includes("Empresas") && renderEmp?.features
                ? renderEmp
                : EMPTY_GEO
            }
            cluster
            clusterMaxZoom={14}
            clusterRadius={40}
          >
            <Layer
              id="empresas-cluster"
              type="circle"
              filter={["has", "point_count"]}
              layout={{
                visibility:
                  camadas.includes("Empresas") && !!renderEmp?.features
                    ? "visible"
                    : "none",
              }}
              paint={{
                "circle-color": COLORS.empresas,
                "circle-radius": [
                  "step",
                  ["get", "point_count"],
                  14,
                  50,
                  20,
                  200,
                  26,
                ],
                "circle-stroke-width": 2,
                "circle-stroke-color": "#fff",
              }}
            />
            <Layer
              id="empresas-count"
              type="symbol"
              filter={["has", "point_count"]}
              layout={{
                visibility:
                  camadas.includes("Empresas") && !!renderEmp?.features
                    ? "visible"
                    : "none",
                "text-field": "{point_count_abbreviated}",
                "text-size": 11,
              }}
              paint={{ "text-color": "#fff" }}
            />
            <Layer
              id="empresas-point"
              type="circle"
              filter={["!", ["has", "point_count"]]}
              layout={{
                visibility:
                  camadas.includes("Empresas") && !!renderEmp?.features
                    ? "visible"
                    : "none",
              }}
              paint={{
                "circle-color": COLORS.empresas,
                "circle-radius": 5,
                "circle-stroke-width": 1.5,
                "circle-stroke-color": "#fff",
              }}
            />
          </Source>
          <Source
            id="educacao"
            type="geojson"
            data={
              camadas.includes("Educação") && renderEdu?.features
                ? renderEdu
                : EMPTY_GEO
            }
            cluster
            clusterMaxZoom={14}
            clusterRadius={40}
          >
            <Layer
              id="educacao-cluster"
              type="circle"
              filter={["has", "point_count"]}
              layout={{
                visibility:
                  camadas.includes("Educação") && !!renderEdu?.features
                    ? "visible"
                    : "none",
              }}
              paint={{
                "circle-color": COLORS.educacao,
                "circle-radius": [
                  "step",
                  ["get", "point_count"],
                  14,
                  50,
                  20,
                  200,
                  26,
                ],
                "circle-stroke-width": 2,
                "circle-stroke-color": "#fff",
              }}
            />
            <Layer
              id="educacao-count"
              type="symbol"
              filter={["has", "point_count"]}
              layout={{
                visibility:
                  camadas.includes("Educação") && !!renderEdu?.features
                    ? "visible"
                    : "none",
                "text-field": "{point_count_abbreviated}",
                "text-size": 11,
              }}
              paint={{ "text-color": "#fff" }}
            />
            <Layer
              id="educacao-point"
              type="circle"
              filter={["!", ["has", "point_count"]]}
              layout={{
                visibility:
                  camadas.includes("Educação") && !!renderEdu?.features
                    ? "visible"
                    : "none",
              }}
              paint={{
                "circle-color": COLORS.educacao,
                "circle-radius": 5,
                "circle-stroke-width": 1.5,
                "circle-stroke-color": "#fff",
              }}
            />
          </Source>
          <Source
            id="saude"
            type="geojson"
            data={
              camadas.includes("Saúde") && renderSau?.features
                ? renderSau
                : EMPTY_GEO
            }
            cluster
            clusterMaxZoom={14}
            clusterRadius={40}
          >
            <Layer
              id="saude-cluster"
              type="circle"
              filter={["has", "point_count"]}
              layout={{
                visibility:
                  camadas.includes("Saúde") && !!renderSau?.features
                    ? "visible"
                    : "none",
              }}
              paint={{
                "circle-color": COLORS.saude,
                "circle-radius": [
                  "step",
                  ["get", "point_count"],
                  14,
                  50,
                  20,
                  200,
                  26,
                ],
                "circle-stroke-width": 2,
                "circle-stroke-color": "#fff",
              }}
            />
            <Layer
              id="saude-count"
              type="symbol"
              filter={["has", "point_count"]}
              layout={{
                visibility:
                  camadas.includes("Saúde") && !!renderSau?.features
                    ? "visible"
                    : "none",
                "text-field": "{point_count_abbreviated}",
                "text-size": 11,
              }}
              paint={{ "text-color": "#fff" }}
            />
            <Layer
              id="saude-point"
              type="circle"
              filter={["!", ["has", "point_count"]]}
              layout={{
                visibility:
                  camadas.includes("Saúde") && !!renderSau?.features
                    ? "visible"
                    : "none",
              }}
              paint={{
                "circle-color": COLORS.saude,
                "circle-radius": 5,
                "circle-stroke-width": 1.5,
                "circle-stroke-color": "#fff",
              }}
            />
          </Source>
          <Source
            id="patrimonio"
            type="geojson"
            data={
              camadas.includes("Patrimônio Histórico") &&
              renderPatrimonio?.features
                ? renderPatrimonio
                : EMPTY_GEO
            }
            cluster
            clusterMaxZoom={14}
            clusterRadius={40}
          >
            <Layer
              id="patrimonio-cluster"
              type="circle"
              filter={["has", "point_count"]}
              layout={{
                visibility:
                  camadas.includes("Patrimônio Histórico") &&
                  !!renderPatrimonio?.features
                    ? "visible"
                    : "none",
              }}
              paint={{
                "circle-color": COLORS.patrimonio,
                "circle-radius": [
                  "step",
                  ["get", "point_count"],
                  14,
                  50,
                  20,
                  200,
                  26,
                ],
                "circle-stroke-width": 2,
                "circle-stroke-color": "#fff",
              }}
            />
            <Layer
              id="patrimonio-count"
              type="symbol"
              filter={["has", "point_count"]}
              layout={{
                visibility:
                  camadas.includes("Patrimônio Histórico") &&
                  !!renderPatrimonio?.features
                    ? "visible"
                    : "none",
                "text-field": "{point_count_abbreviated}",
                "text-size": 11,
              }}
              paint={{ "text-color": "#fff" }}
            />
            <Layer
              id="patrimonio-point"
              type="circle"
              filter={["!", ["has", "point_count"]]}
              layout={{
                visibility:
                  camadas.includes("Patrimônio Histórico") &&
                  !!renderPatrimonio?.features
                    ? "visible"
                    : "none",
              }}
              paint={{
                "circle-color": COLORS.patrimonio,
                "circle-radius": 5,
                "circle-stroke-width": 1.5,
                "circle-stroke-color": "#fff",
              }}
            />
          </Source>
        </Map>

        {/* Logos institucionais (GPEA e FURG) — alinhado aos controles de zoom (84 px de altura, base a 8 px) */}
        <div className="pointer-events-none absolute right-[44px] bottom-[8px] z-10 print:hidden">
          <div
            className="flex h-[84px] w-[140px] flex-col items-center justify-center gap-1 rounded-[10px] bg-white/95 px-2.5 py-1.5 backdrop-blur-md"
            style={{
              boxShadow:
                "0 0 0 1px rgba(0, 0, 0, 0.08), 0 2px 8px rgba(0, 0, 0, 0.04)",
            }}
          >
            <div className="flex w-full items-center justify-center border-b border-black/10 pb-1">
              <Image
                src="/GPEA.png"
                alt="GPEA"
                width={88}
                height={26}
                priority
                className="object-contain"
                style={{
                  width: "auto",
                  height: "auto",
                  maxWidth: "96px",
                  maxHeight: "26px",
                }}
                onError={(e) => (e.currentTarget.style.display = "none")}
              />
            </div>
            <div className="flex w-full items-center justify-center pt-0.5">
              <Image
                src="/FURG.png"
                alt="FURG"
                width={216}
                height={82}
                priority
                className="object-contain"
                style={{
                  width: "auto",
                  height: "auto",
                  maxWidth: "105px",
                  maxHeight: "28px",
                }}
                onError={(e) => (e.currentTarget.style.display = "none")}
              />
            </div>
          </div>
        </div>
      </div>

      {erroCarga && (
        <div
          role="alert"
          className="absolute top-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-900 shadow-lg"
        >
          Não foi possível carregar os dados do painel.
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-md bg-[#1E404A] px-2.5 py-1 font-bold text-white"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {/* ── Loading ──────────────────────────────────────────────────── */}
      {isLoading && (
        <div className="pointer-events-none absolute inset-0 z-50 flex items-end justify-center pb-6">
          <div className="flex items-center gap-2 rounded-full border border-slate-200/60 bg-white/90 px-4 py-2 shadow-lg backdrop-blur-md">
            <svg
              className="h-4 w-4 animate-spin"
              style={{ color: C.primary }}
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
            <span className="text-xs font-bold text-slate-700">
              Carregando dados...
            </span>
          </div>
        </div>
      )}

      {/* ── Legenda: canto direito, alinhada com precisão sobre os logos e controles do mapa ──────── */}
      <div
        onPointerDown={() => {
          legendaInteragiu.current = true
        }}
        onPointerEnter={() => {
          legendaInteragiu.current = true
        }}
        onFocus={() => {
          legendaInteragiu.current = true
        }}
        className="absolute right-[8px] bottom-[98px] z-10 flex w-[176px] flex-col justify-end print:hidden"
        style={{
          maxHeight: `calc(100vh - ${98 + panelTop + 40}px)`,
        }}
      >
        <div
          className="flex min-h-0 flex-col overflow-hidden rounded-[10px] border border-white/60 shadow-lg"
          style={glassStyle(0.65)}
        >
          <button
            onClick={() => setShowLegenda((p) => !p)}
            className="flex w-full shrink-0 items-center justify-between gap-2 px-2.5 py-1.5 transition-colors hover:brightness-110 active:scale-[0.99]"
            style={{ background: BRAND_GRADIENT }}
          >
            <span className="text-[9px] font-black tracking-wider text-white uppercase">
              Legenda
            </span>
            <span className="text-white/80" style={{ fontSize: 9 }}>
              {showLegenda ? "▼" : "▲"}
            </span>
          </button>
          {showLegenda && (
            <div className="flex min-h-0 flex-col gap-2 overflow-y-auto px-2.5 py-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-track]:bg-transparent">
              {(() => {
                const pontos = [
                  camadas.includes("Empresas") && renderEmp?.features && (
                    <LegendItem
                      key="emp"
                      cor={COLORS.empresas}
                      label="Empresas"
                    />
                  ),
                  camadas.includes("Saúde") && renderSau?.features && (
                    <LegendItem key="sau" cor={COLORS.saude} label="Saúde" />
                  ),
                  camadas.includes("Educação") && renderEdu?.features && (
                    <LegendItem
                      key="edu"
                      cor={COLORS.educacao}
                      label="Educação"
                    />
                  ),
                  camadas.includes("Patrimônio Histórico") &&
                    renderPatrimonio?.features && (
                      <LegendItem
                        key="pat"
                        cor={COLORS.patrimonio}
                        label="Patrimônio Histórico"
                      />
                    ),
                ].filter(Boolean)
                const infraVisiveis =
                  camadas.includes("Infraestrutura") &&
                  cenario !== COTAS_CENARIO
                    ? infraAtivas.filter((nome) =>
                        Boolean(
                          cenario !== "(nenhum)"
                            ? atingidosInfra[nome]
                            : baseInfra[nome]
                        )
                      )
                    : []
                const mostraInfra = infraVisiveis.length > 0
                const mostraAgri =
                  cenario !== COTAS_CENARIO &&
                  camadas.includes("Agricultura") &&
                  !!showAgricultura?.features
                const mostraCob =
                  cenario !== COTAS_CENARIO &&
                  camadas.includes("Uso e Cobertura da Terra") &&
                  !!showCobertura?.features
                const mostraPop =
                  showHeatmapPopulacao && !!popData?.["Rio Grande"]
                const mostraRes = camadas.includes("Residências")
                const mostraCotaMancha =
                  cotas.cotasAtivo && !!cotas.cotaRaster.meta
                const mostraMancha =
                  cenario !== "(nenhum)" &&
                  cenario !== COTAS_CENARIO &&
                  !!manchaCenario &&
                  showMancha
                const secoes: {
                  key: string
                  titulo: string
                  corpo: React.ReactNode
                }[] = [
                  ...(pontos.length > 0
                    ? [{ key: "pontos", titulo: "Pontos", corpo: pontos }]
                    : []),
                  ...(mostraInfra
                    ? [
                        {
                          key: "infra",
                          titulo: "Infraestrutura",
                          corpo: infraVisiveis.map((nome) => (
                            <LegendItem
                              key={`infra-${nome}`}
                              cor={INFRA_COLORS[nome] ?? COLORS.infra}
                              label={nome}
                              area={["Quadras", "Terrenos"].includes(nome)}
                            />
                          )),
                        },
                      ]
                    : []),
                  ...(mostraAgri
                    ? [
                        {
                          key: "agri",
                          titulo: "Agricultura",
                          corpo: Object.entries(AGRI_COLORS).map(
                            ([tipo, cor]) => (
                              <LegendItem
                                key={`agr-${tipo}`}
                                cor={cor}
                                label={tipo}
                                area
                              />
                            )
                          ),
                        },
                      ]
                    : []),
                  ...(mostraCob
                    ? [
                        {
                          key: "cob",
                          titulo: "Cobertura da Terra",
                          corpo: Object.entries(COBERTURA_COLORS).map(
                            ([tipo, cor]) => (
                              <LegendItem
                                key={`cob-${tipo}`}
                                cor={cor}
                                label={tipo}
                                area
                              />
                            )
                          ),
                        },
                      ]
                    : []),
                  ...(mostraRes
                    ? [
                        {
                          key: "res",
                          titulo: "Residências (100 m)",
                          corpo: (
                            <div className="flex flex-col gap-1">
                              {isCenarioAtivo && (
                                <LegendItem
                                  cor={GRADE_SEM_ATINGIDO}
                                  label="Nenhum atingido"
                                  area
                                />
                              )}
                              {(isCenarioAtivo
                                ? GRADE_ATINGIDOS
                                : GRADE_TOTAL
                              ).map(([n, cor], i, arr) => (
                                <LegendItem
                                  key={`res-${n}`}
                                  cor={cor}
                                  label={
                                    i === arr.length - 1
                                      ? `${n}+ domicílios`
                                      : `${n} domicílio${n > 1 ? "s" : ""}`
                                  }
                                  area
                                />
                              ))}
                              {cotas.cotasAtivo &&
                                (residencias.resumo?.cotas.sem_dado ?? 0) >
                                  0 && (
                                  <LegendItem
                                    cor={GRADE_SEM_DADO}
                                    label="Sem dado de cota"
                                    area
                                  />
                                )}
                            </div>
                          ),
                        },
                      ]
                    : []),
                  ...(mostraPop
                    ? [
                        {
                          key: "pop",
                          titulo: "População",
                          corpo: (
                            <div className="flex items-center gap-1.5 min-w-0">
                              <div
                                className="h-2.5 w-10 shrink-0 rounded-sm"
                                style={{
                                  background:
                                    "linear-gradient(to right, #0d0887, #9c179e, #ed7953, #f0f921)",
                                }}
                              />
                              <div className="flex flex-col gap-0.5 leading-none min-w-0 truncate">
                                <span
                                  className="text-[9px] font-medium truncate"
                                  style={{ color: C.primary }}
                                >
                                  Pop. (hab./px)
                                </span>
                                <span
                                  className="text-[7.5px]"
                                  style={{ color: C.muted }}
                                >
                                  baixo → alto
                                </span>
                              </div>
                            </div>
                          ),
                        },
                      ]
                    : []),
                  ...(mostraCotaMancha
                    ? [
                        {
                          key: "cota-mancha",
                          titulo: "Simulação por Cotas",
                          corpo: (
                            <>
                              <LegendItem
                                cor="#1054a8"
                                label="Área alagada"
                                area
                              />
                              <LegendItem
                                cor="#60c8f0"
                                label="Frente de avanço"
                                area
                              />
                            </>
                          ),
                        },
                      ]
                    : []),
                  ...(mostraMancha
                    ? [
                        {
                          key: "mancha",
                          titulo: ALTURA_MANCHAS[cenario]
                            ? "Altura da lâmina d'água"
                            : "Cenário",
                          corpo: ALTURA_MANCHAS[cenario] ? (
                            <>
                              {ALTURA_MANCHAS[cenario].legenda.map(
                                ({ label, cor }) => (
                                  <LegendItem
                                    key={`altura-${label}`}
                                    cor={cor}
                                    label={label}
                                    area
                                  />
                                )
                              )}
                              {temIntervencao(eventoSel) && (
                                <p
                                  className="mt-1 text-[8px] leading-tight"
                                  style={{ color: C.muted }}
                                >
                                  10–44 cm: lâmina rasa. Simulação, não
                                  observação.
                                </p>
                              )}
                            </>
                          ) : (
                            <LegendItem
                              cor={COLORS.cenario}
                              label={cenario}
                              area
                            />
                          ),
                        },
                      ]
                    : []),
                ]
                if (secoes.length === 0)
                  return (
                    <span className="text-[9px]" style={{ color: C.muted }}>
                      Nenhuma camada ativa.
                    </span>
                  )
                return secoes.map(({ key, titulo, corpo }, i) => (
                  <div
                    key={key}
                    className={`flex flex-col gap-1 ${i > 0 ? "border-t pt-2" : ""}`}
                    style={{ borderColor: C.border }}
                  >
                    <div
                      className="text-[8px] font-black tracking-wider uppercase"
                      style={{ color: C.muted }}
                    >
                      {titulo}
                    </div>
                    {corpo}
                  </div>
                ))
              })()}
            </div>
          )}
        </div>
      </div>

      {/* ── Copyright: base, centralizado na área livre do mapa (entre o painel e a atribuição) ── */}
      <div
        className={`pointer-events-none absolute right-[330px] bottom-4 z-10 flex items-end justify-center transition-[left] duration-300 ${showPainelAnalise ? "left-[432px]" : "left-0"}`}
        style={{ transitionTimingFunction: "var(--ease-out)" }}
      >
        <div
          className="pointer-events-none shrink-0 rounded-xl px-3 py-1 text-center leading-none select-none"
          style={glassStyle(0.55)}
        >
          <span
            className="text-[9px] font-black tracking-wider uppercase"
            style={{ color: C.muted }}
          >
            © GPEa — Grupo de Pesquisa em Economia Azul
          </span>
          <span className="text-[9px]" style={{ color: C.muted }}>
            {" "}
            | Alisson T. G. Fiorentin
          </span>
        </div>
      </div>

      {/* ── Aviso flutuante no mapa (Alinhado à direita no topo, sem sobrepor painéis/filtros) ── */}
      {avisoMancha && (
        <div
          className="pointer-events-none absolute right-4 z-40 flex justify-end max-w-[calc(100vw-2rem)] transition-all duration-300 print:hidden"
          style={{ top: panelTop }}
        >
          <div
            className="animate-fade-in-up pointer-events-auto flex max-w-lg items-start gap-2.5 rounded-2xl border border-amber-300/80 bg-[#fffef5]/95 px-4 py-2.5 shadow-2xl backdrop-blur-xl transition-all"
            role="status"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div className="flex-1 text-xs leading-relaxed text-amber-900">
              <strong className="font-bold text-amber-950">
                {avisoMancha.toLowerCase().includes("simulação") ||
                avisoMancha.toLowerCase().includes("simulacao")
                  ? "Aviso de Simulação: "
                  : "Aviso: "}
              </strong>
              <span>
                {avisoMancha.replace(
                  /^(Aviso(\s+de\s+Simula[cç][aã]o)?:\s*)/i,
                  ""
                )}
              </span>
            </div>
            <button
              onClick={() => setAvisoMancha(null)}
              aria-label="Fechar aviso"
              className="shrink-0 rounded-full p-1 text-amber-700/60 transition-colors hover:bg-amber-100 hover:text-amber-900"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ── Header — 1 linha a partir de 1260 px (camadas só com ícone abaixo de 2200 px); abaixo de 1260 px quebra e as camadas vão para a 2ª linha; painéis seguem panelTop */}
      <header
        ref={headerRef}
        className="dash-header absolute top-1.5 right-3 left-3 z-20 flex flex-wrap items-center rounded-2xl shadow-2xl"
        style={{
          ...HEADER_GLASS,
          paddingInline: "0.75rem",
          paddingBlock: "0.25rem",
          gap: "var(--section-gap)",
        }}
      >
        {/* Logo colorida do CIEX em fundo branco + título interativo para reiniciar seleções */}
        <div
          className="flex shrink-0 items-center gap-2.5 border-r"
          style={{
            borderColor: "rgba(255,255,255,0.2)",
            paddingRight: "var(--section-gap)",
          }}
        >
          <button
            type="button"
            onClick={reiniciar}
            title="Clique para reiniciar seleções e voltar à vista inicial"
            className="flex shrink-0 items-center justify-center rounded-lg bg-white px-2 py-1 shadow-xs border border-white/60 cursor-pointer transition-all duration-200 hover:scale-[1.03] active:scale-[0.96] hover:shadow-md focus-visible:outline-none"
          >
            <Image
              src="/CIEX2.png"
              alt="CIEX"
              width={70}
              height={52}
              className="shrink-0 object-contain"
              style={{ height: "calc(var(--logo-h) * 1.15)", width: "auto" }}
              priority
            />
          </button>
          <button
            type="button"
            onClick={reiniciar}
            title="Clique para reiniciar seleções e voltar à vista inicial"
            className="group/title flex min-w-0 flex-col justify-center text-left border-0 bg-transparent p-0 cursor-pointer outline-none transition-all duration-200 hover:opacity-90 active:scale-[0.97] active:opacity-75 select-none focus-visible:outline-none"
          >
            <h1
              className="leading-tight font-black whitespace-nowrap text-white transition-all duration-150 group-hover/title:text-white/95"
              style={{ fontSize: HEADER_FLUID.titleSize }}
            >
              Painel de Vulnerabilidade Econômica
            </h1>
            <span
              className="font-medium tracking-wider whitespace-nowrap text-white/70 uppercase transition-all duration-150 group-hover/title:text-white/80"
              style={{ fontSize: HEADER_FLUID.subtitleSize }}
            >
              Rio Grande, RS
            </span>
          </button>
        </div>

        {/* Perdas Operacionais / Metodologia / Comparar — empilhados, empurram o resto para a direita (mr-auto) */}
        <div className="grid shrink-0 grid-cols-2 gap-0.5 max-[1999px]:flex max-[1999px]:flex-row max-[1999px]:gap-1 min-[1260px]:mr-auto">
          <Link
            href="/perdas-operacionais"
            className={NAV_LINK_CLASS}
            style={NAV_LINK_STYLE}
            title="Ver perdas operacionais (DaLA)"
          >
            <TrendingDown size={11} strokeWidth={2.5} />
            <span className="min-[2000px]:hidden">Perdas</span>
            <span className="max-[1999px]:hidden">Perdas Operacionais</span>
          </Link>
          <Link
            href="/danos-fisicos"
            className={NAV_LINK_CLASS}
            style={NAV_LINK_STYLE}
            title="Ver danos físicos (exposição por cota)"
          >
            <Waves size={11} strokeWidth={2.5} />
            <span className="min-[2000px]:hidden">Danos</span>
            <span className="max-[1999px]:hidden">Danos Físicos</span>
          </Link>
          <Link
            href="/metodologia"
            className={NAV_LINK_CLASS}
            style={NAV_LINK_STYLE}
            title="Ver metodologia do painel"
          >
            <BookOpen size={11} strokeWidth={2.5} />
            Metodologia
          </Link>
          <button
            type="button"
            onClick={() => setShowComparador(true)}
            className={NAV_LINK_CLASS}
            style={{
              ...NAV_LINK_STYLE,
              background: "rgba(255,255,255,0.18)",
              borderColor: "rgba(255,255,255,0.35)",
            }}
            title="Comparar dois cenários lado a lado com swipe no mapa"
          >
            <GitCompare size={11} strokeWidth={2.5} />
            <span className="min-[2000px]:hidden">Comparar</span>
            <span className="max-[1999px]:hidden">Comparar Cenários</span>
          </button>
        </div>

        {/* Cenário */}
        <div className="flex w-[var(--select-w)] shrink-0 flex-col gap-0 max-[1259px]:w-auto max-[1259px]:min-w-[var(--select-w)] max-[1259px]:flex-1">
          <label
            className="font-bold tracking-wider whitespace-nowrap text-white/70 uppercase"
            style={{ fontSize: "var(--select-label)" }}
          >
            Cenário de Inundação
          </label>
          <Select
            value={eventoSel}
            onValueChange={(v) => setCenario(nomeEfetivo(v, intervencaoSel))}
          >
            <SelectTrigger
              aria-label="Cenário de inundação"
              className="w-full min-w-0 border-white/20 text-white"
              style={{
                backgroundColor: `${C.field}cc`,
                fontSize: "var(--select-trigger)",
                height: "var(--select-h)",
              }}
            >
              <SelectValue placeholder="(nenhum)" />
            </SelectTrigger>
            {/* popper: abre abaixo do gatilho e mostra todas as opções; o padrão (item-aligned) alinha a
                opção selecionada ao gatilho e, perto do topo da tela, corta as primeiras opções */}
            <SelectContent position="popper" align="start" sideOffset={4}>
              <SelectItem value="(nenhum)">(Ver Total)</SelectItem>
              {CENARIOS.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Intervenção — só nas simulações (Setembro de 2023, Novembro de 2023, Maio de 2024 e Junho de 2025); nos demais cenários fica desabilitado */}
        <div
          className="group relative flex w-[calc(var(--select-w)+var(--section-gap)+var(--select-h)+4px)] shrink-0 flex-col gap-0 border-r border-white/20 pr-[var(--section-gap)] max-[1259px]:w-auto max-[1259px]:min-w-[var(--select-w)] max-[1259px]:flex-1 max-[1259px]:border-r-0 max-[1259px]:pr-0"
          // Desabilitado, o seletor não recebe foco e o `title` não aparece por teclado nem leitor de tela: o próprio
          // bloco passa a ser focável, com o motivo no aria-label e num aviso visível ao focar ou passar o mouse.
          {...(temIntervencao(eventoSel)
            ? {}
            : {
                tabIndex: 0,
                role: "group",
                "aria-label": `Intervenção indisponível neste cenário. ${MOTIVO_SEM_INTERVENCAO}`,
              })}
        >
          {!temIntervencao(eventoSel) && (
            <span
              role="tooltip"
              className="pointer-events-none absolute top-full left-0 z-30 mt-1 hidden w-56 rounded-md bg-slate-900 px-2 py-1 text-[10px] leading-snug font-medium text-white normal-case shadow-lg group-hover:block group-focus:block"
            >
              {MOTIVO_SEM_INTERVENCAO}
            </span>
          )}
          <label
            className="font-bold tracking-wider whitespace-nowrap text-white/70 uppercase"
            style={{ fontSize: "var(--select-label)" }}
          >
            Intervenção
          </label>
          <div className="flex items-center gap-1">
            <div className="min-w-0 flex-1">
              <Select
                value={intervencaoSel}
                onValueChange={(v) =>
                  setCenario(nomeEfetivo(eventoSel, v as IntervencaoId))
                }
                disabled={!temIntervencao(eventoSel)}
              >
                <SelectTrigger
                  aria-label="Intervenção"
                  className="w-full min-w-0 border-white/20 text-white disabled:opacity-50"
                  style={{
                    backgroundColor: `${C.field}cc`,
                    fontSize: "var(--select-trigger)",
                    height: "var(--select-h)",
                  }}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" align="start" sideOffset={4}>
                  {INTERVENCOES.map((i) => (
                    <SelectItem key={i.id} value={i.id}>
                      {i.rotulo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <span className="group/tip relative flex shrink-0">
              <button
                type="button"
                onClick={reiniciar}
                aria-label="Reiniciar seleções"
                className="apple-button hover-lift flex items-center justify-center rounded-lg border border-white/20 text-white/90 hover:bg-white/10 active:scale-95 focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:outline-none"
                style={{
                  backgroundColor: C.field,
                  height: "var(--select-h)",
                  width: "var(--select-h)",
                }}
              >
                <RotateCcw size={12} strokeWidth={2.5} />
              </button>
              <TipCamada texto="Reiniciar seleções" />
            </span>
          </div>
        </div>

        {/* Camadas — na mesma linha do cabeçalho; só ícone (título no hover) abaixo de 2200 px */}
        <div className="flex flex-col gap-0 max-[1259px]:order-last max-[1259px]:basis-full">
          <span
            className="font-bold tracking-wider whitespace-nowrap text-white/70 uppercase"
            style={{ fontSize: "var(--select-label)" }}
          >
            Camadas
          </span>
          <div
            className="flex items-center"
            style={{ gap: "var(--layer-gap)" }}
          >
            {[
              {
                id: "Empresas",
                label: "Empresas",
                icon: <Building2 size={11} strokeWidth={2.5} />,
              },
              {
                id: "Saúde",
                label: "Saúde",
                icon: <HeartPulse size={11} strokeWidth={2.5} />,
              },
              {
                id: "Educação",
                label: "Educação",
                icon: <GraduationCap size={11} strokeWidth={2.5} />,
              },
              {
                id: "Residências",
                label: "Residências",
                icon: <House size={11} strokeWidth={2.5} />,
              },
              {
                id: "Agricultura",
                label: "Agricultura",
                icon: <Sprout size={11} strokeWidth={2.5} />,
              },
              {
                id: "Uso e Cobertura da Terra",
                label: "Cobertura",
                icon: <Leaf size={11} strokeWidth={2.5} />,
              },
              {
                id: "Patrimônio Histórico",
                label: "Patrimônio",
                icon: <Landmark size={11} strokeWidth={2.5} />,
              },
              {
                // Heatmap de população: começa desmarcado e não é uma camada de `camadas` (tem estado próprio)
                id: "População",
                label: "População",
                icon: <Users size={11} strokeWidth={2.5} />,
                on: showHeatmapPopulacao,
                toggle: () => setShowHeatmapPopulacao((p) => !p),
              },
            ].map(({ id, label, icon, on, toggle }) => {
              const ativo = on ?? camadas.includes(id)
              return (
                <span
                  key={id}
                  className="group/tip relative flex max-[1259px]:flex-1"
                >
                  <button
                    onClick={toggle ?? (() => toggleCamada(id))}
                    aria-pressed={ativo}
                    className={`apple-button hover-lift flex shrink-0 items-center justify-center gap-1 rounded-lg border font-bold whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[#1E404A]/40 focus-visible:ring-offset-1 focus-visible:outline-none max-[1259px]:w-full ${ativo ? "border-[#dce1d8] bg-white text-[#1E404A] shadow-xs" : "border-white/20 text-white/80 hover:bg-white/10"}`}
                    style={{
                      fontSize: "var(--btn-size)",
                      height: "var(--btn-h)",
                      paddingInline: "var(--btn-px)",
                      ...(ativo ? {} : { backgroundColor: C.field }),
                    }}
                  >
                    {icon}
                    <span className="max-[999px]:sr-only min-[1260px]:max-[2199px]:sr-only">
                      {label}
                    </span>
                  </button>
                  <TipCamada texto={label} />
                </span>
              )
            })}

            {/* Infraestrutura dropdown */}
            <span className="group/tip relative flex max-[1259px]:flex-1">
              <DropdownMenu>
                <DropdownMenuTrigger
                  disabled={!possuiInfra}
                  className={`active-press hover-lift flex shrink-0 items-center justify-center gap-1.5 rounded-md border font-black whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50 max-[1259px]:w-full ${camadas.includes("Infraestrutura") && infraAtivas.length > 0 ? "border-[#dce1d8] bg-white text-[#1E404A]" : "border-white/20 text-white/80 hover:bg-white/10"}`}
                  style={{
                    fontSize: "var(--btn-size)",
                    height: "var(--btn-h)",
                    paddingInline: "var(--btn-px)",
                    ...(camadas.includes("Infraestrutura") &&
                    infraAtivas.length > 0
                      ? {}
                      : { backgroundColor: C.field }),
                  }}
                >
                  <span className="flex items-center gap-1">
                    <Wrench size={11} strokeWidth={2.5} />
                    <span className="max-[999px]:sr-only min-[1260px]:max-[2199px]:sr-only">
                      Infraestrutura
                    </span>{" "}
                    {infraAtivas.length > 0 && `(${infraAtivas.length})`}
                  </span>
                  <span className="text-[7px] opacity-70">▼</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end">
                  <button
                    onClick={toggleMenuInfra}
                    className="mb-1 w-full border-b border-slate-200/60 px-2 py-1 text-left text-xs font-bold text-slate-500 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-none"
                  >
                    {camadas.includes("Infraestrutura")
                      ? "Ocultar Camada"
                      : "Exibir Camada"}
                  </button>
                  {INFRA_LAYERS.map((nome) => (
                    <DropdownMenuCheckboxItem
                      key={nome}
                      checked={infraAtivas.includes(nome)}
                      onCheckedChange={() => toggleInfra(nome)}
                      className="text-xs hover:bg-slate-100"
                    >
                      {nome}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <TipCamada texto="Infraestrutura" />
            </span>
          </div>
        </div>
      </header>

      {/* ── Filtros — posicionado à direita do Painel (e à direita do trilho de cotas quando ativo) ── */}
      {(() => {
        const temTrilhoCota =
          cotas.cotasAtivo &&
          !cotas.cotaRaster?.erro &&
          cotas.cotaRaster?.cota !== null
        const temErroCota = cotas.cotasAtivo && Boolean(cotas.cotaRaster?.erro)

        const filtrosLeft = showPainelAnalise
          ? temTrilhoCota
            ? 510
            : temErroCota
              ? 582
              : 442
          : 140

        const filtrosTop = panelTop
        const podeExibirFiltros =
          temCamadaTabular || isCenarioAtivo || cotas.cotasAtivo

        if (!podeExibirFiltros) return null

        return showFiltros ? (
          <div
            onPointerDown={() => {
              filtrosInteragiu.current = true
            }}
            onPointerEnter={() => {
              filtrosInteragiu.current = true
            }}
            onFocus={() => {
              filtrosInteragiu.current = true
            }}
            className="absolute z-20 flex w-48 flex-col gap-1.5 overflow-y-auto rounded-2xl p-2.5 shadow-2xl transition-[left,top] duration-300 ease-out print:hidden [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-track]:bg-transparent"
            style={{
              top: filtrosTop,
              left: filtrosLeft,
              maxHeight: `calc(100vh - ${filtrosTop + 20}px)`,
              ...glassStyle(0.8),
            }}
          >
            <div
              className="flex items-center justify-between border-b pb-1"
              style={{ borderColor: C.border }}
            >
              <span
                className="text-[9px] font-black tracking-wider uppercase"
                style={{ color: C.primary }}
              >
                Filtros de Mapa
              </span>
              <button
                onClick={() => setShowFiltros(false)}
                title="Recolher filtros"
                aria-label="Recolher filtros"
                className="flex items-center justify-center rounded-lg p-0.5 transition-colors hover:bg-slate-100/60"
                style={{ color: C.muted }}
              >
                <PanelRightClose size={13} strokeWidth={2.5} />
              </button>
            </div>

          {(() => {
            type Chip = {
              id: string
              label: string
              cor: string
              on: boolean
              toggle: () => void
            }
            const chip = (c: Chip) => (
              <button
                key={c.id}
                onClick={c.toggle}
                aria-pressed={c.on}
                className="flex h-6 min-w-0 items-center gap-1 rounded-full border px-1.5 text-[9px] font-bold transition-colors duration-150"
                style={{
                  backgroundColor: c.on ? `${c.cor}20` : "transparent",
                  borderColor: c.on ? c.cor : "#cbd5e1",
                  color: c.on ? c.cor : "#64748b",
                }}
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: c.on ? c.cor : "#cbd5e1" }}
                />
                <span className="truncate">{c.label}</span>
              </button>
            )
            const titulo = (txt: string) => (
              <div className="text-[8px] font-black tracking-wider text-slate-500 uppercase">
                {txt}
              </div>
            )
            const heatmaps: Chip[] = [
              {
                id: "emp",
                label: "Empresas",
                cor: "#1d4ed8",
                on: showHeatmapEmpresas,
                toggle: () => setShowHeatmapEmpresas((p) => !p),
              },
              {
                id: "sau",
                label: "Saúde",
                cor: "#b91c1c",
                on: showHeatmapSaude,
                toggle: () => setShowHeatmapSaude((p) => !p),
              },
              {
                id: "edu",
                label: "Educação",
                cor: "#15803d",
                on: showHeatmapEducacao,
                toggle: () => setShowHeatmapEducacao((p) => !p),
              },
            ]
            return (
              <>
                {(isCenarioAtivo || cotas.cotasAtivo) && (
                  <div className="flex flex-col gap-1">
                    {titulo("Camadas")}
                    <div className="grid grid-cols-2 gap-1">
                      {chip({
                        id: "mancha",
                        label: "Mancha",
                        cor: COLORS.cenario,
                        on: showMancha,
                        toggle: () => setShowMancha((p) => !p),
                      })}
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-1">
                  {titulo("Heatmaps")}
                  <div className="grid grid-cols-2 gap-1">
                    {heatmaps.map(chip)}
                  </div>
                </div>
              </>
            )
          })()}

          {temFiltroDados && (
            <div
              className="flex flex-col gap-1 border-t pt-1"
              style={{ borderColor: C.border }}
            >
              <button
                onClick={() => setAbertoFiltros((v) => !v)}
                aria-expanded={abertoFiltros}
                className="flex items-center justify-between text-[8px] font-black tracking-wider text-slate-500 uppercase"
              >
                <span>
                  Filtrar dados
                  {nFiltrosAtivos > 0 && (
                    <span
                      className="ml-1 rounded-full px-1.5 py-px text-white"
                      style={{ backgroundColor: C.primary }}
                    >
                      {nFiltrosAtivos}
                    </span>
                  )}
                </span>
                <span className="opacity-70">{abertoFiltros ? "▲" : "▼"}</span>
              </button>
              {abertoFiltros && (
                <>
                  {camadas.includes("Empresas") && (
                    <div className="flex w-full shrink-0 flex-col gap-0.5 overflow-hidden">
                      <label className="text-[8px] font-bold tracking-wider text-blue-700 uppercase">
                        Setor (Empresas)
                      </label>
                      <Select
                        value={filtroSetor}
                        onValueChange={setFiltroSetor}
                      >
                        <SelectTrigger className="h-6 w-full border-blue-200/60 bg-blue-50/50 text-[10px] [&>span]:truncate">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="(todos)">(todos)</SelectItem>
                          {setoresUnicos.map((s) => (
                            <SelectItem key={s} value={s}>
                              {normalizeSetor(s)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {camadas.includes("Educação") && (
                    <div className="flex w-full shrink-0 flex-col gap-0.5 overflow-hidden">
                      <label className="text-[8px] font-bold tracking-wider text-green-700 uppercase">
                        Dependência (Escolas)
                      </label>
                      <Select value={filtroDep} onValueChange={setFiltroDep}>
                        <SelectTrigger className="h-6 w-full border-green-200/60 bg-green-50/50 text-[10px] [&>span]:truncate">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="(todas)">(todas)</SelectItem>
                          {depsUnicas.map((s) => (
                            <SelectItem key={s} value={s}>
                              {s}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {camadas.includes("Saúde") && (
                    <div className="flex w-full shrink-0 flex-col gap-0.5 overflow-hidden">
                      <label className="text-[8px] font-bold tracking-wider text-red-700 uppercase">
                        Unidade (Saúde)
                      </label>
                      <Select value={filtroTipo} onValueChange={setFiltroTipo}>
                        <SelectTrigger className="h-6 w-full border-red-200/60 bg-red-50/50 text-[10px] [&>span]:truncate">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="(todas)">(todas)</SelectItem>
                          {tiposUnicos.map((s) => (
                            <SelectItem key={s} value={s}>
                              {s}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {camadas.includes("Patrimônio Histórico") && (
                    <div className="flex w-full shrink-0 flex-col gap-0.5 overflow-hidden">
                      <label className="text-[8px] font-bold tracking-wider text-amber-700 uppercase">
                        Tipologia (Patrimônio)
                      </label>
                      <Select
                        value={filtroTipologia}
                        onValueChange={setFiltroTipologia}
                      >
                        <SelectTrigger className="h-6 w-full border-amber-200/60 bg-amber-50/50 text-[10px] [&>span]:truncate">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="(todas)">(todas)</SelectItem>
                          {tipologiasUnicas.map((s) => (
                            <SelectItem key={s} value={s}>
                              {s}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
          </div>
        ) : (
          <button
            onClick={() => setShowFiltros(true)}
            className="active-press hover-lift absolute z-20 flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold shadow-2xl active:scale-[0.97] transition-[left,top] duration-300 ease-out focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none print:hidden"
            style={{
              top: filtrosTop,
              left: filtrosLeft,
              ...glassStyle(0.8),
              color: C.primary,
            }}
          >
            <SlidersHorizontal size={12} strokeWidth={2.5} />
            <span>Filtros</span>
            {nFiltrosAtivos > 0 && (
              <span
                className="ml-0.5 rounded-full px-1.5 py-px text-[10px] text-white font-black"
                style={{ backgroundColor: C.primary }}
              >
                {nFiltrosAtivos}
              </span>
            )}
          </button>
        )
      })()}

      {/* Cenário "Simulação por Cotas": slider vertical ao lado do Painel (cota alta em cima), com play/pause.
          Acoplado à borda direita do Painel (432 px = 12 + 420, sem folga; mesma superfície de vidro) e, com o Painel oculto,
          vai para a esquerda, abaixo do botão "Abrir Painel". O aviso de erro continua uma caixa pequena e solta. */}
      {cotas.cotasAtivo &&
        (cotas.cotaRaster.erro || cotas.cotaRaster.cota !== null) && (
          <div
            className={`absolute bottom-1.5 z-20 px-2 py-3 transition-[left] duration-300 ${
              showPainelAnalise && !cotas.cotaRaster.erro
                ? "left-[432px] rounded-r-xl border-l border-slate-300/50 shadow-2xl" // acoplado ao Painel (12 + 420 px)
                : showPainelAnalise
                  ? "left-[432px] rounded-xl"
                  : "left-3 rounded-xl"
            } ${cotas.cotaRaster.erro ? "max-w-[140px]" : "w-[68px]"}`}
            style={{
              top: showPainelAnalise ? panelTop : panelTop + 44,
              // aviso de erro: caixa só do tamanho do texto, não a coluna inteira
              ...(cotas.cotaRaster.erro ? { bottom: "auto" } : {}),
              // acoplado: mesmo vidro do Painel, para os dois formarem uma superfície só
              ...glassStyle(
                showPainelAnalise && !cotas.cotaRaster.erro ? 0.6 : 0.8
              ),
            }}
          >
            {cotas.cotaRaster.erro ? (
              <p className="text-center text-[11px] text-slate-600">
                Mapa por cota indisponível
              </p>
            ) : (
              <CotaControle
                raster={cotas.cotaRaster}
                vertical
                className="h-full"
              />
            )}
          </div>
        )}

      {/* ── Painel de Análise (esquerda flutuante) ─────────────────────── */}
      {showPainelAnalise && (
        <div
          className={`absolute bottom-1.5 left-3 z-20 flex w-[420px] flex-col overflow-hidden p-4 shadow-2xl ${
            // com o trilho de cotas acoplado à direita, o canto direito fica reto (o trilho continua a superfície)
            cotas.cotasAtivo &&
            !cotas.cotaRaster.erro &&
            cotas.cotaRaster.cota !== null
              ? "rounded-l-xl"
              : "rounded-xl"
          }`}
          style={{
            top: panelTop,
            ...glassStyle(0.6),
            animation: "panelSlideIn 320ms var(--ease-drawer) both",
          }}
        >
          <div className="mb-3 shrink-0">
            <h2
              className="flex items-center justify-between text-base font-black tracking-tight"
              style={{ color: C.primary }}
            >
              Painel
              <div className="flex gap-1">
                {ALTURA_MANCHAS[cenario] && (
                  <button
                    onClick={() => mostrarAvisoMancha(avisoDoCenario(cenario))}
                    title={
                      temIntervencao(eventoSel)
                        ? "Sobre as simulações"
                        : "Sobre a mancha binária"
                    }
                    className="active-press hover-lift flex h-6 w-6 items-center justify-center rounded-md bg-slate-200/80 text-slate-700 hover:bg-slate-300"
                  >
                    <Info size={12} strokeWidth={2.5} />
                  </button>
                )}
                <button
                  onClick={() => setShowPainelAnalise(false)}
                  className="active-press hover-lift flex items-center gap-1 rounded-md bg-slate-200/80 px-2 py-1 text-[9px] font-bold text-slate-700 hover:bg-slate-300"
                >
                  <EyeOff size={10} strokeWidth={2.5} />
                  Ocultar
                </button>
              </div>
            </h2>
            <p className="mt-0.5 text-[10px] leading-tight font-medium text-slate-500">
              <strong className="text-slate-700">Rio Grande, RS</strong>
              {isCenarioAtivo && ` — ${cenario}`}
            </p>
          </div>

          <Tabs
            value={tabAtiva}
            className="flex w-full flex-1 flex-col overflow-hidden"
          >
            <div
              className="flex shrink-0 flex-wrap gap-1.5 border-b pb-3"
              style={{ borderColor: C.border }}
            >
              {(
                [
                  // Simulação por Cotas: a aba "Por cota" (valores na cota do slider) vem primeiro, como no dashboard do BID
                  ...(cotas.cotasAtivo
                    ? [
                        {
                          value: "cotas",
                          label: "Por cota",
                          icon: <Waves size={11} strokeWidth={2.5} />,
                        },
                      ]
                    : []),
                  // numa simulação com intervenção, "Dano Evitado" substitui "Resumo" (lib/cenarios.ts: abaDoPainel)
                  abaDoPainel(eventoSel, intervencaoSel) === "dano-evitado"
                    ? {
                        value: "dano-evitado",
                        label: "Dano Evitado",
                        icon: <ShieldCheck size={11} strokeWidth={2.5} />,
                      }
                    : {
                        value: "resumo",
                        label: "Resumo",
                        icon: <LayoutGrid size={11} strokeWidth={2.5} />,
                      },
                  {
                    value: "empresas",
                    label: "Empresas",
                    icon: <Building2 size={11} strokeWidth={2.5} />,
                  },
                  {
                    value: "saude",
                    label: "Saúde",
                    icon: <HeartPulse size={11} strokeWidth={2.5} />,
                  },
                  {
                    value: "educacao",
                    label: "Educação",
                    icon: <GraduationCap size={11} strokeWidth={2.5} />,
                  },
                  {
                    value: "residencias",
                    label: "Residências",
                    icon: <House size={11} strokeWidth={2.5} />,
                  },
                  ...(camadas.includes("Patrimônio Histórico")
                    ? [
                        {
                          value: "patrimonio",
                          label: "Patrimônio",
                          icon: <Landmark size={11} strokeWidth={2.5} />,
                        },
                      ]
                    : []),
                  ...(camadas.includes("Infraestrutura")
                    ? [
                        {
                          value: "infra",
                          label: "Infraestrutura",
                          icon: <Wrench size={11} strokeWidth={2.5} />,
                        },
                      ]
                    : []),
                  ...(camadas.includes("Agricultura")
                    ? [
                        {
                          value: "agricultura",
                          label: "Agricultura",
                          icon: <Sprout size={11} strokeWidth={2.5} />,
                        },
                      ]
                    : []),
                  {
                    value: "cobertura",
                    label: "Cobertura",
                    icon: <Leaf size={11} strokeWidth={2.5} />,
                  },
                ] as { value: string; label: string; icon: React.ReactNode }[]
              ).map(({ value, label, icon }) => (
                <button
                  key={value}
                  onClick={() => {
                    setTabAtiva(value)
                    if (value === "cotas")
                      mostrarAvisoMancha(AVISO_COTAS_SIMULACAO)
                  }}
                  className="flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[10px] font-bold transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-none"
                  style={
                    tabAtiva === value
                      ? {
                          backgroundColor: C.primary,
                          color: "#fff",
                          borderColor: C.dark,
                          boxShadow: "0 1px 3px rgba(0,0,0,.18)",
                        }
                      : {
                          backgroundColor: PANEL_CARD_BG,
                          color: C.muted,
                          borderColor: C.border,
                        }
                  }
                >
                  {icon}
                  {label}
                </button>
              ))}
            </div>

            {/* Por cota — Simulação por Cotas (components/CotasPanel.tsx) */}
            {cotas.cotasAtivo && (
              <TabsContent
                value="cotas"
                className="mt-2 flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
              >
                {tabAtiva === "cotas" && (
                  <CotasPanel
                    raster={cotas.cotaRaster}
                    detalhe={cotas.cotaDetalhe}
                    populacao={
                      popPainel && (
                        <PopulacaoKpi {...popPainel} className="mb-0" />
                      )
                    }
                  />
                )}
              </TabsContent>
            )}

            {/* Resumo */}
            <TabsContent
              value="resumo"
              className="mt-1 flex min-h-0 flex-1 flex-col overflow-hidden pb-1 data-[state=inactive]:hidden"
            >
              <FitHeight min={0.4} max={1.2} className="flex-1 min-h-0">
                <div className="flex flex-col gap-1.5 pb-2">
                  {tabAtiva === "resumo" && popPainel && (
                    <PopulacaoKpi {...popPainel} className="mb-0 mt-0" />
                  )}

                  {(() => {
                  const infraLogr = infraStats?.["Logradouros"]
                  const infraTerr = infraStats?.["Terrenos"]
                  const haBaseAgri = metricasAgri.base.reduce(
                    (s, { ha }) => s + ha,
                    0
                  )
                  const haImpAgri = metricasAgri.impacto.reduce(
                    (s, { ha }) => s + ha,
                    0
                  )
                  const resRes = residencias.resumo
                    ? resultadoDoCenario(residencias.resumo, cenario, {
                        ativo: cotas.cotasAtivo,
                        k: cotas.nCotas,
                      })
                    : null
                  const resBase = residencias.resumo?.total.domicilios ?? 0

                  const tiles: {
                    icon: React.ReactNode
                    cor: string
                    titulo: string
                    valor: number
                    base: number
                    sufixo?: string
                    casas?: number
                    metricKey?: string
                  }[] = [
                    {
                      icon: <Users size={15} strokeWidth={2.5} />,
                      cor: COLORS.empresas,
                      titulo: "Vínculos (RAIS)",
                      valor: isCenarioAtivo
                        ? metricasEmp.impacto.emp
                        : metricasEmp.base.emp,
                      base: metricasEmp.base.emp,
                      metricKey: "massa_salarial",
                    },
                    {
                      icon: <Building2 size={15} strokeWidth={2.5} />,
                      cor: COLORS.empresas,
                      titulo: "Empresas",
                      valor: isCenarioAtivo
                        ? metricasEmp.impacto.estab
                        : metricasEmp.base.estab,
                      base: metricasEmp.base.estab,
                      metricKey: "empresas_vab",
                    },
                    ...(resBase > 0
                      ? [
                          {
                            icon: <House size={15} strokeWidth={2.5} />,
                            cor: COR_RESIDENCIAS,
                            titulo: "Residências",
                            valor: isCenarioAtivo
                              ? (resRes?.domicilios ?? 0)
                              : resBase,
                            base: resBase,
                            metricKey: "residencias",
                          },
                        ]
                      : []),
                    {
                      icon: <GraduationCap size={15} strokeWidth={2.5} />,
                      cor: COLORS.educacao,
                      titulo: "Escolas",
                      valor: isCenarioAtivo
                        ? metricasEdu.impacto.escolas
                        : metricasEdu.base.escolas,
                      base: metricasEdu.base.escolas,
                      metricKey: "educacao",
                    },
                    {
                      icon: <HeartPulse size={15} strokeWidth={2.5} />,
                      cor: COLORS.saude,
                      titulo: "Unidades de Saúde",
                      valor: isCenarioAtivo
                        ? metricasSau.impacto.unidades
                        : metricasSau.base.unidades,
                      base: metricasSau.base.unidades,
                      metricKey: "saude",
                    },
                    ...(infraLogr
                      ? [
                          {
                            icon: <Route size={15} strokeWidth={2.5} />,
                            cor: INFRA_COLORS["Logradouros"],
                            titulo: "Ruas",
                            valor: isCenarioAtivo
                              ? infraLogr.ruas_atingidas
                              : infraLogr.ruas_total,
                            base: infraLogr.ruas_total,
                            metricKey: "edificacoes",
                          },
                        ]
                      : []),
                    ...(metricasPatrimonio.base.total > 0
                      ? [
                          {
                            icon: <Landmark size={15} strokeWidth={2.5} />,
                            cor: COLORS.patrimonio,
                            titulo: "Patrimônio Histórico",
                            valor: isCenarioAtivo
                              ? metricasPatrimonio.impacto.total
                              : metricasPatrimonio.base.total,
                            base: metricasPatrimonio.base.total,
                            metricKey: "danos_fisicos",
                          },
                        ]
                      : []),
                    ...(infraTerr
                      ? [
                          {
                            icon: <LandPlot size={15} strokeWidth={2.5} />,
                            cor: INFRA_COLORS["Terrenos"],
                            titulo: "Terrenos",
                            valor: isCenarioAtivo
                              ? infraTerr.atingidos
                              : infraTerr.total,
                            base: infraTerr.total,
                            metricKey: "edificacoes",
                          },
                        ]
                      : []),
                  ]

                  return (
                    <>
                      <div className="mb-2 grid grid-cols-2 gap-1.5">
                        {tiles.map((t, i) => {
                          const pct = t.base > 0 ? (t.valor / t.base) * 100 : 0
                          const valorFmt =
                            t.sufixo === "R$"
                              ? `R$ ${compactoBr(t.valor, 1)}`
                              : compactoBr(t.valor, t.valor < 1000 ? 0 : 1)
                          const sub = isCenarioAtivo
                            ? `de ${t.sufixo === "R$" ? `R$ ${compactoBr(t.base, 1)}` : compactoBr(t.base, 1)} (${Math.round(pct)}%)`
                            : "Total"
                          return (
                            <MiniStatCard
                              key={i}
                              icon={t.icon}
                              cor={t.cor}
                              titulo={t.titulo}
                              valor={valorFmt}
                              sub={sub}
                              pct={isCenarioAtivo ? pct : 100}
                              isLoading={isLoading}
                              metricKey={t.metricKey}
                            />
                          )
                        })}
                      </div>

                      {isCenarioAtivo && eventoSel !== COTAS_CENARIO && (
                        <ResumoPerdasDanos evento={eventoSel} cenario={cenario} />
                      )}

                      {((!isCenarioAtivo && haBaseAgri > 0) ||
                        (isCenarioAtivo && haImpAgri > 0)) && (
                        <div className="mb-1.5 overflow-hidden rounded-lg shadow-sm">
                          <div
                            className="flex items-center justify-between px-2.5 py-1"
                            style={{ background: BRAND_GRADIENT }}
                          >
                            <div className="flex items-center gap-1.5">
                              <Sprout
                                size={11}
                                strokeWidth={2.5}
                                className="text-white"
                              />
                              <span className="text-[9px] font-black tracking-wide text-white uppercase">
                                Área Agrícola
                              </span>
                            </div>
                            <MetricInfoPopover
                              metricKey="agricultura"
                              corIcone="#ffffff"
                              iconSize={11}
                            />
                          </div>
                          <div
                            className="flex items-center gap-2.5 px-2.5 py-1.5"
                            style={{ backgroundColor: PANEL_CARD_BG }}
                          >
                            <DonutChart
                              size={34}
                              strokeWidth={4.5}
                              highlightOnHover={false}
                              data={[
                                {
                                  value: isCenarioAtivo
                                    ? haImpAgri
                                    : haBaseAgri,
                                  color: COLORS.agricultura,
                                  label: "Área",
                                },
                                {
                                  value: Math.max(
                                    0,
                                    haBaseAgri -
                                      (isCenarioAtivo ? haImpAgri : haBaseAgri)
                                  ),
                                  color: `${COLORS.agricultura}22`,
                                  label: "Resto",
                                },
                              ]}
                              centerContent={
                                <span
                                  className="text-[8.5px] font-black"
                                  style={{ color: COLORS.agricultura }}
                                >
                                  {haBaseAgri > 0
                                    ? Math.round(
                                        ((isCenarioAtivo
                                          ? haImpAgri
                                          : haBaseAgri) /
                                          haBaseAgri) *
                                          100
                                      )
                                    : 0}
                                  %
                                </span>
                              }
                            />
                            <div className="flex min-w-0 flex-1 flex-col">
                              <span
                                className="text-[8.5px] font-bold tracking-wider uppercase text-slate-500"
                              >
                                {isCenarioAtivo
                                  ? "Área Atingida"
                                  : "Área Total"}
                              </span>
                              <div className="flex items-baseline gap-1.5">
                                <span
                                  className="text-sm leading-tight font-black tabular-nums"
                                  style={{ color: C.primary }}
                                >
                                  {compactoBr(
                                    isCenarioAtivo ? haImpAgri : haBaseAgri,
                                    1
                                  )}{" "}
                                  ha
                                </span>
                                {isCenarioAtivo && (
                                  <span
                                    className="text-[8.5px] text-slate-500 whitespace-nowrap"
                                  >
                                    de {compactoBr(haBaseAgri, 1)} ha
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Avisos metodológicos e notas do cenário no final do painel */}
                      {isCenarioAtivo && eventoSel !== COTAS_CENARIO && (
                        <NotasResumoCenario evento={eventoSel} />
                      )}
                    </>
                  )
                })()}
                </div>
              </FitHeight>
            </TabsContent>

            {/* Dano Evitado — substitui o Resumo nas simulações com intervenção (components/DanoEvitadoPainel.tsx) */}
            <TabsContent
              value="dano-evitado"
              className="mt-4 flex-1 overflow-y-auto pr-2 pb-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-track]:bg-transparent"
            >
              {modoAba === "dano-evitado" && (
                <DanoEvitadoPainel
                  evento={eventoSel}
                  intervencao={intervencaoSel}
                />
              )}
            </TabsContent>

            {/* Empresas */}
            <TabsContent
              value="empresas"
              className="mt-4 flex-1 overflow-y-auto pr-2 pb-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-track]:bg-transparent"
            >
              <DiferencaAba
                aba="empresas"
                evento={eventoSel}
                intervencao={intervencaoSel}
              />
              {setoresChart.length > 0 &&
                (() => {
                  const totalBase = metricasEmp.base.estab
                  const total = setoresChart.reduce(
                    (s, [, c]) => s + (c as number),
                    0
                  )
                  const pieData = setoresChart.map(([name, value]) => ({
                    name,
                    value,
                  }))
                  return (
                    <ChartCard titulo="Empresas por Setor">
                      <div className="flex items-center justify-center py-1">
                        <DonutChart
                          size={152}
                          strokeWidth={26}
                          cssSize={PANEL_FLUID.donutCss}
                          data={pieData.map((d, i) => ({
                            value: d.value as number,
                            color: DONUT_COLORS[i % DONUT_COLORS.length],
                            label: d.name,
                            opacity:
                              filtroSetor !== "(todos)" &&
                              filtroSetor !== d.name
                                ? 0.35
                                : 1,
                          }))}
                          onSegmentClick={(seg) => {
                            // "Outros" agrega setores fora do top 9; não é um CNAE
                            // e filtrar por ele esvaziaria o mapa e os KPIs.
                            if (seg.label === "Outros") return
                            setFiltroSetor(
                              filtroSetor === seg.label ? "(todos)" : seg.label
                            )
                          }}
                          centerContent={
                            <div className="flex flex-col items-center">
                              <span
                                className="leading-none font-black"
                                style={{
                                  color: C.primary,
                                  fontSize: PANEL_FLUID.fontValor,
                                }}
                              >
                                {total}
                              </span>
                              {isCenarioAtivo ? (
                                <>
                                  <span
                                    className="font-medium"
                                    style={{
                                      color: C.muted,
                                      fontSize: PANEL_FLUID.fontLabel,
                                    }}
                                  >
                                    {Math.round((total / totalBase) * 100)}%
                                    empresas
                                  </span>
                                  <span
                                    style={{
                                      color: C.muted,
                                      fontSize: PANEL_FLUID.fontLabel,
                                    }}
                                  >
                                    de {totalBase}
                                  </span>
                                </>
                              ) : (
                                <span
                                  className="font-medium"
                                  style={{
                                    color: C.muted,
                                    fontSize: PANEL_FLUID.fontLabel,
                                  }}
                                >
                                  empresas
                                </span>
                              )}
                            </div>
                          }
                        />
                      </div>
                      <div className="flex flex-col gap-0.5">
                        {setoresChart.map(([setor, count], i) => (
                          <div
                            key={setor}
                            className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-0.5 transition-colors"
                            style={{
                              backgroundColor:
                                filtroSetor === setor
                                  ? `${DONUT_COLORS[i % DONUT_COLORS.length]}22`
                                  : "transparent",
                              outline:
                                filtroSetor === setor
                                  ? `1px solid ${DONUT_COLORS[i % DONUT_COLORS.length]}55`
                                  : "none",
                            }}
                            onClick={() => {
                              if (setor === "Outros") return
                              setFiltroSetor(
                                filtroSetor === setor ? "(todos)" : setor
                              )
                            }}
                            title={
                              setor === "Outros"
                                ? "Setores agrupados (fora do top 9)"
                                : filtroSetor === setor
                                  ? "Clique para remover filtro"
                                  : `Filtrar por ${normalizeSetor(setor)}`
                            }
                          >
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-sm"
                              style={{
                                backgroundColor:
                                  DONUT_COLORS[i % DONUT_COLORS.length],
                              }}
                            />
                            <span
                              className="flex-1 truncate text-[9px]"
                              style={{
                                color:
                                  filtroSetor === setor ? C.primary : C.muted,
                              }}
                              title={normalizeSetor(setor)}
                            >
                              {normalizeSetor(setor)}
                            </span>
                            <span
                              className="text-[9px] font-bold tabular-nums"
                              style={{ color: C.primary }}
                            >
                              {count}
                            </span>
                            <span
                              className="w-8 text-right text-[9px] tabular-nums"
                              style={{ color: C.muted }}
                            >
                              {Math.round(((count as number) / total) * 100)}%
                            </span>
                          </div>
                        ))}
                        {filtroSetor !== "(todos)" && (
                          <button
                            className="mt-1.5 self-start rounded-md px-2.5 py-1 text-[9px] font-bold"
                            style={{
                              backgroundColor: `${C.primary}15`,
                              color: C.primary,
                              border: `1px solid ${C.primary}35`,
                            }}
                            onClick={() => setFiltroSetor("(todos)")}
                          >
                            ✕ Limpar filtro
                          </button>
                        )}
                      </div>
                    </ChartCard>
                  )
                })()}
              <div className="animate-fade-in-up flex flex-col gap-2 pb-2">
                <KPIRow
                  isLoading={isLoading}
                  titulo="Vínculos (RAIS)"
                  cor={COLORS.empresas}
                  valor={compactoBr(renderEmpMetrics.emp, 0)}
                  sub={isCenarioAtivo ? "Atingidos" : "Total"}
                  delta={
                    isCenarioAtivo
                      ? `de ${compactoBr(baseEmpFiltMetrics.emp, 0)} (${calcPct(renderEmpMetrics.emp, baseEmpFiltMetrics.emp)})`
                      : undefined
                  }
                />
              </div>
              {(() => {
                const setores = Object.keys(empPorSetor.base)
                  .sort(
                    (a, b) =>
                      (empPorSetor.base[b] || 0) - (empPorSetor.base[a] || 0)
                  )
                  .slice(0, 9)
                if (setores.length === 0) return null
                const maxBase = empPorSetor.base[setores[0]] || 1
                return (
                  <ChartCard titulo="Empregados por Setor">
                    <div className="flex flex-col gap-1.5">
                      {setores.map((setor, i) => {
                        const baseVal = empPorSetor.base[setor] || 0
                        const atgVal = empPorSetor.impacto[setor] || 0
                        const val = isCenarioAtivo ? atgVal : baseVal
                        const pct =
                          baseVal > 0 ? Math.round((atgVal / baseVal) * 100) : 0
                        const isSelected = filtroSetor === setor
                        return (
                          <div
                            key={setor}
                            className="flex cursor-pointer items-center gap-2 rounded-lg px-1 py-0.5 transition-colors"
                            style={{
                              backgroundColor: isSelected
                                ? `${DONUT_COLORS[i % DONUT_COLORS.length]}18`
                                : "transparent",
                              outline: isSelected
                                ? `1px solid ${DONUT_COLORS[i % DONUT_COLORS.length]}44`
                                : "none",
                            }}
                            onClick={() =>
                              setFiltroSetor(isSelected ? "(todos)" : setor)
                            }
                            title={
                              isSelected
                                ? "Clique para remover filtro"
                                : `Filtrar por ${normalizeSetor(setor)}`
                            }
                          >
                            <span
                              className="w-24 shrink-0 truncate text-[9px]"
                              style={{
                                color: isSelected ? C.primary : C.muted,
                              }}
                              title={normalizeSetor(setor)}
                            >
                              {normalizeSetor(setor)}
                            </span>
                            <div
                              className="h-2.5 flex-1 overflow-hidden rounded-full"
                              style={{ backgroundColor: PANEL_TRACK_BG }}
                            >
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${isCenarioAtivo ? pct : Math.round((val / maxBase) * 100)}%`,
                                  backgroundColor:
                                    DONUT_COLORS[i % DONUT_COLORS.length],
                                }}
                              />
                            </div>
                            <span
                              className="w-16 shrink-0 text-right text-[9px] font-bold tabular-nums"
                              style={{ color: C.primary }}
                            >
                              {compactoBr(val, 0)}
                              {isCenarioAtivo ? ` (${pct}%)` : ""}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </ChartCard>
                )
              })()}
              <div className="flex flex-col gap-2 pb-2">
                <KPIRow
                  isLoading={isLoading}
                  titulo="Massa Salarial"
                  cor={COLORS.empresas}
                  valor={`R$ ${compactoBr(renderEmpMetrics.massa, 1)}`}
                  sub="Mensal Estimada"
                  delta={
                    isCenarioAtivo
                      ? `de R$ ${compactoBr(baseEmpFiltMetrics.massa, 1)} (${calcPct(renderEmpMetrics.massa, baseEmpFiltMetrics.massa)})`
                      : undefined
                  }
                />
                <KPIRow
                  isLoading={isLoading}
                  titulo="Média Salarial"
                  cor={COLORS.empresas}
                  valor={`R$ ${compactoBr(renderEmpMetrics.media, 1)}`}
                  sub="Por Vínculo (massa ÷ vínculos)"
                />
              </div>
              <p
                className="mt-3 border-t pt-2 text-[9px] italic"
                style={{ color: C.muted, borderColor: C.border }}
              >
                Fonte: RAIS — Relação Anual de Informações Sociais
              </p>
            </TabsContent>

            {/* Educação */}
            <TabsContent
              value="educacao"
              className="mt-4 flex-1 overflow-y-auto pr-2 pb-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-track]:bg-transparent"
            >
              <DiferencaAba
                aba="educacao"
                evento={eventoSel}
                intervencao={intervencaoSel}
              />
              {(() => {
                const src = isCenarioAtivo ? atingidosEducacao : baseEducacao
                if (!src?.features) return null
                const counts: Record<string, number> = {}
                src.features.forEach((f: any) => {
                  const dep = normalizeDep(
                    String(f.properties?.tp_dependencia || "")
                  )
                  if (dep) counts[dep] = (counts[dep] || 0) + 1
                })
                const pieData = Object.entries(counts)
                  .sort((a, b) => b[1] - a[1])
                  .map(([name, value]) => ({ name, value }))
                const totalDep = pieData.reduce((s, d) => s + d.value, 0)
                const baseTotalDep = isCenarioAtivo
                  ? (baseEducacao?.features?.length ?? 0)
                  : totalDep
                if (pieData.length === 0) return null
                const listaFeats = isCenarioAtivo
                  ? (atingidosEducacao?.features ?? []).filter(
                      (f: any) =>
                        filtroDep === "(todas)" ||
                        normalizeDep(
                          String(f.properties?.tp_dependencia || "")
                        ) === filtroDep
                    )
                  : []
                const lista = listaFeats
                  .map((f: any) =>
                    String(f.properties?.no_entidade ?? "").trim()
                  )
                  .filter(Boolean)
                  .sort((a: string, b: string) => a.localeCompare(b, "pt-BR"))
                return (
                  <>
                    <ChartCard titulo="Escolas por Dependência">
                      <div className="flex items-center justify-center py-1">
                        <DonutChart
                          size={140}
                          strokeWidth={24}
                          cssSize={PANEL_FLUID.donutCss}
                          data={pieData.map((d, i) => ({
                            value: d.value as number,
                            color: DONUT_COLORS[i % DONUT_COLORS.length],
                            label: d.name,
                            opacity:
                              filtroDep !== "(todas)" && filtroDep !== d.name
                                ? 0.35
                                : 1,
                          }))}
                          onSegmentClick={(seg) =>
                            setFiltroDep(
                              filtroDep === seg.label ? "(todas)" : seg.label
                            )
                          }
                          centerContent={
                            <div className="flex flex-col items-center">
                              <span
                                className="leading-none font-black"
                                style={{
                                  color: C.primary,
                                  fontSize: PANEL_FLUID.fontValor,
                                }}
                              >
                                {totalDep}
                              </span>
                              {isCenarioAtivo ? (
                                <>
                                  <span
                                    className="font-medium"
                                    style={{
                                      color: C.muted,
                                      fontSize: PANEL_FLUID.fontLabel,
                                    }}
                                  >
                                    {Math.round(
                                      (totalDep / baseTotalDep) * 100
                                    )}
                                    % escolas
                                  </span>
                                  <span
                                    style={{
                                      color: C.muted,
                                      fontSize: PANEL_FLUID.fontLabel,
                                    }}
                                  >
                                    de {baseTotalDep}
                                  </span>
                                </>
                              ) : (
                                <span
                                  className="font-medium"
                                  style={{
                                    color: C.muted,
                                    fontSize: PANEL_FLUID.fontLabel,
                                  }}
                                >
                                  escolas
                                </span>
                              )}
                            </div>
                          }
                        />
                      </div>
                      <div className="flex flex-col gap-0.5">
                        {pieData.map((d, i) => (
                          <div
                            key={d.name}
                            className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-0.5 transition-colors"
                            style={{
                              backgroundColor:
                                filtroDep === d.name
                                  ? `${DONUT_COLORS[i % DONUT_COLORS.length]}22`
                                  : "transparent",
                              outline:
                                filtroDep === d.name
                                  ? `1px solid ${DONUT_COLORS[i % DONUT_COLORS.length]}55`
                                  : "none",
                            }}
                            onClick={() =>
                              setFiltroDep(
                                filtroDep === d.name ? "(todas)" : d.name
                              )
                            }
                            title={
                              filtroDep === d.name
                                ? "Clique para remover filtro"
                                : `Filtrar por ${d.name}`
                            }
                          >
                            <span
                              className="h-3 w-3 shrink-0 rounded-sm"
                              style={{
                                backgroundColor:
                                  DONUT_COLORS[i % DONUT_COLORS.length],
                              }}
                            />
                            <span
                              className="flex-1 text-[11px]"
                              style={{
                                color:
                                  filtroDep === d.name ? C.primary : C.muted,
                              }}
                            >
                              {d.name}
                            </span>
                            <span
                              className="text-[11px] font-bold tabular-nums"
                              style={{ color: C.primary }}
                            >
                              {d.value}
                            </span>
                            <span
                              className="w-9 text-right text-[11px] tabular-nums"
                              style={{ color: C.muted }}
                            >
                              {Math.round((d.value / totalDep) * 100)}%
                            </span>
                          </div>
                        ))}
                        {filtroDep !== "(todas)" && (
                          <button
                            className="mt-1.5 self-start rounded-md px-2.5 py-1 text-[9px] font-bold"
                            style={{
                              backgroundColor: `${C.primary}15`,
                              color: C.primary,
                              border: `1px solid ${C.primary}35`,
                            }}
                            onClick={() => setFiltroDep("(todas)")}
                          >
                            ✕ Limpar filtro
                          </button>
                        )}
                      </div>
                    </ChartCard>
                    {lista.length > 0 && (
                      <div className="mb-2 flex flex-col gap-1">
                        <button
                          onClick={() => setShowListaEscolas((p) => !p)}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[10px] font-bold"
                          style={{
                            backgroundColor: PANEL_CARD_BG,
                            color: C.primary,
                            border: `1px solid ${C.border}`,
                          }}
                        >
                          <span>Escolas Atingidas ({lista.length})</span>
                          <span style={{ fontSize: 9 }}>
                            {showListaEscolas ? "▲" : "▼"}
                          </span>
                        </button>
                        {showListaEscolas && (
                          <div
                            className="flex max-h-52 flex-col gap-0.5 overflow-y-auto rounded-lg p-1.5"
                            style={{
                              backgroundColor: PANEL_CARD_BG,
                              border: `1px solid ${C.border}`,
                            }}
                          >
                            {lista.map((nome: string, i: number) => (
                              <span
                                key={i}
                                className="rounded px-1.5 py-0.5 text-[10px]"
                                style={{ color: C.muted }}
                                title={nome}
                              >
                                {nome}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )
              })()}
              <div className="animate-fade-in-up mt-2 flex flex-col gap-2">
                <KPIRow
                  isLoading={isLoading}
                  titulo="Professores"
                  cor={COLORS.educacao}
                  valor={compactoBr(renderEduMetrics.prof, 0)}
                  sub={isCenarioAtivo ? "Atingidos" : "Total"}
                  delta={
                    isCenarioAtivo
                      ? `de ${compactoBr(baseEduFiltMetrics.prof, 0)} (${calcPct(renderEduMetrics.prof, baseEduFiltMetrics.prof)})`
                      : undefined
                  }
                />
              </div>
              {(() => {
                const deps = Object.keys(profPorDep.base).sort(
                  (a, b) =>
                    (profPorDep.base[b] || 0) - (profPorDep.base[a] || 0)
                )
                if (deps.length === 0) return null
                const maxBase = profPorDep.base[deps[0]] || 1
                return (
                  <ChartCard titulo="Professores por Dependência">
                    <div className="flex flex-col gap-1.5">
                      {deps.map((dep, i) => {
                        const baseVal = profPorDep.base[dep] || 0
                        const atgVal = profPorDep.impacto[dep] || 0
                        const val = isCenarioAtivo ? atgVal : baseVal
                        const pct =
                          baseVal > 0 ? Math.round((atgVal / baseVal) * 100) : 0
                        const isSelected = filtroDep === dep
                        return (
                          <div
                            key={dep}
                            className="flex cursor-pointer items-center gap-2 rounded-lg px-1 py-0.5 transition-colors"
                            style={{
                              backgroundColor: isSelected
                                ? `${DONUT_COLORS[i % DONUT_COLORS.length]}18`
                                : "transparent",
                              outline: isSelected
                                ? `1px solid ${DONUT_COLORS[i % DONUT_COLORS.length]}44`
                                : "none",
                            }}
                            onClick={() =>
                              setFiltroDep(isSelected ? "(todas)" : dep)
                            }
                            title={
                              isSelected
                                ? "Clique para remover filtro"
                                : `Filtrar por ${dep}`
                            }
                          >
                            <span
                              className="w-20 shrink-0 truncate text-[9px]"
                              style={{
                                color: isSelected ? C.primary : C.muted,
                              }}
                              title={dep}
                            >
                              {dep}
                            </span>
                            <div
                              className="h-2.5 flex-1 overflow-hidden rounded-full"
                              style={{ backgroundColor: PANEL_TRACK_BG }}
                            >
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${isCenarioAtivo ? pct : Math.round((val / maxBase) * 100)}%`,
                                  backgroundColor:
                                    DONUT_COLORS[i % DONUT_COLORS.length],
                                }}
                              />
                            </div>
                            <span
                              className="w-16 shrink-0 text-right text-[9px] font-bold tabular-nums"
                              style={{ color: C.primary }}
                            >
                              {compactoBr(val, 0)}
                              {isCenarioAtivo ? ` (${pct}%)` : ""}
                            </span>
                          </div>
                        )
                      })}
                      {filtroDep !== "(todas)" && (
                        <button
                          className="mt-1.5 self-start rounded-md px-2.5 py-1 text-[9px] font-bold"
                          style={{
                            backgroundColor: `${C.primary}15`,
                            color: C.primary,
                            border: `1px solid ${C.primary}35`,
                          }}
                          onClick={() => setFiltroDep("(todas)")}
                        >
                          ✕ Limpar filtro
                        </button>
                      )}
                    </div>
                  </ChartCard>
                )
              })()}
              {(() => {
                const NIVEIS = [
                  ["Infantil", "inf"],
                  ["Fundamental", "fund"],
                  ["Médio", "med"],
                  ["Profissional", "profis"],
                  ["EJA", "eja"],
                  ["Especial", "esp"],
                ] as [string, string][]
                // Dado filtrado (dependência administrativa), igual ao que o mapa exibe.
                const src = renderEduMetrics
                const pieData = NIVEIS.map(([name, key]) => ({
                  name,
                  value: (src as any)[key] as number,
                })).filter((d) => d.value > 0)
                const totalAlunos = pieData.reduce((s, d) => s + d.value, 0)
                const baseAlunos = NIVEIS.reduce(
                  (s, [, key]) =>
                    s + (((baseEduFiltMetrics as any)[key] as number) || 0),
                  0
                )
                if (pieData.length === 0) return null
                return (
                  <ChartCard titulo="Matrículas por Nível">
                    <div className="flex items-center justify-center py-1">
                      <DonutChart
                        size={152}
                        strokeWidth={26}
                        cssSize={PANEL_FLUID.donutCss}
                        data={pieData.map((d, i) => ({
                          value: d.value as number,
                          color: DONUT_COLORS[i % DONUT_COLORS.length],
                          label: d.name,
                        }))}
                        centerContent={
                          <div className="flex flex-col items-center">
                            <span
                              className="leading-none font-black"
                              style={{
                                color: C.primary,
                                fontSize: PANEL_FLUID.fontValor,
                              }}
                            >
                              {compactoBr(totalAlunos, 0)}
                            </span>
                            {isCenarioAtivo ? (
                              <>
                                <span
                                  className="font-medium"
                                  style={{
                                    color: C.muted,
                                    fontSize: PANEL_FLUID.fontLabel,
                                  }}
                                >
                                  {baseAlunos > 0
                                    ? Math.round(
                                        (totalAlunos / baseAlunos) * 100
                                      )
                                    : 0}
                                  % alunos
                                </span>
                                <span
                                  style={{
                                    color: C.muted,
                                    fontSize: PANEL_FLUID.fontLabel,
                                  }}
                                >
                                  de {compactoBr(baseAlunos, 0)}
                                </span>
                              </>
                            ) : (
                              <span
                                className="font-medium"
                                style={{
                                  color: C.muted,
                                  fontSize: PANEL_FLUID.fontLabel,
                                }}
                              >
                                alunos
                              </span>
                            )}
                          </div>
                        }
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {pieData.map((d, i) => (
                        <div key={d.name} className="flex items-center gap-2">
                          <span
                            className="h-3 w-3 shrink-0 rounded-sm"
                            style={{
                              backgroundColor:
                                DONUT_COLORS[i % DONUT_COLORS.length],
                            }}
                          />
                          <span
                            className="flex-1 text-[11px]"
                            style={{ color: C.muted }}
                          >
                            {d.name}
                          </span>
                          <span
                            className="text-[11px] font-bold tabular-nums"
                            style={{ color: C.primary }}
                          >
                            {compactoBr(d.value, 0)}
                          </span>
                          <span
                            className="w-9 text-right text-[11px] tabular-nums"
                            style={{ color: C.muted }}
                          >
                            {Math.round((d.value / totalAlunos) * 100)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </ChartCard>
                )
              })()}
              <p
                className="mt-3 border-t pt-2 text-[9px] italic"
                style={{ color: C.muted, borderColor: C.border }}
              >
                Fonte: IBGE — Censo Escolar
              </p>
            </TabsContent>

            {/* Saúde */}
            <TabsContent
              value="saude"
              className="mt-4 flex-1 overflow-y-auto pr-2 pb-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-track]:bg-transparent"
            >
              <DiferencaAba
                aba="saude"
                evento={eventoSel}
                intervencao={intervencaoSel}
              />
              {(() => {
                const LISTAS: Record<
                  string,
                  {
                    label: string
                    state: boolean
                    setState: (v: (p: boolean) => boolean) => void
                  }
                > = {
                  Hospital: {
                    label: "Hospitais",
                    state: showListaHospitais,
                    setState: setShowListaHospitais,
                  },
                  "Unidade Básica de Saúde": {
                    label: "Unidades Básicas de Saúde",
                    state: showListaUBS,
                    setState: setShowListaUBS,
                  },
                  Ambulatório: {
                    label: "Ambulatórios",
                    state: showListaAmbulat,
                    setState: setShowListaAmbulat,
                  },
                }
                const srcFeats =
                  (isCenarioAtivo ? renderSau?.features : null) ?? []
                const tipos = isCenarioAtivo
                  ? metricasSau.impacto.tipos
                  : metricasSau.base.tipos
                const pieData = Object.entries(tipos)
                  .filter(([, v]) => (v as number) > 0)
                  .sort((a, b) => (b[1] as number) - (a[1] as number))
                  .map(([name, value]) => ({ name, value: value as number }))
                const totalU = pieData.reduce((s, d) => s + d.value, 0)
                if (pieData.length === 0) return null
                return (
                  <>
                    <ChartCard titulo="Unidades por Tipo">
                      <div className="flex items-center justify-center py-1">
                        <DonutChart
                          size={152}
                          strokeWidth={26}
                          cssSize={PANEL_FLUID.donutCss}
                          data={pieData.map((d, i) => ({
                            value: d.value,
                            color: DONUT_COLORS[i % DONUT_COLORS.length],
                            label: d.name,
                            opacity:
                              filtroTipo !== "(todas)" && filtroTipo !== d.name
                                ? 0.35
                                : 1,
                          }))}
                          onSegmentClick={(seg) =>
                            setFiltroTipo(
                              filtroTipo === seg.label ? "(todas)" : seg.label
                            )
                          }
                          centerContent={
                            <div className="flex flex-col items-center">
                              <span
                                className="leading-none font-black"
                                style={{
                                  color: C.primary,
                                  fontSize: PANEL_FLUID.fontValor,
                                }}
                              >
                                {totalU}
                              </span>
                              {isCenarioAtivo ? (
                                <>
                                  <span
                                    className="font-medium"
                                    style={{
                                      color: C.muted,
                                      fontSize: PANEL_FLUID.fontLabel,
                                    }}
                                  >
                                    {Math.round(
                                      (totalU / metricasSau.base.unidades) * 100
                                    )}
                                    % unidades
                                  </span>
                                  <span
                                    style={{
                                      color: C.muted,
                                      fontSize: PANEL_FLUID.fontLabel,
                                    }}
                                  >
                                    de {metricasSau.base.unidades}
                                  </span>
                                </>
                              ) : (
                                <span
                                  className="font-medium"
                                  style={{
                                    color: C.muted,
                                    fontSize: PANEL_FLUID.fontLabel,
                                  }}
                                >
                                  unidades
                                </span>
                              )}
                            </div>
                          }
                        />
                      </div>
                      <div className="flex flex-col gap-0.5">
                        {pieData.map((d, i) => (
                          <div
                            key={d.name}
                            className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-0.5 transition-colors"
                            style={{
                              backgroundColor:
                                filtroTipo === d.name
                                  ? `${DONUT_COLORS[i % DONUT_COLORS.length]}22`
                                  : "transparent",
                              outline:
                                filtroTipo === d.name
                                  ? `1px solid ${DONUT_COLORS[i % DONUT_COLORS.length]}55`
                                  : "none",
                            }}
                            onClick={() =>
                              setFiltroTipo(
                                filtroTipo === d.name ? "(todas)" : d.name
                              )
                            }
                            title={
                              filtroTipo === d.name
                                ? "Clique para remover filtro"
                                : `Filtrar por ${d.name}`
                            }
                          >
                            <span
                              className="h-3 w-3 shrink-0 rounded-sm"
                              style={{
                                backgroundColor:
                                  DONUT_COLORS[i % DONUT_COLORS.length],
                              }}
                            />
                            <span
                              className="flex-1 truncate text-[11px]"
                              style={{
                                color:
                                  filtroTipo === d.name ? C.primary : C.muted,
                              }}
                              title={d.name}
                            >
                              {d.name}
                            </span>
                            <span
                              className="text-[11px] font-bold tabular-nums"
                              style={{ color: C.primary }}
                            >
                              {d.value}
                            </span>
                            <span
                              className="w-9 text-right text-[11px] tabular-nums"
                              style={{ color: C.muted }}
                            >
                              {Math.round((d.value / totalU) * 100)}%
                            </span>
                          </div>
                        ))}
                        {filtroTipo !== "(todas)" && (
                          <button
                            className="mt-1.5 self-start rounded-md px-2.5 py-1 text-[9px] font-bold"
                            style={{
                              backgroundColor: `${C.primary}15`,
                              color: C.primary,
                              border: `1px solid ${C.primary}35`,
                            }}
                            onClick={() => setFiltroTipo("(todas)")}
                          >
                            ✕ Limpar filtro
                          </button>
                        )}
                      </div>
                    </ChartCard>
                    {isCenarioAtivo && (
                      <div className="flex flex-col gap-2">
                        {Object.entries(LISTAS).map(([tipoKey, cfg]) => {
                          const feats = srcFeats.filter(
                            (f: any) =>
                              f.properties?.co_tipo_estabelecimento === tipoKey
                          )
                          const lista = feats
                            .map((f: any) =>
                              String(
                                f.properties?.no_fantasia ||
                                  f.properties?.no_razao_social ||
                                  ""
                              ).trim()
                            )
                            .filter(Boolean)
                            .sort((a: string, b: string) =>
                              a.localeCompare(b, "pt-BR")
                            )
                          if (lista.length === 0) return null
                          return (
                            <div key={tipoKey}>
                              <button
                                onClick={() => cfg.setState((p) => !p)}
                                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[10px] font-bold"
                                style={{
                                  backgroundColor: PANEL_CARD_BG,
                                  color: C.primary,
                                  border: `1px solid ${C.border}`,
                                }}
                              >
                                <span>
                                  {cfg.label} ({lista.length})
                                </span>
                                <span style={{ fontSize: 9 }}>
                                  {cfg.state ? "▲" : "▼"}
                                </span>
                              </button>
                              {cfg.state && (
                                <div
                                  className="mt-1 flex max-h-44 flex-col gap-0.5 overflow-y-auto rounded-lg p-1.5"
                                  style={{
                                    backgroundColor: PANEL_CARD_BG,
                                    border: `1px solid ${C.border}`,
                                  }}
                                >
                                  {lista.map((nome: string, i: number) => (
                                    <span
                                      key={i}
                                      className="rounded px-1.5 py-0.5 text-[10px]"
                                      style={{ color: C.muted }}
                                      title={nome}
                                    >
                                      {nome}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </>
                )
              })()}
              {(() => {
                const totalBase = STAFF_COLS.reduce(
                  (a, c) => a + (baseSauFiltMetrics.staff[c] || 0),
                  0
                )
                const totalImpacto = STAFF_COLS.reduce(
                  (a, c) => a + (renderSauMetrics.staff[c] || 0),
                  0
                )
                return (
                  <div className="mt-4 mb-2">
                    <KPIRow
                      isLoading={isLoading}
                      titulo="Profissionais"
                      cor={COLORS.saude}
                      valor={compactoBr(
                        isCenarioAtivo ? totalImpacto : totalBase,
                        0
                      )}
                      sub={isCenarioAtivo ? "Atingidos" : "Total"}
                      delta={
                        isCenarioAtivo
                          ? `de ${compactoBr(totalBase, 0)} (${calcPct(totalImpacto, totalBase)})`
                          : undefined
                      }
                    />
                  </div>
                )
              })()}
              {(() => {
                const baseStaff = baseSauFiltMetrics.staff
                const impactoStaff = renderSauMetrics.staff
                const staffData = STAFF_COLS.map((c) => ({
                  name: STAFF_LABELS[c],
                  val: isCenarioAtivo
                    ? impactoStaff[c] || 0
                    : baseStaff[c] || 0,
                  tot: baseStaff[c] || 0,
                }))
                  .filter((d) => d.tot > 0)
                  .sort((a, b) => b.tot - a.tot)
                const maxTot = staffData[0]?.tot || 1
                return (
                  <ChartCard titulo="Profissionais por Categoria">
                    <div className="flex flex-col gap-1.5">
                      {staffData.map((d, i) => {
                        const pct = isCenarioAtivo
                          ? Math.round((d.val / d.tot) * 100)
                          : Math.round((d.val / maxTot) * 100)
                        const barW = isCenarioAtivo
                          ? pct
                          : Math.round((d.val / maxTot) * 100)
                        return (
                          <div key={d.name} className="flex items-center gap-2">
                            <span
                              className="w-20 shrink-0 truncate text-[9px]"
                              style={{ color: C.muted }}
                              title={d.name}
                            >
                              {d.name}
                            </span>
                            <div
                              className="h-2.5 flex-1 overflow-hidden rounded-full"
                              style={{ backgroundColor: PANEL_TRACK_BG }}
                            >
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${barW}%`,
                                  backgroundColor:
                                    DONUT_COLORS[i % DONUT_COLORS.length],
                                }}
                              />
                            </div>
                            <span
                              className="w-14 shrink-0 text-right text-[9px] font-bold tabular-nums"
                              style={{ color: C.primary }}
                            >
                              {compactoBr(d.val, 0)}
                              {isCenarioAtivo ? ` (${pct}%)` : ""}
                            </span>
                          </div>
                        )
                      })}
                      {isCenarioAtivo && (
                        <p
                          className="mt-1 text-[8px]"
                          style={{ color: C.muted }}
                        >
                          % = atingidos / total município por categoria
                        </p>
                      )}
                    </div>
                  </ChartCard>
                )
              })()}
              <p
                className="mt-3 border-t pt-2 text-[9px] italic"
                style={{ color: C.muted, borderColor: C.border }}
              >
                Fonte: CNES — Cadastro Nacional de Estabelecimentos de Saúde
              </p>
            </TabsContent>

            {/* Residências (CNEFE 2022 + CEPAL 2024) */}
            <ResidenciasTab
              resumo={residencias.resumo}
              carregando={residencias.carregando}
              erro={residencias.erro}
              cenario={cenario}
              evento={eventoSel}
              intervencao={intervencaoSel}
              mostraImpacto={isCenarioAtivo}
              cotasAtivo={cotas.cotasAtivo}
              nCotasAtingidas={cotas.nCotas}
              camadaAtiva={camadas.includes("Residências")}
            />

            {/* Patrimônio Histórico */}
            {camadas.includes("Patrimônio Histórico") && (
              <TabsContent
                value="patrimonio"
                className="mt-4 flex-1 overflow-y-auto pr-2 pb-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-track]:bg-transparent"
              >
                <DiferencaAba
                  aba="patrimonio"
                  evento={eventoSel}
                  intervencao={intervencaoSel}
                />
                <KPIRow
                  isLoading={isLoading}
                  titulo="Patrimônios"
                  cor={COLORS.patrimonio}
                  valor={compactoBr(renderPatrimonioMetrics.total, 0)}
                  sub={
                    isCenarioAtivo
                      ? filtroTipologia !== "(todas)"
                        ? "Atingidos (filtrado)"
                        : "Atingidos"
                      : filtroTipologia !== "(todas)"
                        ? "Total (filtrado)"
                        : "Total"
                  }
                  delta={
                    isCenarioAtivo
                      ? `de ${compactoBr(basePatrimonioFiltMetrics.total, 0)} (${calcPct(renderPatrimonioMetrics.total, basePatrimonioFiltMetrics.total)})`
                      : filtroTipologia !== "(todas)"
                        ? `de ${compactoBr(metricasPatrimonio.base.total, 0)} (${calcPct(renderPatrimonioMetrics.total, metricasPatrimonio.base.total)})`
                        : undefined
                  }
                />

                {(() => {
                  const tipos = isCenarioAtivo
                    ? metricasPatrimonio.impacto.tipos
                    : metricasPatrimonio.base.tipos
                  const pieData = Object.entries(tipos)
                    .filter(([, v]) => (v as number) > 0)
                    .sort((a, b) => (b[1] as number) - (a[1] as number))
                    .map(([name, value]) => ({ name, value: value as number }))
                  const totalT = pieData.reduce((s, d) => s + d.value, 0)
                  if (pieData.length === 0) return null
                  return (
                    <ChartCard titulo="Por Tipologia">
                      <div className="flex items-center justify-center py-1">
                        <DonutChart
                          size={152}
                          strokeWidth={26}
                          cssSize={PANEL_FLUID.donutCss}
                          data={pieData.map((d, i) => ({
                            value: d.value,
                            color: DONUT_COLORS[i % DONUT_COLORS.length],
                            label: d.name,
                            opacity:
                              filtroTipologia !== "(todas)" &&
                              filtroTipologia !== d.name
                                ? 0.35
                                : 1,
                          }))}
                          onSegmentClick={(seg) =>
                            setFiltroTipologia(
                              filtroTipologia === seg.label
                                ? "(todas)"
                                : seg.label
                            )
                          }
                          centerContent={
                            <div className="flex flex-col items-center">
                              <span
                                className="leading-none font-black"
                                style={{
                                  color: C.primary,
                                  fontSize: PANEL_FLUID.fontValor,
                                }}
                              >
                                {totalT}
                              </span>
                              {isCenarioAtivo ? (
                                <>
                                  <span
                                    className="font-medium"
                                    style={{
                                      color: C.muted,
                                      fontSize: PANEL_FLUID.fontLabel,
                                    }}
                                  >
                                    {Math.round(
                                      (totalT / metricasPatrimonio.base.total) *
                                        100
                                    )}
                                    % do total
                                  </span>
                                  <span
                                    style={{
                                      color: C.muted,
                                      fontSize: PANEL_FLUID.fontLabel,
                                    }}
                                  >
                                    de {metricasPatrimonio.base.total}
                                  </span>
                                </>
                              ) : (
                                <span
                                  className="font-medium"
                                  style={{
                                    color: C.muted,
                                    fontSize: PANEL_FLUID.fontLabel,
                                  }}
                                >
                                  itens
                                </span>
                              )}
                            </div>
                          }
                        />
                      </div>
                      <div className="flex flex-col gap-0.5">
                        {pieData.map((d, i) => (
                          <div
                            key={d.name}
                            className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-0.5 transition-colors"
                            style={{
                              backgroundColor:
                                filtroTipologia === d.name
                                  ? `${DONUT_COLORS[i % DONUT_COLORS.length]}22`
                                  : "transparent",
                              outline:
                                filtroTipologia === d.name
                                  ? `1px solid ${DONUT_COLORS[i % DONUT_COLORS.length]}55`
                                  : "none",
                            }}
                            onClick={() =>
                              setFiltroTipologia(
                                filtroTipologia === d.name ? "(todas)" : d.name
                              )
                            }
                            title={
                              filtroTipologia === d.name
                                ? "Clique para remover filtro"
                                : `Filtrar por ${d.name}`
                            }
                          >
                            <span
                              className="h-3 w-3 shrink-0 rounded-sm"
                              style={{
                                backgroundColor:
                                  DONUT_COLORS[i % DONUT_COLORS.length],
                              }}
                            />
                            <span
                              className="flex-1 truncate text-[11px]"
                              style={{
                                color:
                                  filtroTipologia === d.name
                                    ? C.primary
                                    : C.muted,
                              }}
                              title={d.name}
                            >
                              {d.name}
                            </span>
                            <span
                              className="text-[11px] font-bold tabular-nums"
                              style={{ color: C.primary }}
                            >
                              {d.value}
                            </span>
                            <span
                              className="w-9 text-right text-[11px] tabular-nums"
                              style={{ color: C.muted }}
                            >
                              {Math.round((d.value / totalT) * 100)}%
                            </span>
                          </div>
                        ))}
                        {filtroTipologia !== "(todas)" && (
                          <button
                            className="mt-1.5 self-start rounded-md px-2.5 py-1 text-[9px] font-bold"
                            style={{
                              backgroundColor: `${C.primary}15`,
                              color: C.primary,
                              border: `1px solid ${C.primary}35`,
                            }}
                            onClick={() => setFiltroTipologia("(todas)")}
                          >
                            ✕ Limpar filtro
                          </button>
                        )}
                      </div>
                    </ChartCard>
                  )
                })()}

                <p
                  className="mt-3 border-t pt-2 text-[9px] italic"
                  style={{ color: C.muted, borderColor: C.border }}
                >
                  Fonte: PMRG / SMPLANH — Levantamento de Patrimônio Histórico de Rio Grande/RS
                </p>
              </TabsContent>
            )}

            {/* Agricultura */}
            {camadas.includes("Agricultura") && (
              <TabsContent
                value="agricultura"
                className="mt-4 flex-1 overflow-y-auto pr-2 pb-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-track]:bg-transparent"
              >
                <DiferencaAba
                  aba="agricultura"
                  evento={eventoSel}
                  intervencao={intervencaoSel}
                />
                <p className="mb-2 rounded-lg border border-slate-200 bg-white/70 px-2.5 py-1.5 text-[10px] leading-snug text-slate-600">
                  A área agrícola daqui vem do MapBiomas (filtro de 0,5 ha, em
                  hectares reais) e pode divergir da usada nas Perdas
                  Operacionais (estatísticas da origem). Ver{" "}
                  <Link
                    href="/metodologia#limitacoes"
                    className="font-bold underline"
                  >
                    Metodologia, Seção 13
                  </Link>
                  .
                </p>
                {!usoSoloBaseStats && !baseAgricultura ? (
                  <div className="flex flex-col gap-3 p-2">
                    <div className="flex items-center justify-center py-4">
                      <Skeleton className="h-[170px] w-[170px] rounded-full" />
                    </div>
                    <Skeleton className="mx-auto mt-2 h-6 w-1/2" />
                    <div className="mt-4 flex flex-col gap-2">
                      <Skeleton className="h-16 w-full" />
                      <Skeleton className="h-16 w-full" />
                      <Skeleton className="h-16 w-full" />
                    </div>
                  </div>
                ) : (
                  (() => {
                    const feats = isCenarioAtivo
                      ? metricasAgri.impacto
                      : metricasAgri.base
                    const base = metricasAgri.base
                    const haTotal = feats.reduce((acc, { ha }) => acc + ha, 0)
                    const haBase = base.reduce((acc, { ha }) => acc + ha, 0)
                    return (
                      <>
                        {feats.length > 0 &&
                          (() => {
                            const pieData = feats.map(({ f, ha }, i) => ({
                              name:
                                f.properties?.tipo_cultura ?? `cultura-${i}`,
                              value: ha,
                              cor:
                                AGRI_COLORS[f.properties?.tipo_cultura] ??
                                COLORS.agricultura,
                            }))
                            return (
                              <ChartCard titulo="Área por Cultura">
                                <div className="flex items-center justify-center py-1">
                                  <DonutChart
                                    size={152}
                                    strokeWidth={26}
                                    cssSize={PANEL_FLUID.donutCss}
                                    data={pieData.map((d) => ({
                                      value: d.value,
                                      color: d.cor,
                                      label: d.name,
                                    }))}
                                    centerContent={
                                      <div className="flex flex-col items-center">
                                        <span
                                          className="leading-none font-black"
                                          style={{
                                            color: C.primary,
                                            fontSize: PANEL_FLUID.fontValor,
                                          }}
                                        >
                                          {compactoBr(haTotal, 1)}
                                        </span>
                                        {isCenarioAtivo ? (
                                          <>
                                            <span
                                              className="font-medium"
                                              style={{
                                                color: C.muted,
                                                fontSize: PANEL_FLUID.fontLabel,
                                              }}
                                            >
                                              {haBase > 0
                                                ? ((haTotal / haBase) * 100)
                                                    .toFixed(2)
                                                    .replace(".", ",")
                                                : "0,00"}
                                              % da área
                                            </span>
                                            <span
                                              style={{
                                                color: C.muted,
                                                fontSize: PANEL_FLUID.fontLabel,
                                              }}
                                            >
                                              de {compactoBr(haBase, 1)} ha
                                            </span>
                                          </>
                                        ) : (
                                          <span
                                            className="font-medium"
                                            style={{
                                              color: C.muted,
                                              fontSize: PANEL_FLUID.fontLabel,
                                            }}
                                          >
                                            ha
                                          </span>
                                        )}
                                      </div>
                                    }
                                  />
                                </div>
                              </ChartCard>
                            )
                          })()}
                        <ChartCard
                          titulo={`Culturas ${isCenarioAtivo ? "Atingidas" : "no Município"}`}
                        >
                          <div className="flex flex-col gap-2">
                            {feats.map(({ f, ha }, i) => {
                              const tipo =
                                f.properties?.tipo_cultura ?? `cultura-${i}`
                              const cor =
                                AGRI_COLORS[tipo] ?? COLORS.agricultura
                              const haBaseTipo =
                                base.find(
                                  ({ f: bf }) =>
                                    bf.properties?.tipo_cultura === tipo
                                )?.ha ?? 0
                              return (
                                <KPIRow
                                  isLoading={isLoading}
                                  key={`agr-${tipo}-${i}`}
                                  titulo={tipo}
                                  cor={cor}
                                  valor={`${formatoBr(ha, 0)} ha`}
                                  sub="Área"
                                  delta={
                                    isCenarioAtivo && haBaseTipo > 0
                                      ? `de ${formatoBr(haBaseTipo, 0)} ha (${formatoBr((ha / haBaseTipo) * 100, 2)}%)`
                                      : undefined
                                  }
                                />
                              )
                            })}
                            {feats.length === 0 && isCenarioAtivo && (
                              <p
                                className="py-2 text-center text-xs"
                                style={{ color: C.muted }}
                              >
                                {cenario === COTAS_CENARIO
                                  ? "Indisponível neste cenário (exposição por cota só cobre empresas, educação, saúde e patrimônio)."
                                  : "Nenhuma cultura atingida neste cenário."}
                              </p>
                            )}
                          </div>
                        </ChartCard>
                        <p
                          className="mt-3 border-t pt-2 text-[9px] italic"
                          style={{ color: C.muted, borderColor: C.border }}
                        >
                          Fonte: MapBiomas — Coleção 10
                        </p>
                      </>
                    )
                  })()
                )}
              </TabsContent>
            )}

            {/* Uso e Cobertura da Terra */}
            {
              <TabsContent
                value="cobertura"
                className="mt-4 flex-1 overflow-y-auto pr-2 pb-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-track]:bg-transparent"
              >
                <DiferencaAba
                  aba="cobertura"
                  evento={eventoSel}
                  intervencao={intervencaoSel}
                />
                {!usoSoloBaseStats && !baseCobertura ? (
                  <div className="flex flex-col gap-3 p-2">
                    <div className="flex items-center justify-center py-4">
                      <Skeleton className="h-[170px] w-[170px] rounded-full" />
                    </div>
                    <Skeleton className="mx-auto mt-2 h-6 w-1/2" />
                    <div className="mt-4 flex flex-col gap-2">
                      <Skeleton className="h-16 w-full" />
                      <Skeleton className="h-16 w-full" />
                      <Skeleton className="h-16 w-full" />
                    </div>
                  </div>
                ) : (
                  (() => {
                    const feats = isCenarioAtivo
                      ? metricasCob.impacto
                      : metricasCob.base
                    const base = metricasCob.base
                    const haTotal = feats.reduce((acc, { ha }) => acc + ha, 0)
                    const haBase = base.reduce((acc, { ha }) => acc + ha, 0)
                    return (
                      <>
                        {feats.length > 0 &&
                          (() => {
                            const pieData = feats.map(({ f, ha }, i) => ({
                              name: f.properties?.tipo_classe ?? `classe-${i}`,
                              value: ha,
                              cor:
                                COBERTURA_COLORS[f.properties?.tipo_classe] ??
                                COLORS.agricultura,
                            }))
                            return (
                              <ChartCard titulo="Área por Classe">
                                <div className="flex items-center justify-center py-1">
                                  <DonutChart
                                    size={152}
                                    strokeWidth={26}
                                    cssSize={PANEL_FLUID.donutCss}
                                    data={pieData.map((d) => ({
                                      value: d.value,
                                      color: d.cor,
                                      label: d.name,
                                    }))}
                                    centerContent={
                                      <div className="flex flex-col items-center">
                                        <span
                                          className="leading-none font-black"
                                          style={{
                                            color: C.primary,
                                            fontSize: PANEL_FLUID.fontValor,
                                          }}
                                        >
                                          {compactoBr(haTotal, 1)}
                                        </span>
                                        {isCenarioAtivo ? (
                                          <>
                                            <span
                                              className="font-medium"
                                              style={{
                                                color: C.muted,
                                                fontSize: PANEL_FLUID.fontLabel,
                                              }}
                                            >
                                              {haBase > 0
                                                ? ((haTotal / haBase) * 100)
                                                    .toFixed(2)
                                                    .replace(".", ",")
                                                : "0,00"}
                                              % da área
                                            </span>
                                            <span
                                              style={{
                                                color: C.muted,
                                                fontSize: PANEL_FLUID.fontLabel,
                                              }}
                                            >
                                              de {compactoBr(haBase, 1)} ha
                                            </span>
                                          </>
                                        ) : (
                                          <span
                                            className="font-medium"
                                            style={{
                                              color: C.muted,
                                              fontSize: PANEL_FLUID.fontLabel,
                                            }}
                                          >
                                            ha
                                          </span>
                                        )}
                                      </div>
                                    }
                                  />
                                </div>
                                <div className="flex flex-col gap-0.5">
                                  {pieData.map((d) => {
                                    const haBaseClasse =
                                      base.find(
                                        ({ f: bf }) =>
                                          bf.properties?.tipo_classe === d.name
                                      )?.ha ?? 0
                                    return (
                                      <div
                                        key={d.name}
                                        className="flex items-center gap-2 rounded-md px-1 py-0.5"
                                        title={
                                          isCenarioAtivo && haBaseClasse > 0
                                            ? `${formatoBr(d.value, 0)} de ${formatoBr(haBaseClasse, 0)} ha (${formatoBr((d.value / haBaseClasse) * 100, 2)}% da classe)`
                                            : undefined
                                        }
                                      >
                                        <span
                                          className="h-2.5 w-2.5 shrink-0 rounded-sm"
                                          style={{ backgroundColor: d.cor }}
                                        />
                                        <span
                                          className="flex-1 truncate text-[9px]"
                                          style={{ color: C.muted }}
                                        >
                                          {d.name}
                                        </span>
                                        <span
                                          className="text-[9px] font-bold tabular-nums"
                                          style={{ color: C.primary }}
                                        >
                                          {formatoBr(d.value, 0)} ha
                                        </span>
                                        <span
                                          className="w-10 text-right text-[9px] tabular-nums"
                                          style={{ color: C.muted }}
                                        >
                                          {haTotal > 0
                                            ? Math.round(
                                                (d.value / haTotal) * 100
                                              )
                                            : 0}
                                          %
                                        </span>
                                      </div>
                                    )
                                  })}
                                </div>
                              </ChartCard>
                            )
                          })()}
                        {feats.length === 0 && isCenarioAtivo && (
                          <p
                            className="py-2 text-center text-xs"
                            style={{ color: C.muted }}
                          >
                            {cenario === COTAS_CENARIO
                              ? "Indisponível neste cenário (exposição por cota só cobre empresas, educação, saúde e patrimônio)."
                              : "Nenhuma classe atingida neste cenário."}
                          </p>
                        )}
                        <p
                          className="mt-3 border-t pt-2 text-[9px] italic"
                          style={{ color: C.muted, borderColor: C.border }}
                        >
                          Fonte: MapBiomas — Coleção 10
                        </p>
                      </>
                    )
                  })()
                )}
              </TabsContent>
            }

            {/* Infraestrutura — mostra todas as camadas (Logradouros/Quadras/Terrenos)
                mesmo as não ativas no mapa, usando estatísticas pré-computadas
                offline (infraStats) em vez da geometria completa: Terrenos sozinho
                tem ~28MB e só é buscado quando ativado no mapa. O toggle de cada
                camada continua controlando apenas a visibilidade no mapa. */}
            {camadas.includes("Infraestrutura") && (
              <TabsContent
                value="infra"
                className="mt-4 flex-1 overflow-y-auto pr-2 pb-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-track]:bg-transparent"
              >
                <DiferencaAba
                  aba="infra"
                  evento={eventoSel}
                  intervencao={intervencaoSel}
                />
                {cenario === COTAS_CENARIO ? (
                  <p
                    className="py-6 text-center text-xs"
                    style={{ color: C.muted }}
                  >
                    Indisponível neste cenário (exposição por cota só cobre
                    empresas, educação, saúde e patrimônio).
                  </p>
                ) : !infraStats ? (
                  <div className="flex flex-col gap-5 pb-2">
                    <Skeleton className="h-24 w-full" />
                    <Skeleton className="h-24 w-full" />
                    <Skeleton className="h-24 w-full" />
                  </div>
                ) : (
                  <div className="animate-fade-in-up flex flex-col gap-5 pb-2">
                    {/* ── Logradouros ── */}
                    {(() => {
                      const s = infraStats["Logradouros"]
                      if (!s) return null
                      const ruasLista: string[] = s.ruas_atingidas_lista ?? []
                      return (
                        <div>
                          <h3
                            className="mb-2 flex items-center gap-1.5 pb-1 text-[11px] font-black tracking-wider uppercase"
                            style={{
                              color: INFRA_COLORS["Logradouros"],
                              borderBottom: `1px solid ${C.border}`,
                            }}
                          >
                            <span
                              className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{
                                backgroundColor: INFRA_COLORS["Logradouros"],
                              }}
                            />
                            Logradouros
                            {!infraAtivas.includes("Logradouros") && (
                              <span
                                className="ml-auto text-[9px] font-normal normal-case"
                                style={{ color: C.muted }}
                              >
                                oculto no mapa
                              </span>
                            )}
                          </h3>
                          <div className="mb-2 flex flex-col gap-2">
                            <KPIRow
                              isLoading={isLoading}
                              titulo="Segmentos"
                              cor={INFRA_COLORS["Logradouros"]}
                              valor={compactoBr(
                                isCenarioAtivo
                                  ? s.segmentos_atingidos
                                  : s.segmentos_total,
                                0
                              )}
                              sub={isCenarioAtivo ? "Atingidos" : "Total"}
                              delta={
                                isCenarioAtivo
                                  ? `de ${compactoBr(s.segmentos_total, 0)} (${calcPct(s.segmentos_atingidos, s.segmentos_total)})`
                                  : undefined
                              }
                            />
                            <div className="flex flex-col gap-1.5">
                              <KPIRow
                                isLoading={isLoading}
                                titulo="Ruas Únicas"
                                cor={INFRA_COLORS["Logradouros"]}
                                valor={compactoBr(
                                  isCenarioAtivo
                                    ? s.ruas_atingidas
                                    : s.ruas_total,
                                  0
                                )}
                                sub={isCenarioAtivo ? "Atingidas" : "Total"}
                                delta={
                                  isCenarioAtivo
                                    ? `de ${compactoBr(s.ruas_total, 0)} (${calcPct(s.ruas_atingidas, s.ruas_total)})`
                                    : undefined
                                }
                              />
                              {isCenarioAtivo && ruasLista.length > 0 && (
                                <>
                                  <button
                                    onClick={() =>
                                      setShowListaLogradouros((p) => !p)
                                    }
                                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[10px] font-bold"
                                    style={{
                                      backgroundColor: PANEL_CARD_BG,
                                      color: C.primary,
                                      border: `1px solid ${C.border}`,
                                    }}
                                  >
                                    <span>
                                      Ruas Atingidas ({ruasLista.length})
                                    </span>
                                    <span style={{ fontSize: 9 }}>
                                      {showListaLogradouros ? "▲" : "▼"}
                                    </span>
                                  </button>
                                  {showListaLogradouros && (
                                    <div
                                      className="flex max-h-52 flex-col gap-0.5 overflow-y-auto rounded-lg p-1.5"
                                      style={{
                                        backgroundColor: PANEL_CARD_BG,
                                        border: `1px solid ${C.border}`,
                                      }}
                                    >
                                      {ruasLista.map((label, i) => (
                                        <span
                                          key={i}
                                          className="rounded px-1.5 py-0.5 text-[10px]"
                                          style={{ color: C.muted }}
                                          title={label}
                                        >
                                          {label}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                            {s.segmentos_total > 0 && (
                              <ChartCard
                                titulo={
                                  <>
                                    Cobertura de Serviços{" "}
                                    <span className="text-[9px] font-normal text-white/70 normal-case">
                                      — de {compactoBr(s.segmentos_total, 0)}{" "}
                                      segmentos
                                    </span>
                                  </>
                                }
                              >
                                <div className="flex flex-col gap-2">
                                  <BarServico
                                    label="Drenagem"
                                    value={
                                      isCenarioAtivo
                                        ? s.drenagem_atingidos
                                        : s.drenagem_total
                                    }
                                    total={
                                      isCenarioAtivo
                                        ? s.drenagem_total
                                        : s.segmentos_total
                                    }
                                    cor={INFRA_COLORS["Logradouros"]}
                                  />
                                  <BarServico
                                    label="Iluminação"
                                    value={
                                      isCenarioAtivo
                                        ? s.iluminacao_atingidos
                                        : s.iluminacao_total
                                    }
                                    total={
                                      isCenarioAtivo
                                        ? s.iluminacao_total
                                        : s.segmentos_total
                                    }
                                    cor={INFRA_COLORS["Logradouros"]}
                                  />
                                </div>
                              </ChartCard>
                            )}
                          </div>
                        </div>
                      )
                    })()}

                    {/* ── Quadras ── */}
                    {(() => {
                      const s = infraStats["Quadras"]
                      if (!s) return null
                      return (
                        <div>
                          <h3
                            className="mb-2 flex items-center gap-1.5 pb-1 text-[11px] font-black tracking-wider uppercase"
                            style={{
                              color: INFRA_COLORS["Quadras"],
                              borderBottom: `1px solid ${C.border}`,
                            }}
                          >
                            <span
                              className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{
                                backgroundColor: INFRA_COLORS["Quadras"],
                              }}
                            />
                            Quadras
                            {!infraAtivas.includes("Quadras") && (
                              <span
                                className="ml-auto text-[9px] font-normal normal-case"
                                style={{ color: C.muted }}
                              >
                                oculto no mapa
                              </span>
                            )}
                          </h3>
                          <div className="flex flex-col gap-2">
                            <KPIRow
                              isLoading={isLoading}
                              titulo="Quadras"
                              cor={INFRA_COLORS["Quadras"]}
                              valor={compactoBr(
                                isCenarioAtivo ? s.atingidas : s.total,
                                0
                              )}
                              sub={isCenarioAtivo ? "Atingidas" : "Total"}
                              delta={
                                isCenarioAtivo
                                  ? `de ${compactoBr(s.total, 0)} (${calcPct(s.atingidas, s.total)})`
                                  : undefined
                              }
                            />
                          </div>
                        </div>
                      )
                    })()}

                    {/* ── Terrenos ── */}
                    {(() => {
                      const s = infraStats["Terrenos"]
                      if (!s) return null
                      const cor = INFRA_COLORS["Terrenos"]
                      const pct =
                        s.total > 0
                          ? Math.round((s.atingidos / s.total) * 100)
                          : 0
                      const pieData = [
                        { name: "Atingidos", value: s.atingidos },
                        {
                          name: "Não Atingidos",
                          value: Math.max(0, s.total - s.atingidos),
                        },
                      ]
                      const items = [
                        {
                          label: "Água",
                          val: isCenarioAtivo ? s.agua.atingidos : s.agua.total,
                          tot: isCenarioAtivo ? s.agua.total : s.total,
                        },
                        {
                          label: "Coleta de Lixo",
                          val: isCenarioAtivo ? s.lixo.atingidos : s.lixo.total,
                          tot: isCenarioAtivo ? s.lixo.total : s.total,
                        },
                        {
                          label: "Esgoto Pluvial",
                          val: isCenarioAtivo
                            ? s.esgoto_pluvial.atingidos
                            : s.esgoto_pluvial.total,
                          tot: isCenarioAtivo
                            ? s.esgoto_pluvial.total
                            : s.total,
                        },
                        {
                          label: "Esgoto Cloacal",
                          val: isCenarioAtivo
                            ? s.esgoto_cloacal.atingidos
                            : s.esgoto_cloacal.total,
                          tot: isCenarioAtivo
                            ? s.esgoto_cloacal.total
                            : s.total,
                        },
                        {
                          label: "Fossa Séptica",
                          val: isCenarioAtivo
                            ? s.fossa.atingidos
                            : s.fossa.total,
                          tot: isCenarioAtivo ? s.fossa.total : s.total,
                        },
                        {
                          label: "Condomínios",
                          val: isCenarioAtivo
                            ? s.condominio.atingidos
                            : s.condominio.total,
                          tot: isCenarioAtivo ? s.condominio.total : s.total,
                        },
                      ]
                      return (
                        <ChartCard
                          titulo="Terrenos"
                          extra={
                            !infraAtivas.includes("Terrenos") && (
                              <span className="shrink-0 text-[9px] font-normal text-white/70 normal-case">
                                oculto no mapa
                              </span>
                            )
                          }
                        >
                          <div className="flex flex-col gap-2">
                            {isCenarioAtivo && s.total > 0 && (
                              <div className="flex items-center justify-center py-1">
                                <DonutChart
                                  size={116}
                                  strokeWidth={20}
                                  cssSize="clamp(90px, 14vh, 130px)"
                                  data={[
                                    {
                                      value: pieData[0].value,
                                      color: cor,
                                      label: "Atingidos",
                                    },
                                    {
                                      value: pieData[1].value,
                                      color: `${cor}25`,
                                      label: "Não Atingidos",
                                    },
                                  ]}
                                  centerContent={
                                    <div className="flex flex-col items-center">
                                      <span
                                        className="text-lg leading-none font-black"
                                        style={{ color: cor }}
                                      >
                                        {compactoBr(s.atingidos, 0)}
                                      </span>
                                      <span
                                        className="text-[9px] font-medium"
                                        style={{ color: C.muted }}
                                      >
                                        {pct}% atingidos
                                      </span>
                                      <span
                                        className="text-[9px]"
                                        style={{ color: C.muted }}
                                      >
                                        de {compactoBr(s.total, 0)}
                                      </span>
                                    </div>
                                  }
                                />
                              </div>
                            )}
                            <h3
                              className="border-t pt-2 pb-1 text-[10px] font-bold tracking-wider uppercase"
                              style={{ color: cor, borderColor: C.border }}
                            >
                              Cobertura de Serviços{" "}
                              <span
                                className="text-[9px] font-normal normal-case"
                                style={{ color: C.muted }}
                              >
                                — de {compactoBr(s.total, 0)} terrenos
                              </span>
                            </h3>
                            <div className="flex flex-col gap-2">
                              {items.map(({ label, val, tot }) => (
                                <BarServico
                                  key={label}
                                  label={label}
                                  value={val}
                                  total={tot}
                                  cor={cor}
                                />
                              ))}
                            </div>
                          </div>
                        </ChartCard>
                      )
                    })()}
                  </div>
                )}
                <p
                  className="mt-3 border-t pt-2 text-[9px] italic"
                  style={{ color: C.muted, borderColor: C.border }}
                >
                  Fonte: Prefeitura Municipal de Rio Grande
                </p>
              </TabsContent>
            )}
          </Tabs>
        </div>
      )}

      {/* ── Botão abrir painel ────────────────────────────────────────── */}
      {!showPainelAnalise && (
        <button
          onClick={() => setShowPainelAnalise(true)}
          className="active-press hover-lift absolute left-4 z-20 flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black shadow-2xl focus-visible:outline-none"
          style={{ top: panelTop, ...glassStyle(0.6), color: C.primary }}
        >
          <PanelLeft size={12} strokeWidth={2.5} />
          Abrir Painel
        </button>
      )}

      {/* ── Modal Comparador de Cenários (Lado a Lado / Swipe Map) ── */}
      <CenariosComparatorModal
        isOpen={showComparador}
        onClose={() => setShowComparador(false)}
        cenarioInicialA={isCenarioAtivo ? cenario : undefined}
      />
    </div>
  )
}

// ─── Componentes auxiliares ───────────────────────────────────────────────────

function ChartCard({
  titulo,
  extra,
  children,
}: {
  titulo: React.ReactNode
  extra?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="mb-3 overflow-hidden rounded-lg">
      <div
        className="flex items-center justify-between gap-2 px-3 py-1.5"
        style={{ background: BRAND_GRADIENT }}
      >
        <span className="truncate text-[10px] font-black tracking-wider text-white uppercase">
          {titulo}
        </span>
        {extra}
      </div>
      <div className="p-3" style={{ backgroundColor: PANEL_CARD_BG }}>
        {children}
      </div>
    </div>
  )
}

function MiniStatCard({
  icon,
  cor,
  titulo,
  valor,
  sub,
  pct,
  isLoading,
  metricKey,
}: {
  icon: React.ReactNode
  cor: string
  titulo: string
  valor: string | number
  sub: string
  pct?: number
  isLoading?: boolean
  metricKey?: string
}) {
  const p = Math.max(0, Math.min(100, pct ?? 100))
  return (
    <div
      className="flex items-center gap-2 rounded-lg px-2 py-1.5"
      style={{ backgroundColor: PANEL_CARD_BG }}
    >
      <DonutChart
        size={34}
        strokeWidth={4.5}
        highlightOnHover={false}
        data={[
          { value: p, color: cor, label: "atingido" },
          { value: 100 - p, color: `${cor}22`, label: "resto" },
        ]}
        centerContent={<span style={{ color: cor }}>{icon}</span>}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-1">
          <span
            className="truncate text-[8.5px] leading-tight font-bold tracking-wider uppercase"
            style={{ color: C.muted }}
          >
            {titulo}
          </span>
          {metricKey && (
            <MetricInfoPopover
              metricKey={metricKey}
              corIcone={cor}
              iconSize={10}
            />
          )}
        </div>
        {isLoading ? (
          <Skeleton className="mt-0.5 h-4 w-16" />
        ) : (
          <span
            className="leading-tight font-black whitespace-nowrap"
            style={{ color: C.primary, fontSize: "clamp(14px, 1.9vh, 18px)" }}
          >
            {valor}
          </span>
        )}
        <span
          className="text-[8.5px] leading-tight whitespace-nowrap"
          style={{ color: C.muted }}
        >
          {sub}
        </span>
      </div>
    </div>
  )
}

/** Nome da camada ao passar o mouse (estilo Apple Tooltip); `aria-hidden`: o botão já tem nome acessível. */
function TipCamada({ texto }: { texto: string }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-full left-1/2 z-30 mt-1.5 hidden -translate-x-1/2 rounded-lg bg-slate-900/90 backdrop-blur-md border border-white/10 px-2.5 py-1 text-[11px] leading-none font-medium whitespace-nowrap text-white shadow-xl group-hover/tip:block"
    >
      {texto}
    </span>
  )
}

function KPIRow({
  titulo,
  valor,
  sub,
  delta,
  cor,
  isLoading,
}: {
  titulo: string
  valor: string | number
  sub: string
  delta?: string
  cor?: string
  isLoading?: boolean
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-white/60 shadow-xs transition-all duration-150">
      <div
        className="flex items-center gap-1.5 px-3 py-1"
        style={{ background: BRAND_GRADIENT }}
      >
        {cor && (
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: cor }}
          />
        )}
        <span className="truncate text-[9px] leading-none font-black tracking-wider text-white uppercase">
          {titulo}
        </span>
      </div>
      <div
        className="flex items-center justify-between gap-3 px-3 py-2"
        style={{ backgroundColor: PANEL_CARD_BG }}
      >
        <div className="flex min-w-0 flex-col">
          <span className="text-[10px] leading-none font-medium" style={{ color: C.muted }}>
            {sub}
          </span>
          {delta &&
            (isLoading ? (
              <Skeleton className="mt-1.5 h-4 w-16" />
            ) : (
              <span
                className="mt-1.5 inline-block w-fit rounded-full px-2 py-0.5 text-[9px] font-bold"
                style={{
                  backgroundColor: PANEL_CARD_BG,
                  border: `1px solid ${C.border}`,
                  color: C.primary,
                }}
              >
                {delta}
              </span>
            ))}
        </div>
        {isLoading ? (
          <Skeleton className="h-6 w-20 shrink-0" />
        ) : (
          <span
            className="shrink-0 leading-none font-black tabular-nums tracking-tight"
            style={{ color: C.primary, fontSize: PANEL_FLUID.fontValor }}
          >
            {valor}
          </span>
        )}
      </div>
    </div>
  )
}

function BarServico({
  label,
  value,
  total,
  cor,
}: {
  label: string
  value: number
  total: number
  cor: string
}) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10px]" style={{ color: C.muted }}>
          {label}
        </span>
        <span
          className="shrink-0 text-[10px] font-bold"
          style={{ color: C.primary }}
        >
          {value.toLocaleString("pt-BR")}{" "}
          <span className="font-normal" style={{ color: C.muted }}>
            ({pct}%)
          </span>
        </span>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full"
        style={{ backgroundColor: `${cor}25` }}
      >
        <div
          className="h-full rounded-full"
          style={{ width: `${pct}%`, backgroundColor: cor }}
        />
      </div>
    </div>
  )
}

function LegendItem({
  cor,
  label,
  area,
}: {
  cor: string
  label: string
  area?: boolean
}) {
  return (
    <div className="flex items-center gap-1.5">
      {area ? (
        <div
          className="h-2.5 w-3 shrink-0 rounded-sm border"
          style={{ borderColor: cor, backgroundColor: `${cor}30` }}
        />
      ) : (
        <div
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: cor }}
        />
      )}
      <span
        className="min-w-0 truncate text-[9px] leading-tight font-medium text-slate-700"
        title={label}
      >
        {label}
      </span>
    </div>
  )
}

function KPICard({
  titulo,
  valor,
  sub,
  delta,
  isLoading,
}: {
  titulo: string
  valor: string | number
  sub: string
  delta?: string
  isLoading?: boolean
}) {
  return (
    <Card className="hover-lift gap-0 overflow-hidden rounded-xl border border-white/60 bg-transparent p-0 shadow-xs transition-all duration-150">
      <div className="px-3 py-1.5" style={{ background: BRAND_GRADIENT }}>
        <CardTitle className="text-[10px] leading-tight font-black tracking-wider text-white uppercase">
          {titulo}
        </CardTitle>
      </div>
      <CardContent
        className="flex flex-col px-3 pt-2 pb-2.5"
        style={{ backgroundColor: PANEL_CARD_BG }}
      >
        {isLoading ? (
          <Skeleton className="mb-1 h-6 w-24" />
        ) : (
          <div
            className="leading-tight font-black tabular-nums tracking-tight"
            style={{ color: C.primary, fontSize: PANEL_FLUID.fontValor }}
          >
            {valor}
          </div>
        )}
        <div
          className="mt-0.5 mb-1 text-[10px] leading-none font-medium"
          style={{ color: C.muted }}
        >
          {sub}
        </div>
        {delta &&
          (isLoading ? (
            <Skeleton className="h-4 w-16" />
          ) : (
            <div
              className="inline-block w-fit rounded-full px-2 py-0.5 text-[10px] font-bold"
              style={{
                backgroundColor: PANEL_CARD_BG,
                border: `1px solid ${C.border}`,
                color: C.primary,
              }}
            >
              {delta}
            </div>
          ))}
      </CardContent>
    </Card>
  )
}
