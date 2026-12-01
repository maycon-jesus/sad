<script setup lang="ts">
const b = MODELO.base
const t = MODELO.arvore.metricasTeste
const l = MODELO.logistica.metricasTeste
const pct = (v: number) => (v * 100).toFixed(1) + '%'
</script>

<template>
  <div>
    <section class="card">
      <h1>Sistema de Apoio à Decisão para Análise de Risco de Crédito</h1>
      <p>
        O <strong>CrediSAD</strong> auxilia analistas de crédito a decidir se um pedido de empréstimo deve ser aprovado.
        A partir dos dados financeiros e cadastrais do solicitante (saldo em conta, histórico de crédito, valor e duração
        do empréstimo, poupança, tempo de emprego, idade, patrimônio etc.), o sistema
        <strong>classifica o cliente como “bom pagador” ou “mau pagador” (risco de inadimplência)</strong> e explica o motivo da decisão.
      </p>
      <p>
        Duas técnicas de aprendizado supervisionado são empregadas e comparadas:
        <strong>Árvore de Decisão</strong> (regras “se-então”) e <strong>Regressão Logística</strong> (pesos / odds ratio).
        O usuário escolhe o método na tela de análise.
      </p>
      <div class="row">
        <NuxtLink to="/analise" class="btn">Iniciar nova análise →</NuxtLink>
        <NuxtLink to="/modelos" class="btn ghost">Comparar os modelos</NuxtLink>
      </div>
    </section>

    <div class="grid grid-2">
      <section class="card">
        <h2>Base de dados</h2>
        <p><strong>{{ b.nome }}</strong> — {{ b.fonte }}<br>
          <a :href="b.url" target="_blank" rel="noopener">{{ b.url }}</a></p>
        <div class="kpis">
          <div class="kpi"><div class="v">{{ b.total }}</div><div class="l">clientes</div></div>
          <div class="kpi"><div class="v">{{ b.maus }}</div><div class="l">maus pagadores</div></div>
          <div class="kpi"><div class="v">{{ b.treino }}</div><div class="l">treino (70%)</div></div>
          <div class="kpi"><div class="v">{{ b.teste }}</div><div class="l">teste (30%)</div></div>
        </div>
        <p class="small muted" style="margin-top:.8rem">
          Atributos usados: {{ MODELO.atributos.length }} (7 numéricos e {{ MODELO.atributos.length - 7 }} categóricos).
          Por questões éticas e legais (não discriminação), foram excluídos: {{ b.atributosExcluidos.join(' e ') }}.
        </p>
      </section>

      <section class="card">
        <h2>Desempenho no conjunto de teste</h2>
        <p class="small muted">Classe positiva = mau pagador. Avaliação nos {{ b.teste }} clientes não vistos no treino.</p>
        <table>
          <thead><tr><th>Métrica</th><th class="num">Árvore</th><th class="num">Logística</th></tr></thead>
          <tbody>
            <tr><td>Acurácia</td><td class="num">{{ pct(t.accuracy) }}</td><td class="num">{{ pct(l.accuracy) }}</td></tr>
            <tr><td>Precisão</td><td class="num">{{ pct(t.precision) }}</td><td class="num">{{ pct(l.precision) }}</td></tr>
            <tr><td>Recall</td><td class="num">{{ pct(t.recall) }}</td><td class="num">{{ pct(l.recall) }}</td></tr>
            <tr><td>F-Score</td><td class="num">{{ pct(t.f1) }}</td><td class="num">{{ pct(l.f1) }}</td></tr>
          </tbody>
        </table>
      </section>
    </div>

    <section class="card">
      <h2>Como usar</h2>
      <ol class="steps">
        <li><strong>Nova análise:</strong> preencha os dados do solicitante (ou carregue um dos casos de teste).</li>
        <li><strong>Escolha o método:</strong> Árvore de Decisão ou Regressão Logística.</li>
        <li><strong>Clique em “Analisar crédito”:</strong> o sistema mostra a classificação, a probabilidade de inadimplência e a justificativa (caminho na árvore ou fatores da regressão).</li>
        <li><strong>Experimentos:</strong> registre manualmente o resultado de cada um dos 12 casos com cada método; o sistema calcula VP, FP, VN, FN, precisão, recall e F-Score.</li>
      </ol>
    </section>
  </div>
</template>
