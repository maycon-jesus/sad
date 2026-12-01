<script setup lang="ts">
const route = useRoute()

const grupos = [
  { titulo: 'Dados do empréstimo', campos: ['valor', 'duracao', 'finalidade', 'taxa_parcela'] },
  { titulo: 'Situação financeira', campos: ['conta_corrente', 'poupanca', 'historico', 'creditos_existentes', 'outros_parcelamentos', 'outros_devedores', 'patrimonio'] },
  { titulo: 'Perfil do solicitante', campos: ['idade', 'emprego', 'profissao', 'moradia', 'tempo_residencia', 'dependentes', 'telefone'] },
]
const attr = Object.fromEntries(MODELO.atributos.map(a => [a.key, a]))

const vazio = (): Entrada => Object.fromEntries(MODELO.atributos.map(a => [a.key, '']))
const form = reactive<Entrada>(vazio())
const metodo = ref<Metodo>('arvore')
const casoSel = ref<string>('')
const resultado = ref<Resultado | null>(null)
const erros = ref<string[]>([])
const carregando = ref(false)
const nomeCliente = ref('')

function carregarCaso(n: string | number) {
  const c = MODELO.casosManuais.find(c => String(c.caso) === String(n))
  if (!c) return
  Object.assign(form, c.valores)
  nomeCliente.value = `Caso de teste ${c.caso}`
  casoSel.value = String(c.caso)
  resultado.value = null
}
function limpar() {
  Object.assign(form, vazio())
  casoSel.value = ''
  nomeCliente.value = ''
  resultado.value = null
  erros.value = []
}
if (route.query.caso) carregarCaso(String(route.query.caso))
if (route.query.metodo === 'logistica' || route.query.metodo === 'arvore') metodo.value = route.query.metodo

async function analisar() {
  erros.value = validarEntrada(form)
  if (erros.value.length) return
  carregando.value = true
  try {
    resultado.value = await $fetch<Resultado>('/api/predict', { method: 'POST', body: { metodo: metodo.value, entrada: { ...form } } })
    await nextTick()
    document.getElementById('resultado')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  } catch (e: any) {
    erros.value = e?.data?.data?.erros ?? [e?.statusMessage ?? 'Erro ao consultar o modelo']
  } finally {
    carregando.value = false
  }
}
watch(metodo, () => { resultado.value = null })

const pct = (v: number) => (v * 100).toFixed(1) + '%'
const maxContrib = computed(() => Math.max(...(resultado.value?.fatores ?? []).map(f => Math.abs(f.contribuicao)), 0.01))
</script>

<template>
  <div>
    <div class="row" style="margin-bottom:1rem">
      <h1 style="margin:0">Nova análise de crédito</h1>
      <span class="spacer" />
      <label class="small muted" for="caso">Preencher com caso de teste:</label>
      <select id="caso" v-model="casoSel" class="input" style="width:auto" @change="carregarCaso(casoSel)">
        <option value="">— selecione —</option>
        <option v-for="c in MODELO.casosManuais" :key="c.caso" :value="String(c.caso)">Caso {{ c.caso }}</option>
      </select>
      <button class="btn ghost sm" type="button" @click="limpar">Limpar</button>
    </div>

    <form @submit.prevent="analisar">
      <section v-for="g in grupos" :key="g.titulo" class="card">
        <fieldset>
          <legend>{{ g.titulo }}</legend>
          <div class="form-grid">
            <div v-for="k in g.campos" :key="k" class="field">
              <label :for="k">{{ attr[k]!.label }}</label>
              <select v-if="attr[k]!.type === 'cat'" :id="k" v-model="form[k]">
                <option value="" disabled>Selecione…</option>
                <option v-for="(txt, code) in attr[k]!.options" :key="code" :value="code">{{ txt }}</option>
              </select>
              <template v-else>
                <input :id="k" v-model.number="form[k]" type="number" :min="attr[k]!.min" :max="attr[k]!.max" :step="attr[k]!.step" placeholder="Digite…">
                <span class="hint">Faixa observada na base: {{ attr[k]!.min }} a {{ attr[k]!.max }}</span>
              </template>
            </div>
          </div>
        </fieldset>
      </section>

      <section class="card">
        <fieldset>
          <legend>Método de classificação</legend>
          <div class="method">
            <label :class="{ on: metodo === 'arvore' }">
              <input v-model="metodo" type="radio" value="arvore" name="metodo">
              <span><strong>Árvore de Decisão</strong><small>Regras “se-então” aprendidas pelo algoritmo CART (Gini).</small></span>
            </label>
            <label :class="{ on: metodo === 'logistica' }">
              <input v-model="metodo" type="radio" value="logistica" name="metodo">
              <span><strong>Regressão Logística</strong><small>Combinação ponderada das variáveis com função sigmoide.</small></span>
            </label>
          </div>
        </fieldset>
        <div v-if="erros.length" class="notice" style="margin-top:1rem">
          <div v-for="e in erros" :key="e">{{ e }}</div>
        </div>
        <div class="row" style="margin-top:1rem">
          <button class="btn" type="submit" :disabled="carregando">{{ carregando ? 'Analisando…' : 'Analisar crédito' }}</button>
        </div>
      </section>
    </form>

    <section v-if="resultado" id="resultado" class="card">
      <div class="row" style="margin-bottom:.8rem">
        <h2 style="margin:0">Resultado{{ nomeCliente ? ` — ${nomeCliente}` : '' }}</h2>
        <span class="badge neutral">{{ resultado.metodo === 'arvore' ? 'Árvore de Decisão' : 'Regressão Logística' }}</span>
      </div>

      <div class="result" :class="resultado.classe ? 'bad' : 'good'">
        <div class="small muted">Classificação</div>
        <div class="verdict">{{ resultado.classe ? 'MAU PAGADOR — alto risco de inadimplência' : 'BOM PAGADOR — baixo risco de inadimplência' }}</div>
        <div>Recomendação: <strong>{{ resultado.classe ? 'negar o crédito ou exigir garantias adicionais' : 'aprovar o crédito' }}</strong></div>
        <div class="meter">
          <div class="pin" :style="{ left: resultado.probMau * 100 + '%' }"><b>P(mau) = {{ pct(resultado.probMau) }}</b></div>
          <div class="thr" :style="{ left: resultado.limiar * 100 + '%' }">limiar {{ resultado.limiar * 100 }}%</div>
        </div>
      </div>

      <div v-if="resultado.metodo === 'arvore'" style="margin-top:1.25rem">
        <h3>Por que? Caminho percorrido na árvore</h3>
        <ol class="steps">
          <li v-for="(s, i) in resultado.caminho" :key="i">
            {{ s.pergunta }} <strong>{{ s.resposta }}</strong>
          </li>
          <li>
            Folha alcançada: <strong>{{ resultado.classe ? 'Mau pagador' : 'Bom pagador' }}</strong>
            — no treino, {{ resultado.folha!.nBad }} de {{ resultado.folha!.n }} clientes deste grupo foram maus pagadores.
          </li>
        </ol>
        <p class="small muted" style="margin-top:.8rem">
          Regra: SE {{ resultado.caminho!.map(c => c.condicao).join(' E ') }} ENTÃO {{ resultado.classe ? 'mau pagador' : 'bom pagador' }}.
        </p>
        <div class="tree" style="margin-top:1rem">
          <ul><TreeView :node="MODELO.arvore.raiz" path="" :ativo="resultado.rota" /></ul>
        </div>
      </div>

      <div v-else style="margin-top:1.25rem">
        <h3>Por que? Contribuição de cada variável (log-odds)</h3>
        <p class="small muted">
          Barras vermelhas aumentam o risco; verdes diminuem. Logit z = {{ resultado.logit!.toFixed(3) }} →
          P(mau) = 1 / (1 + e<sup>−z</sup>) = {{ pct(resultado.probMau) }}.
        </p>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Variável</th><th>Valor informado</th><th style="width:38%">Efeito</th><th class="num">Contribuição</th></tr></thead>
            <tbody>
              <tr v-for="f in resultado.fatores" :key="f.attr">
                <td>{{ f.label }}</td>
                <td>{{ f.valor }}</td>
                <td>
                  <div class="bar"><div class="track">
                    <div class="mid" />
                    <div class="fill" :class="f.contribuicao >= 0 ? 'pos' : 'neg'" :style="{ width: Math.abs(f.contribuicao) / maxContrib * 50 + '%' }" />
                  </div></div>
                </td>
                <td class="num">{{ f.contribuicao >= 0 ? '+' : '' }}{{ f.contribuicao.toFixed(3) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  </div>
</template>
