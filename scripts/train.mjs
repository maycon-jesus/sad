// Treinamento dos modelos (Árvore de Decisão CART e Regressão Logística)
// sobre a base German Credit Data (Statlog) - UCI Machine Learning Repository.
//
// Uso: node scripts/train.mjs
// Saída: shared/model.json (consumido pela aplicação Nuxt)

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SEED = 42

// ---------------------------------------------------------------------------
// Definição dos atributos (ordem do arquivo german.data)
// ---------------------------------------------------------------------------
const ATTRS = [
  { key: 'conta_corrente', label: 'Saldo da conta corrente', type: 'cat', options: {
    A11: 'Negativo (< 0 DM)', A12: 'Entre 0 e 200 DM', A13: '≥ 200 DM / salário depositado', A14: 'Não possui conta corrente' } },
  { key: 'duracao', label: 'Duração do empréstimo (meses)', type: 'num', min: 4, max: 72, step: 1 },
  { key: 'historico', label: 'Histórico de crédito', type: 'cat', options: {
    A30: 'Nenhum crédito tomado / todos pagos', A31: 'Todos os créditos neste banco pagos', A32: 'Créditos atuais pagos em dia',
    A33: 'Atrasos no passado', A34: 'Conta crítica / créditos em outros bancos' } },
  { key: 'finalidade', label: 'Finalidade do empréstimo', type: 'cat', options: {
    A40: 'Carro novo', A41: 'Carro usado', A42: 'Móveis / equipamentos', A43: 'Rádio / TV', A44: 'Eletrodomésticos',
    A45: 'Reformas / reparos', A46: 'Educação', A48: 'Requalificação profissional', A49: 'Negócios', A410: 'Outros' } },
  { key: 'valor', label: 'Valor do crédito (DM)', type: 'num', min: 250, max: 20000, step: 1 },
  { key: 'poupanca', label: 'Poupança / investimentos', type: 'cat', options: {
    A61: '< 100 DM', A62: 'Entre 100 e 500 DM', A63: 'Entre 500 e 1000 DM', A64: '≥ 1000 DM', A65: 'Desconhecido / sem poupança' } },
  { key: 'emprego', label: 'Tempo no emprego atual', type: 'cat', options: {
    A71: 'Desempregado', A72: 'Menos de 1 ano', A73: 'Entre 1 e 4 anos', A74: 'Entre 4 e 7 anos', A75: '7 anos ou mais' } },
  { key: 'taxa_parcela', label: 'Parcela em % da renda disponível (1 a 4)', type: 'num', min: 1, max: 4, step: 1 },
  { key: 'sexo_estado_civil', label: 'Sexo / estado civil', type: 'cat', excluded: true, options: {
    A91: 'Homem divorciado/separado', A92: 'Mulher divorciada/separada/casada', A93: 'Homem solteiro', A94: 'Homem casado/viúvo', A95: 'Mulher solteira' } },
  { key: 'outros_devedores', label: 'Outros devedores / fiadores', type: 'cat', options: {
    A101: 'Nenhum', A102: 'Co-solicitante', A103: 'Fiador' } },
  { key: 'tempo_residencia', label: 'Tempo na residência atual (1 a 4)', type: 'num', min: 1, max: 4, step: 1 },
  { key: 'patrimonio', label: 'Patrimônio', type: 'cat', options: {
    A121: 'Imóvel', A122: 'Previdência / seguro de vida', A123: 'Carro ou outro bem', A124: 'Desconhecido / sem patrimônio' } },
  { key: 'idade', label: 'Idade (anos)', type: 'num', min: 18, max: 80, step: 1 },
  { key: 'outros_parcelamentos', label: 'Outros parcelamentos', type: 'cat', options: {
    A141: 'Em bancos', A142: 'Em lojas', A143: 'Nenhum' } },
  { key: 'moradia', label: 'Moradia', type: 'cat', options: {
    A151: 'Aluguel', A152: 'Própria', A153: 'Cedida (gratuita)' } },
  { key: 'creditos_existentes', label: 'Nº de créditos existentes neste banco', type: 'num', min: 1, max: 4, step: 1 },
  { key: 'profissao', label: 'Profissão', type: 'cat', options: {
    A171: 'Desempregado / não qualificado (não residente)', A172: 'Não qualificado (residente)',
    A173: 'Empregado qualificado / servidor', A174: 'Gerência / autônomo / alta qualificação' } },
  { key: 'dependentes', label: 'Nº de dependentes', type: 'num', min: 1, max: 2, step: 1 },
  { key: 'telefone', label: 'Telefone registrado', type: 'cat', options: { A191: 'Não', A192: 'Sim' } },
  { key: 'estrangeiro', label: 'Trabalhador estrangeiro', type: 'cat', excluded: true, options: { A201: 'Sim', A202: 'Não' } },
]
// Atributos sensíveis (sexo/estado civil e nacionalidade) são excluídos do
// treinamento para evitar discriminação (LGPD art. 6º, IX; Res. CMN 4.949).
const USED = ATTRS.filter(a => !a.excluded)

// ---------------------------------------------------------------------------
// Leitura da base
// ---------------------------------------------------------------------------
const raw = readFileSync(join(ROOT, 'data', 'german.data'), 'utf8').trim().split('\n')
const rows = raw.map((line) => {
  const p = line.trim().split(/\s+/)
  const rec = {}
  ATTRS.forEach((a, i) => { rec[a.key] = a.type === 'num' ? Number(p[i]) : p[i] })
  return { x: rec, y: p[20] === '2' ? 1 : 0 } // 1 = mau pagador (classe positiva)
})

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(SEED)
function shuffle(arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

// Divisão estratificada 70% treino / 30% teste
const idx = rows.map((_, i) => i)
const pos = shuffle(idx.filter(i => rows[i].y === 1))
const neg = shuffle(idx.filter(i => rows[i].y === 0))
const nPosTest = Math.round(pos.length * 0.3), nNegTest = Math.round(neg.length * 0.3)
const testIdx = new Set([...pos.slice(0, nPosTest), ...neg.slice(0, nNegTest)])
const train = rows.filter((_, i) => !testIdx.has(i))
const test = rows.filter((_, i) => testIdx.has(i)).map((r, k) => ({ ...r, id: k }))

// Pesos balanceados por classe (base possui 30% de maus pagadores)
const nTrain = train.length
const nPos = train.filter(r => r.y === 1).length
const classWeight = { 1: nTrain / (2 * nPos), 0: nTrain / (2 * (nTrain - nPos)) }

// ---------------------------------------------------------------------------
// One-hot encoding (compartilhado pelos dois modelos)
// ---------------------------------------------------------------------------
// Para a Regressão Logística a primeira categoria é a referência (drop-first),
// evitando colinearidade perfeita e permitindo interpretar odds ratios.
const features = [] // { name, label, attr, kind: 'num'|'cat', code }
for (const a of USED) {
  if (a.type === 'num') features.push({ name: a.key, label: a.label, attr: a.key, kind: 'num' })
  else for (const code of Object.keys(a.options)) features.push({ name: `${a.key}=${code}`, label: `${a.label} = ${a.options[code]}`, attr: a.key, kind: 'cat', code })
}
const encode = x => features.map(f => (f.kind === 'num' ? x[f.attr] : (x[f.attr] === f.code ? 1 : 0)))

const Xtr = train.map(r => encode(r.x)), ytr = train.map(r => r.y)
const Xte = test.map(r => encode(r.x)), yte = test.map(r => r.y)

// ---------------------------------------------------------------------------
// Árvore de Decisão (CART, índice de Gini, pesos de classe)
// ---------------------------------------------------------------------------
function buildTree(X, y, w, rowsIdx, depth, params, featIdx) {
  let wPos = 0, wTot = 0, nPosRaw = 0
  for (const i of rowsIdx) { wTot += w[i]; if (y[i] === 1) { wPos += w[i]; nPosRaw++ } }
  const node = { n: rowsIdx.length, nBad: nPosRaw, prob: wPos / wTot }
  const gini = 1 - (wPos / wTot) ** 2 - (1 - wPos / wTot) ** 2
  if (depth >= params.maxDepth || rowsIdx.length < 2 * params.minLeaf || gini === 0) return node

  let best = null
  for (const f of featIdx) {
    const sorted = rowsIdx.slice().sort((a, b) => X[a][f] - X[b][f])
    let lPos = 0, lTot = 0
    for (let k = 0; k < sorted.length - 1; k++) {
      const i = sorted[k]
      lTot += w[i]; if (y[i] === 1) lPos += w[i]
      const v = X[i][f], vNext = X[sorted[k + 1]][f]
      if (v === vNext) continue
      if (k + 1 < params.minLeaf || sorted.length - k - 1 < params.minLeaf) continue
      const rTot = wTot - lTot, rPos = wPos - lPos
      const gl = 1 - (lPos / lTot) ** 2 - (1 - lPos / lTot) ** 2
      const gr = 1 - (rPos / rTot) ** 2 - (1 - rPos / rTot) ** 2
      const imp = (lTot * gl + rTot * gr) / wTot
      if (!best || imp < best.imp) best = { f, thr: (v + vNext) / 2, imp }
    }
  }
  if (!best || gini - best.imp < 1e-7) return node
  const left = rowsIdx.filter(i => X[i][best.f] <= best.thr)
  const right = rowsIdx.filter(i => X[i][best.f] > best.thr)
  node.feature = best.f
  node.threshold = best.thr
  node.gain = (gini - best.imp) * wTot
  node.left = buildTree(X, y, w, left, depth + 1, params, featIdx)
  node.right = buildTree(X, y, w, right, depth + 1, params, featIdx)
  return node
}
function treeProb(node, xv) {
  while (node.left) node = xv[node.feature] <= node.threshold ? node.left : node.right
  return node.prob
}
function fitTree(X, y, params) {
  const w = y.map(v => classWeight[v])
  return buildTree(X, y, w, X.map((_, i) => i), 0, params, features.map((_, i) => i))
}

// ---------------------------------------------------------------------------
// Regressão Logística (gradiente descendente em lote, regularização L2)
// ---------------------------------------------------------------------------
function fitScaler(X) {
  const mean = features.map(() => 0), std = features.map(() => 1)
  features.forEach((f, j) => {
    if (f.kind !== 'num') return
    const col = X.map(r => r[j])
    const m = col.reduce((s, v) => s + v, 0) / col.length
    const sd = Math.sqrt(col.reduce((s, v) => s + (v - m) ** 2, 0) / col.length) || 1
    mean[j] = m; std[j] = sd
  })
  return { mean, std }
}
const sigmoid = z => 1 / (1 + Math.exp(-z))
function fitLogReg(X, y, { lambda, iters = 4000, lr = 0.2 }) {
  const scaler = fitScaler(X)
  // índices ativos: numéricos + todas as dummies exceto a categoria de referência
  const active = features.map((f, j) => (f.kind === 'num' || features.findIndex(g => g.attr === f.attr) !== j) ? j : -1).filter(j => j >= 0)
  const Z = X.map(r => active.map(j => (r[j] - scaler.mean[j]) / scaler.std[j]))
  const w = y.map(v => classWeight[v]); const W = w.reduce((s, v) => s + v, 0)
  let b = 0; const beta = active.map(() => 0)
  for (let it = 0; it < iters; it++) {
    const gB = active.map(() => 0); let g0 = 0
    for (let i = 0; i < Z.length; i++) {
      let z = b; for (let k = 0; k < beta.length; k++) z += beta[k] * Z[i][k]
      const err = (sigmoid(z) - y[i]) * w[i]
      g0 += err; for (let k = 0; k < beta.length; k++) gB[k] += err * Z[i][k]
    }
    b -= lr * g0 / W
    for (let k = 0; k < beta.length; k++) beta[k] -= lr * (gB[k] / W + lambda * beta[k])
  }
  const coef = features.map(() => 0)
  active.forEach((j, k) => { coef[j] = beta[k] })
  return { intercept: b, coef, mean: scaler.mean, std: scaler.std }
}
function lrProb(m, xv) {
  let z = m.intercept
  for (let j = 0; j < xv.length; j++) z += m.coef[j] * (xv[j] - m.mean[j]) / m.std[j]
  return sigmoid(z)
}

// ---------------------------------------------------------------------------
// Métricas
// ---------------------------------------------------------------------------
function metrics(yTrue, probs, thr = 0.5) {
  let tp = 0, fp = 0, tn = 0, fn = 0
  yTrue.forEach((t, i) => { const p = probs[i] >= thr ? 1 : 0; if (p && t) tp++; else if (p && !t) fp++; else if (!p && !t) tn++; else fn++ })
  const precision = tp / (tp + fp || 1), recall = tp / (tp + fn || 1)
  const f1 = (2 * precision * recall) / (precision + recall || 1)
  return { tp, fp, tn, fn, accuracy: (tp + tn) / yTrue.length, precision, recall, f1 }
}

// Validação cruzada (5 folds) no conjunto de treino para escolher hiperparâmetros
function cvScore(fit, predict) {
  const k = 5; const order = shuffle(Xtr.map((_, i) => i)); const scores = []
  for (let f = 0; f < k; f++) {
    const val = new Set(order.filter((_, i) => i % k === f))
    const tI = order.filter(i => !val.has(i)), vI = [...val]
    const m = fit(tI.map(i => Xtr[i]), tI.map(i => ytr[i]))
    scores.push(metrics(vI.map(i => ytr[i]), vI.map(i => predict(m, Xtr[i]))).f1)
  }
  return scores.reduce((s, v) => s + v, 0) / k
}

console.log(`Treino: ${train.length} (${nPos} maus) | Teste: ${test.length} (${nPosTest} maus)`)

let bestTree = null
for (const maxDepth of [3, 4, 5, 6]) for (const minLeaf of [10, 20, 40]) {
  const score = cvScore((X, y) => fitTree(X, y, { maxDepth, minLeaf }), treeProb)
  console.log(`  árvore depth=${maxDepth} minLeaf=${minLeaf} -> F1 CV=${score.toFixed(3)}`)
  if (!bestTree || score > bestTree.score) bestTree = { maxDepth, minLeaf, score }
}
let bestLr = null
for (const lambda of [0, 0.001, 0.01, 0.05]) {
  const score = cvScore((X, y) => fitLogReg(X, y, { lambda, iters: 1500 }), lrProb)
  console.log(`  logística lambda=${lambda} -> F1 CV=${score.toFixed(3)}`)
  if (!bestLr || score > bestLr.score) bestLr = { lambda, score }
}

const tree = fitTree(Xtr, ytr, bestTree)
const logreg = fitLogReg(Xtr, ytr, { lambda: bestLr.lambda })
const treeTest = metrics(yte, Xte.map(x => treeProb(tree, x)))
const lrTest = metrics(yte, Xte.map(x => lrProb(logreg, x)))
console.log('Árvore (teste):', treeTest)
console.log('Logística (teste):', lrTest)

// Importância das variáveis na árvore (redução de impureza acumulada)
const imp = features.map(() => 0)
;(function walk(n) { if (!n.left) return; imp[n.feature] += n.gain; walk(n.left); walk(n.right) })(tree)
const impTotal = imp.reduce((s, v) => s + v, 0)

// ---------------------------------------------------------------------------
// Seleção de 12 casos do conjunto de teste para os testes manuais
// (6 bons e 6 maus pagadores, sorteados com semente fixa)
// ---------------------------------------------------------------------------
const casesBad = shuffle(test.filter(r => r.y === 1)).slice(0, 6)
const casesGood = shuffle(test.filter(r => r.y === 0)).slice(0, 6)
const manualCases = shuffle([...casesBad, ...casesGood]).map((r, k) => ({
  caso: k + 1, idTeste: r.id, real: r.y, valores: Object.fromEntries(USED.map(a => [a.key, r.x[a.key]])),
}))

const round = (v, d = 6) => Math.round(v * 10 ** d) / 10 ** d
;(function rnd(n) { n.prob = round(n.prob); if (n.left) { n.threshold = round(n.threshold); n.gain = round(n.gain); rnd(n.left); rnd(n.right) } })(tree)

const out = {
  geradoEm: new Date().toISOString(),
  base: {
    nome: 'Statlog (German Credit Data)',
    fonte: 'UCI Machine Learning Repository',
    url: 'https://archive.ics.uci.edu/dataset/144/statlog+german+credit+data',
    total: rows.length, maus: rows.filter(r => r.y === 1).length, treino: train.length, teste: test.length,
    atributosExcluidos: ATTRS.filter(a => a.excluded).map(a => a.label),
  },
  atributos: USED.map(a => ({ key: a.key, label: a.label, type: a.type, options: a.options, min: a.min, max: a.max, step: a.step })),
  features: features.map(f => ({ name: f.name, label: f.label, attr: f.attr, kind: f.kind, code: f.code })),
  arvore: {
    params: { criterio: 'gini', profundidadeMax: bestTree.maxDepth, minAmostrasFolha: bestTree.minLeaf, f1CV: round(bestTree.score, 4) },
    raiz: tree,
    importancia: features.map((f, j) => ({ feature: f.name, label: f.label, valor: round(imp[j] / impTotal, 4) })).filter(v => v.valor > 0).sort((a, b) => b.valor - a.valor),
    metricasTeste: treeTest,
  },
  logistica: {
    params: { regularizacao: 'L2', lambda: bestLr.lambda, f1CV: round(bestLr.score, 4) },
    intercepto: round(logreg.intercept),
    coef: logreg.coef.map(v => round(v)), media: logreg.mean.map(v => round(v)), desvio: logreg.std.map(v => round(v)),
    metricasTeste: lrTest,
  },
  limiar: 0.5,
  pesosClasse: { bom: round(classWeight[0], 4), mau: round(classWeight[1], 4) },
  casosManuais: manualCases,
}
mkdirSync(join(ROOT, 'shared'), { recursive: true })
writeFileSync(join(ROOT, 'shared', 'model.json'), JSON.stringify(out, null, 1))
console.log('Modelo salvo em shared/model.json')
