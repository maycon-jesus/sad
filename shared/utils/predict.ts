import model from '../model.json'

export type Metodo = 'arvore' | 'logistica'
export type Entrada = Record<string, string | number>

export interface TreeNode {
  n: number
  nBad: number
  prob: number
  feature?: number
  threshold?: number
  gain?: number
  left?: TreeNode
  right?: TreeNode
}

export interface PassoArvore {
  pergunta: string
  resposta: string
  condicao: string
}

export interface Fator {
  attr: string
  label: string
  valor: string
  contribuicao: number
}

export interface Resultado {
  metodo: Metodo
  probMau: number
  classe: 0 | 1
  limiar: number
  caminho?: PassoArvore[]
  rota?: string
  folha?: { n: number, nBad: number }
  fatores?: Fator[]
  logit?: number
}

export const MODELO = model as unknown as {
  base: Record<string, any>
  atributos: { key: string, label: string, type: 'num' | 'cat', options?: Record<string, string>, min?: number, max?: number, step?: number }[]
  features: { name: string, label: string, attr: string, kind: 'num' | 'cat', code?: string }[]
  arvore: { params: Record<string, any>, raiz: TreeNode, importancia: { feature: string, label: string, valor: number }[], metricasTeste: Metricas }
  logistica: { params: Record<string, any>, intercepto: number, coef: number[], media: number[], desvio: number[], metricasTeste: Metricas }
  limiar: number
  pesosClasse: { bom: number, mau: number }
  casosManuais: { caso: number, idTeste: number, real: 0 | 1, valores: Entrada }[]
}

export interface Metricas {
  tp: number, fp: number, tn: number, fn: number
  accuracy: number, precision: number, recall: number, f1: number
}

const atributoPorKey = Object.fromEntries(MODELO.atributos.map(a => [a.key, a]))

export function descreverValor(attr: string, v: string | number): string {
  const a = atributoPorKey[attr]
  return a?.type === 'cat' ? (a.options?.[String(v)] ?? String(v)) : String(v)
}

export function validarEntrada(e: Entrada): string[] {
  const erros: string[] = []
  for (const a of MODELO.atributos) {
    const v = e[a.key]
    if (v === undefined || v === null || v === '') { erros.push(`Campo obrigatório: ${a.label}`); continue }
    if (a.type === 'num' && !Number.isFinite(Number(v))) erros.push(`Valor numérico inválido: ${a.label}`)
    if (a.type === 'cat' && !(String(v) in (a.options ?? {}))) erros.push(`Opção inválida: ${a.label}`)
  }
  return erros
}

export function codificar(e: Entrada): number[] {
  return MODELO.features.map(f => f.kind === 'num' ? Number(e[f.attr]) : (String(e[f.attr]) === f.code ? 1 : 0))
}

/** Descreve a regra de divisão de um nó da árvore em linguagem natural. */
export function descreverDivisao(feature: number, threshold: number, ladoEsquerdo: boolean): string {
  const f = MODELO.features[feature]!
  const a = atributoPorKey[f.attr]!
  if (f.kind === 'cat') {
    const cat = a.options?.[f.code!]
    return ladoEsquerdo ? `${a.label} ≠ "${cat}"` : `${a.label} = "${cat}"`
  }
  const t = Number.isInteger(threshold * 2) && threshold % 1 !== 0 ? threshold : Math.round(threshold * 100) / 100
  return ladoEsquerdo ? `${a.label} ≤ ${t}` : `${a.label} > ${t}`
}

export function preverArvore(e: Entrada): Resultado {
  const x = codificar(e)
  let node = MODELO.arvore.raiz
  const caminho: PassoArvore[] = []
  let rota = ''
  while (node.left && node.right) {
    const esquerda = x[node.feature!]! <= node.threshold!
    caminho.push({
      pergunta: descreverDivisao(node.feature!, node.threshold!, false) + '?',
      resposta: esquerda ? 'Não' : 'Sim',
      condicao: descreverDivisao(node.feature!, node.threshold!, esquerda),
    })
    rota += esquerda ? 'L' : 'R'
    node = esquerda ? node.left : node.right
  }
  return {
    metodo: 'arvore', probMau: node.prob, classe: node.prob >= MODELO.limiar ? 1 : 0, limiar: MODELO.limiar,
    caminho, rota, folha: { n: node.n, nBad: node.nBad },
  }
}

export function preverLogistica(e: Entrada): Resultado {
  const x = codificar(e)
  const m = MODELO.logistica
  let z = m.intercepto
  const porAttr: Record<string, number> = {}
  MODELO.features.forEach((f, j) => {
    const c = m.coef[j]! * (x[j]! - m.media[j]!) / m.desvio[j]!
    z += c
    porAttr[f.attr] = (porAttr[f.attr] ?? 0) + c
  })
  const p = 1 / (1 + Math.exp(-z))
  const fatores = MODELO.atributos.map(a => ({
    attr: a.key, label: a.label, valor: descreverValor(a.key, e[a.key]!), contribuicao: porAttr[a.key] ?? 0,
  })).sort((a, b) => Math.abs(b.contribuicao) - Math.abs(a.contribuicao))
  return { metodo: 'logistica', probMau: p, classe: p >= MODELO.limiar ? 1 : 0, limiar: MODELO.limiar, fatores, logit: z }
}

export function prever(metodo: Metodo, e: Entrada): Resultado {
  return metodo === 'arvore' ? preverArvore(e) : preverLogistica(e)
}

export function calcularMetricas(pares: { real: 0 | 1, previsto: 0 | 1 }[]): Metricas {
  let tp = 0, fp = 0, tn = 0, fn = 0
  for (const { real, previsto } of pares) {
    if (previsto === 1 && real === 1) tp++
    else if (previsto === 1 && real === 0) fp++
    else if (previsto === 0 && real === 0) tn++
    else fn++
  }
  const precision = tp + fp ? tp / (tp + fp) : 0
  const recall = tp + fn ? tp / (tp + fn) : 0
  const f1 = precision + recall ? 2 * precision * recall / (precision + recall) : 0
  return { tp, fp, tn, fn, accuracy: pares.length ? (tp + tn) / pares.length : 0, precision, recall, f1 }
}

/** Odds ratios da regressão logística (por categoria vs. referência; por 1 desvio-padrão nas numéricas). */
export function oddsRatios() {
  const m = MODELO.logistica
  return MODELO.features.map((f, j) => {
    const a = atributoPorKey[f.attr]!
    const referencia = f.kind === 'cat' ? MODELO.features.find(g => g.attr === f.attr)!.code === f.code : false
    return {
      attr: f.attr,
      atributo: a.label,
      termo: f.kind === 'cat' ? a.options![f.code!]! : `+1 desvio-padrão (${m.desvio[j]!.toFixed(1)})`,
      kind: f.kind,
      referencia,
      coef: m.coef[j]!,
      or: Math.exp(m.coef[j]!),
    }
  })
}
