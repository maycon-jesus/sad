// POST /api/predict  { metodo: 'arvore' | 'logistica', entrada: { ... } }
export default defineEventHandler(async (event) => {
  const body = await readBody<{ metodo?: string, entrada?: Entrada }>(event)
  const metodo = body?.metodo
  if (metodo !== 'arvore' && metodo !== 'logistica')
    throw createError({ statusCode: 400, statusMessage: 'Método inválido: use "arvore" ou "logistica".' })
  const entrada = body?.entrada ?? {}
  const erros = validarEntrada(entrada)
  if (erros.length) throw createError({ statusCode: 400, statusMessage: 'Entrada inválida', data: { erros } })
  return prever(metodo, entrada)
})
