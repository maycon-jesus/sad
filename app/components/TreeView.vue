<script setup lang="ts">
const props = defineProps<{ node: TreeNode, path?: string, ativo?: string, aresta?: string }>()
const p = computed(() => props.path ?? '')
const ativo = computed(() => props.ativo !== undefined && props.ativo.startsWith(p.value))
const folha = computed(() => !props.node.left)
const mau = computed(() => props.node.prob >= MODELO.limiar)
</script>

<template>
  <li>
    <span v-if="aresta" class="edge">{{ aresta }}</span>
    <div class="node" :class="[folha ? ['leaf', mau ? 'bad' : 'good'] : 'split', { active: ativo }]">
      <template v-if="!folha">
        <strong>{{ descreverDivisao(node.feature!, node.threshold!, false) }}?</strong>
      </template>
      <template v-else>
        <strong>{{ mau ? 'MAU PAGADOR' : 'BOM PAGADOR' }}</strong>
      </template>
      <div class="muted">n={{ node.n }} · maus={{ node.nBad }} · P(mau)={{ (node.prob * 100).toFixed(0) }}%</div>
    </div>
    <ul v-if="!folha">
      <TreeView :node="node.left!" :path="p + 'L'" :ativo="ativo ? props.ativo : undefined" aresta="Não" />
      <TreeView :node="node.right!" :path="p + 'R'" :ativo="ativo ? props.ativo : undefined" aresta="Sim" />
    </ul>
  </li>
</template>
