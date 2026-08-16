import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { analyzeNovel } from '../src/analysis/engine'
import { buildAnonymousDemo } from '../src/demo'
import { analysisToCsv, analysisToHtml, analysisToJson } from '../src/exporters'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const outputDir = path.resolve(root, 'artifacts', 'exports')
await mkdir(outputDir, { recursive: true })

const source = buildAnonymousDemo()
const result = analyzeNovel(source, '匿名演示样本.txt')
if (result.findings[0]) {
  result.findings[0].status = 'resolved'
  result.findings[0].reviewerNote = '导出复读自动验证：状态与备注应保留。'
}

const targets = {
  json: path.join(outputDir, 'anonymous-demo-report.json'),
  csv: path.join(outputDir, 'anonymous-demo-findings.csv'),
  html: path.join(outputDir, 'anonymous-demo-report.html'),
}
await writeFile(targets.json, analysisToJson(result), 'utf8')
await writeFile(targets.csv, analysisToCsv(result), 'utf8')
await writeFile(targets.html, analysisToHtml(result), 'utf8')

const rawJson = await readFile(targets.json, 'utf8')
const json = JSON.parse(rawJson)
const csv = await readFile(targets.csv, 'utf8')
const html = await readFile(targets.html, 'utf8')
const checks = {
  jsonSchema: json.schemaVersion === '1.0',
  jsonFindingCount: json.findings.length === result.findings.length,
  jsonReviewStatus: json.findings[0]?.status === result.findings[0]?.status,
  jsonReviewNote: json.findings[0]?.reviewerNote === result.findings[0]?.reviewerNote,
  csvRowCount: csv.split(/\r?\n/).length === result.findings.length + 1,
  csvHasStatusColumn: csv.includes('status'),
  htmlStandalone: html.startsWith('<!doctype html>') && html.includes('</html>'),
  htmlHasTitle: html.includes('一致性检查报告'),
  sourceNotCopied: !rawJson.includes(source) && !csv.includes(source) && !html.includes(source),
}
const reread = {
  generatedAt: new Date().toISOString(),
  source: { kind: 'generated anonymous demo', chapterCount: result.chapterCount },
  targets,
  checks,
  passed: Object.values(checks).every(Boolean),
  boundary: 'Checks validate syntactic reread, row counts, review-state persistence and absence of the complete source string.',
}
await writeFile(path.join(outputDir, 'export_reread.json'), JSON.stringify(reread, null, 2), 'utf8')
if (!reread.passed) throw new Error(`Export verification failed: ${JSON.stringify(checks)}`)
console.log(JSON.stringify(reread, null, 2))
