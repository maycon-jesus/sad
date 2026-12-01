<template>
  <div>
    <header class="topbar">
      <div class="inner">
        <NuxtLink to="/" class="logo">CrediSAD<span>Apoio à decisão de crédito</span></NuxtLink>
        <nav class="nav">
          <NuxtLink to="/">Início</NuxtLink>
          <NuxtLink to="/analise">Nova análise</NuxtLink>
          <NuxtLink to="/modelos">Modelos</NuxtLink>
          <NuxtLink to="/experimentos">Experimentos</NuxtLink>
        </nav>
      </div>
    </header>
    <main><slot /></main>
    <footer>Sistemas de Apoio à Decisão 2026 · Base: Statlog German Credit Data (UCI)</footer>
  </div>
</template>
