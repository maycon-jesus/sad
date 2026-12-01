<script setup lang="ts">
defineProps<{ m: Metricas, titulo?: string }>()
</script>

<template>
  <div>
    <h3 v-if="titulo">{{ titulo }}</h3>
    <table class="cm">
      <tr><th /><th>Previsto: Mau</th><th>Previsto: Bom</th></tr>
      <tr>
        <th>Real: Mau</th>
        <td class="cell ok">{{ m.tp }}<small>VP</small></td>
        <td class="cell err">{{ m.fn }}<small>FN</small></td>
      </tr>
      <tr>
        <th>Real: Bom</th>
        <td class="cell err">{{ m.fp }}<small>FP</small></td>
        <td class="cell ok">{{ m.tn }}<small>VN</small></td>
      </tr>
    </table>
  </div>
</template>
