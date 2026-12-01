<script setup lang="ts">
const A = MODELO.arvore
const L = MODELO.logistica
const pct = (v: number) => (v * 100).toFixed(1) + '%'

// Regras se-então extraídas das folhas da árvore
const regras: { conds: string[], node: TreeNode }[] = []
;(function walk(n: TreeNode, conds: string[]) {
  if (!n.left || !n.right) { regras.push({ conds, node: n }); return }
  walk(n.left, [...conds, descreverDivisao(n.feature!, n.threshold!, true)])
  walk(n.right, [...conds, descreverDivisao(n.feature!, n.threshold!, false)])
})(A.raiz, [])

const ors = oddsRatios()
const ordenacao = ref<'atributo' | 'efeito'>('efeito')
const orsVisiveis = computed(() => {
  const lista = ors.filter(o => !o.referencia)
  return ordenacao.value === 'efeito' ? [...lista].sort((a, b) => Math.abs(b.coef) - Math.abs(a.coef)) : lista
})
const referencias = ors.filter(o => o.referencia)
const linhas: { k: keyof Metricas, l: string, fmt: (v: number) => string }[] = [
  { k: 'accuracy', l: 'Acurácia', fmt: pct },
  { k: 'precision', l: 'Precisão', fmt: pct },
  { k: 'recall', l: 'Recall (sensibilidade)', fmt: pct },
  { k: 'f1', l: 'F-Score', fmt: pct },
]
</script>

<template>
  <div>
    <h1>Comparação dos modelos</h1>
    <p class="muted">
      Ambos os modelos foram treinados com {{ MODELO.base.treino }} clientes (70%) e avaliados em {{ MODELO.base.teste }} clientes (30%)
      separados de forma estratificada. Como a base é desbalanceada (30% de maus pagadores), foram usados pesos de classe
      balanceados (bom = {{ MODELO.pesosClasse.bom }}, mau = {{ MODELO.pesosClasse.mau }}). Hiperparâmetros escolhidos por
      validação cruzada (5 folds) maximizando o F-Score.
    </p>

    <div class="grid grid-2">
      <section class="card">
        <h2>Métricas no conjunto de teste</h2>
        <table>
          <thead><tr><th>Métrica</th><th class="num">Árvore de Decisão</th><th class="num">Regressão Logística</th></tr></thead>
          <tbody>
            <tr v-for="r in linhas" :key="r.k">
              <td>{{ r.l }}</td>
              <td class="num" :style="{ fontWeight: (A.metricasTeste[r.k] as number) > (L.metricasTeste[r.k] as number) ? 700 : 400 }">{{ r.fmt(A.metricasTeste[r.k] as number) }}</td>
              <td class="num" :style="{ fontWeight: (L.metricasTeste[r.k] as number) > (A.metricasTeste[r.k] as number) ? 700 : 400 }">{{ r.fmt(L.metricasTeste[r.k] as number) }}</td>
            </tr>
          </tbody>
        </table>
        <h3 style="margin-top:1rem">Hiperparâmetros</h3>
        <p class="small">
          <strong>Árvore:</strong> critério Gini, profundidade máx. {{ A.params.profundidadeMax }}, mín. {{ A.params.minAmostrasFolha }} amostras por folha.<br>
          <strong>Logística:</strong> regularização L2 (λ = {{ L.params.lambda }}), variáveis numéricas padronizadas (z-score), categóricas em one-hot com categoria de referência.
        </p>
      </section>
      <section class="card">
        <h2>Matrizes de confusão (teste)</h2>
        <div class="grid grid-2">
          <ConfusionMatrix :m="A.metricasTeste" titulo="Árvore de Decisão" />
          <ConfusionMatrix :m="L.metricasTeste" titulo="Regressão Logística" />
        </div>
      </section>
    </div>

    <section class="card">
      <h2>Árvore de Decisão</h2>
      <p class="small muted">Cada nó mostra a pergunta; “Sim” segue para a direita e “Não” para a esquerda. P(mau) é a proporção ponderada pelos pesos de classe.</p>
      <div class="tree"><ul><TreeView :node="A.raiz" path="" /></ul></div>

      <div class="grid grid-2" style="margin-top:1.25rem">
        <div>
          <h3>Regras “se-então”</h3>
          <ol class="small" style="padding-left:1.2rem">
            <li v-for="(r, i) in regras" :key="i" style="margin-bottom:.5rem">
              <strong>SE</strong> {{ r.conds.join(' E ') }}
              <strong>ENTÃO</strong>
              <span class="badge" :class="r.node.prob >= MODELO.limiar ? 'bad' : 'good'">{{ r.node.prob >= MODELO.limiar ? 'Mau pagador' : 'Bom pagador' }}</span>
              <span class="muted">({{ r.node.nBad }}/{{ r.node.n }} maus no treino)</span>
            </li>
          </ol>
        </div>
        <div>
          <h3>Importância das variáveis (redução de Gini)</h3>
          <table>
            <tbody>
              <tr v-for="v in A.importancia" :key="v.feature">
                <td>{{ v.label }}</td>
                <td style="width:40%"><div class="bar"><div class="track"><div class="fill" style="left:0;background:var(--brand-2)" :style="{ width: v.valor * 100 + '%' }" /></div></div></td>
                <td class="num">{{ pct(v.valor) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="row">
        <h2 style="margin:0">Regressão Logística — coeficientes e odds ratio</h2>
        <span class="spacer" />
        <div class="seg no-print">
          <button :class="{ on: ordenacao === 'efeito' }" @click="ordenacao = 'efeito'">Ordenar por efeito</button>
          <button :class="{ on: ordenacao === 'atributo' }" @click="ordenacao = 'atributo'">Por atributo</button>
        </div>
      </div>
      <p class="small muted" style="margin-top:.5rem">
        Odds ratio (OR) = e<sup>β</sup>. OR &gt; 1 aumenta a chance de inadimplência; OR &lt; 1 reduz.
        Para variáveis categóricas, o OR compara a categoria com a de referência
        ({{ referencias.map(r => `${r.atributo}: ${r.termo}`).join('; ') }}).
        Para numéricas, refere-se ao aumento de 1 desvio-padrão. Intercepto β₀ = {{ L.intercepto.toFixed(3) }}.
      </p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Atributo</th><th>Termo</th><th class="num">β</th><th class="num">Odds ratio</th><th>Efeito no risco</th></tr></thead>
          <tbody>
            <tr v-for="o in orsVisiveis" :key="o.attr + o.termo">
              <td>{{ o.atributo }}</td>
              <td>{{ o.termo }}</td>
              <td class="num">{{ o.coef.toFixed(3) }}</td>
              <td class="num"><strong>{{ o.or.toFixed(2) }}</strong></td>
              <td>
                <span v-if="Math.abs(o.coef) < 0.05" class="badge neutral">desprezível</span>
                <span v-else-if="o.coef > 0" class="badge bad">↑ aumenta {{ ((o.or - 1) * 100).toFixed(0) }}%</span>
                <span v-else class="badge good">↓ reduz {{ ((1 - o.or) * 100).toFixed(0) }}%</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="card">
      <h2>Discussão</h2>
      <ul>
        <li><strong>Interpretabilidade:</strong> a árvore produz poucas regras legíveis, fáceis de explicar ao cliente e ao regulador; a regressão logística quantifica o efeito de <em>todas</em> as variáveis por meio dos odds ratios.</li>
        <li><strong>Desempenho:</strong> na base German Credit, a regressão logística obteve maior precisão, recall e F-Score — boa parte das relações (saldo em conta, duração, histórico) é aproximadamente monotônica/linear no log-odds, o que favorece o modelo linear.</li>
        <li><strong>Granularidade:</strong> a árvore atribui a mesma probabilidade a todos os clientes de uma folha; a logística gera um escore contínuo, útil para ordenar clientes e definir políticas de corte.</li>
        <li><strong>Custo do erro:</strong> conceder crédito a um mau pagador (falso negativo) é mais caro do que negar a um bom pagador; por isso foi priorizado o recall da classe “mau”, com pesos de classe balanceados.</li>
      </ul>
    </section>
  </div>
</template>
