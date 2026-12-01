// Gera relatorio.pdf a partir de relatorio.html usando o Firefox instalado.
// Uso: node relatorio/gerar-pdf.mjs   (requer o pacote "puppeteer" instalado)
import puppeteer from 'puppeteer'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'

const dir = dirname(fileURLToPath(import.meta.url))
const browser = await puppeteer.launch({
  browser: 'firefox',
  executablePath: process.env.FIREFOX ?? '/usr/bin/firefox',
  headless: true,
})
const page = await browser.newPage()
await page.goto(pathToFileURL(join(dir, 'relatorio.html')).href, { waitUntil: 'load' })
await page.pdf({
  path: join(dir, 'relatorio.pdf'),
  format: 'A4',
  printBackground: true,
  preferCSSPageSize: true,
  displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#666"><span class="pageNumber"></span></div>',
})
await browser.close()
console.log('PDF gerado em', join(dir, 'relatorio.pdf'))
