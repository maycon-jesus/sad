<script setup lang="ts">
type Rotulo = 0 | 1 | null
interface Registro { arvore: Rotulo, logistica: Rotulo, pArvore: string, pLogistica: string }

const casos = MODELO.casosManuais
const CHAVE = 'credisad-experimentos-v1'
const registros = reactive<Record<number, Registro>>(
  Object.fromEntries(casos.map(c => [c.caso, { arvore: null, logistica: null, pArvore: '', pLogistica: '' }])),
)
onMounted(() => {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) ?? '{}')
    for (const c of casos) if (salvo[c.caso]) Object.assign(registros[c.caso]!, salvo[c.caso])
  } catch {}
  watch(registros, v => localStorage.setItem(CHAVE, JSON.stringify(v)), { deep: true })
})

function metricasDe(m: 'arvore' | 'logistica') {
  const pares = casos.filter(c => registros[c.caso]![m] !== null).map(c => ({ real: c.real, previsto: registros[c.caso]![m] as 0 | 1 }))
  return { n: pares.length, ...calcularMetricas(pares) }
}
const mA = computed(() => metricasDe('arvore'))
const mL = computed(() => metricasDe('logistica'))
const completos = computed(() => mA.value.n + mL.value.n)

function limpar() {
  if (!confirm('Apagar todos os resultados registrados?')) return
  for (const c of casos) Object.assign(registros[c.caso]!, { arvore: null, logistica: null, pArvore: '', pLogistica: '' })
}
const rot = (v: Rotulo) => v === null ? '—' : v ? 'Mau' : 'Bom'
function exportarCsv() {
  const linhas = [['caso', 'classe_real', 'arvore_previsto', 'arvore_p_mau', 'logistica_previsto', 'logistica_p_mau'].join(';')]
  for (const c of casos) {
    const r = registros[c.caso]!
    linhas.push([c.caso, rot(c.real), rot(r.arvore), r.pArvore, rot(r.logistica), r.pLogistica].join(';'))
  }
  const blob = new Blob(['﻿' + linhas.join('\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'experimentos-credisad.csv'
  a.click()
}
const pct = (v: number) => (v * 100).toFixed(1) + '%'
const resumo = (v: Entrada) =>
  `${descreverValor('finalidade', v.finalidade!)} · ${v.valor} DM · ${v.duracao} meses · ${v.idade} anos`
</script>

<template>
  <div>
    <div class="row">
      <h1 style="margin:0">Experimentos manuais (12 casos × 2 métodos)</h1>
      <span class="spacer" />
      <button class="btn ghost sm no-print" @click="exportarCsv">Exportar CSV</button>
      <button class="btn ghost sm no-print" onclick="window.print()">Imprimir</button>
      <button class="btn ghost sm no-print" @click="limpar">Limpar</button>
    </div>
    <p class="muted" style="margin-top:.6rem">
      Os 12 casos abaixo foram sorteados (semente fixa) do conjunto de <strong>teste</strong> — 6 bons e 6 maus pagadores — e não
      foram usados no treinamento. Para cada caso: abra-o na tela de análise, execute a classificação com cada método e
      <strong>registre aqui, manualmente, o resultado exibido</strong> pelo sistema. As métricas são recalculadas a cada registro.
    </p>

    <section class="card">
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Caso</th><th>Resumo</th><th>Classe real</th>
              <th>Árvore de Decisão</th><th>Regressão Logística</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in casos" :key="c.caso">
              <td><strong>{{ c.caso }}</strong></td>
              <td class="small">
                {{ resumo(c.valores) }}<br>
                <span class="no-print">
                  <NuxtLink :to="`/analise?caso=${c.caso}&metodo=arvore`" target="_blank">abrir (árvore)</NuxtLink> ·
                  <NuxtLink :to="`/analise?caso=${c.caso}&metodo=logistica`" target="_blank">abrir (logística)</NuxtLink>
                </span>
              </td>
              <td><span class="badge" :class="c.real ? 'bad' : 'good'">{{ c.real ? 'Mau pagador' : 'Bom pagador' }}</span></td>
              <td v-for="m in (['arvore', 'logistica'] as const)" :key="m">
                <div class="row" style="gap:.4rem">
                  <div class="seg">
                    <button type="button" class="good" :class="{ on: registros[c.caso]![m] === 0 }" @click="registros[c.caso]![m] = 0">Bom</button>
                    <button type="button" class="bad" :class="{ on: registros[c.caso]![m] === 1 }" @click="registros[c.caso]![m] = 1">Mau</button>
                  </div>
                  <input
                    v-model="registros[c.caso]![m === 'arvore' ? 'pArvore' : 'pLogistica']"
                    class="input" style="width:80px;padding:.25rem .4rem;font-size:.8rem;border:1px solid #c8d0dc;border-radius:6px"
                    placeholder="P(mau) %" aria-label="Probabilidade exibida"
                  >
                  <span v-if="registros[c.caso]![m] !== null" :title="registros[c.caso]![m] === c.real ? 'Acerto' : 'Erro'">
                    {{ registros[c.caso]![m] === c.real ? '✅' : '❌' }}
                    <small class="muted">{{ registros[c.caso]![m] === 1 ? (c.real ? 'VP' : 'FP') : (c.real ? 'FN' : 'VN') }}</small>
                  </span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="small muted" style="margin:.6rem 0 0">Testes registrados: {{ completos }} de 24.</p>
    </section>

    <div class="grid grid-2">
      <section class="card">
        <ConfusionMatrix :m="mA" titulo="Árvore de Decisão" />
        <p class="small muted">{{ mA.n }} de 12 casos registrados</p>
      </section>
      <section class="card">
        <ConfusionMatrix :m="mL" titulo="Regressão Logística" />
        <p class="small muted">{{ mL.n }} de 12 casos registrados</p>
      </section>
    </div>

    <section class="card">
      <h2>Resultados comparativos (classe positiva = mau pagador)</h2>
      <table>
        <thead>
          <tr><th>Método</th><th class="num">VP</th><th class="num">FP</th><th class="num">VN</th><th class="num">FN</th><th class="num">Acurácia</th><th class="num">Precisão</th><th class="num">Recall</th><th class="num">F-Score</th></tr>
        </thead>
        <tbody>
          <tr v-for="[nome, m] in ([['Árvore de Decisão', mA], ['Regressão Logística', mL]] as const)" :key="nome">
            <td><strong>{{ nome }}</strong></td>
            <td class="num">{{ m.tp }}</td><td class="num">{{ m.fp }}</td><td class="num">{{ m.tn }}</td><td class="num">{{ m.fn }}</td>
            <td class="num">{{ pct(m.accuracy) }}</td><td class="num">{{ pct(m.precision) }}</td>
            <td class="num">{{ pct(m.recall) }}</td><td class="num"><strong>{{ pct(m.f1) }}</strong></td>
          </tr>
        </tbody>
      </table>
      <p class="small muted" style="margin-top:.6rem">
        Precisão = VP / (VP + FP) · Recall = VP / (VP + FN) · F-Score = 2 · Precisão · Recall / (Precisão + Recall)
      </p>
    </section>
  </div>
</template>
