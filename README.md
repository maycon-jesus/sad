# CrediSAD — Sistema de Apoio à Decisão para Risco de Crédito

Projeto final de **Sistemas de Apoio à Decisão 2026**. Classifica solicitantes de empréstimo como
**bom pagador** ou **mau pagador** (risco de inadimplência) e compara duas técnicas:

- **Árvore de Decisão** (CART, índice de Gini): regras "se-então"
- **Regressão Logística** (L2, gradiente descendente): coeficientes e *odds ratio*

As duas técnicas foram implementadas do zero em JavaScript (`scripts/train.mjs`), sem bibliotecas de ML.

## Base de dados
Statlog (German Credit Data), do UCI Machine Learning Repository
<https://archive.ics.uci.edu/dataset/144/statlog+german+credit+data>

1000 clientes (700 bons e 300 maus) com 20 atributos. Os atributos *sexo/estado civil* e
*trabalhador estrangeiro* foram excluídos por serem discriminatórios, então 18 atributos são usados.
O arquivo bruto está em `data/german.data`.

## Como executar
```bash
npm install
npm run train   # (opcional) treina de novo e gera shared/model.json
npm run dev     # http://localhost:3000
```
Produção: `npm run build && node .output/server/index.mjs`.

## Estrutura
| Caminho | Conteúdo |
|---|---|
| `scripts/train.mjs` | pré-processamento, divisão 70/30 estratificada, validação cruzada 5-fold, treino dos dois modelos, métricas e sorteio dos 12 casos de teste |
| `shared/model.json` | modelos treinados (árvore, coeficientes e métricas) |
| `shared/utils/predict.ts` | classificação e explicação (caminho na árvore / contribuições da logística) |
| `server/api/predict.post.ts` | `POST /api/predict { metodo: "arvore" \| "logistica", entrada }` |
| `app/pages/analise.vue` | formulário de análise e escolha do método |
| `app/pages/modelos.vue` | comparação: métricas, matrizes de confusão, árvore, regras e odds ratio |
| `app/pages/experimentos.vue` | registro manual dos 24 testes com VP/FP/VN/FN, precisão, recall e F-Score |

## Resultados no conjunto de teste (300 clientes, classe positiva = mau pagador)
| Métrica | Árvore | Logística |
|---|---|---|
| Acurácia | 63,0% | 70,3% |
| Precisão | 42,4% | 50,4% |
| Recall | 65,6% | 73,3% |
| F-Score | 51,5% | 59,7% |

## Roteiro dos testes manuais
1. Abra **Experimentos**. A página lista 12 casos do conjunto de teste (6 bons e 6 maus) com a classe real.
2. Em cada caso, clique em "abrir (árvore)" e depois em **Analisar crédito**. Tire o print e registre
   em Experimentos o resultado (Bom/Mau) e a P(mau) que aparece. Repita com "abrir (logística)".
   Você também pode digitar os valores à mão no formulário.
3. No fim, a página mostra VP, FP, VN, FN, precisão, recall e F-Score de cada método.
   Use "Imprimir" ou "Exportar CSV" para levar os dados ao relatório.

## Estrutura sugerida do relatório (PDF)
1. Objetivos do sistema e problema: o que ele classifica e com base em quais dados (ver página Início).
2. Prints do passo a passo: Início → formulário preenchido → escolha do método → resultado (árvore e logística) → Modelos → Experimentos.
3. Base de dados: German Credit Data, com o link acima.
4. Resultados dos 24 testes: tabela de Experimentos, matrizes de confusão e precisão/recall/F-Score de cada método, comparados com as métricas no conjunto de teste completo.
5. Link para o código-fonte (repositório GitHub).
