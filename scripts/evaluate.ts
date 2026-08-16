import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { predictBaseline } from '../src/analysis/baseline'
import type { LabeledCase } from '../src/analysis/types'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const mode = process.argv[2]
if (mode !== 'baseline' && mode !== 'improved') throw new Error('mode must be baseline or improved')

const datasetPath = path.resolve(root, 'tests/labeled-cases.json')
const cases = JSON.parse(await readFile(datasetPath, 'utf8')) as LabeledCase[]
const datasetHash = createHash('sha256').update(await readFile(datasetPath)).digest('hex')
const improved = mode === 'improved' ? await import('../src/analysis/engine') : null

type Counts = { tp: number; fp: number; fn: number; tn: number }
const emptyCounts = (): Counts => ({ tp: 0, fp: 0, fn: 0, tn: 0 })
const counts: Record<string, Counts> = { overall: emptyCounts(), duplicate: emptyCounts(), voice: emptyCounts(), conflict: emptyCounts() }
const predictions = cases.map((testCase) => {
  const predicted = mode === 'baseline' ? predictBaseline(testCase) : improved!.predictImproved(testCase)
  const bucket = predicted ? (testCase.label ? 'tp' : 'fp') : testCase.label ? 'fn' : 'tn'
  counts.overall[bucket] += 1
  counts[testCase.module][bucket] += 1
  return { ...testCase, predicted, outcome: bucket, passed: predicted === testCase.label }
})

const score = (value: Counts) => {
  const precision = value.tp + value.fp ? value.tp / (value.tp + value.fp) : 0
  const recall = value.tp + value.fn ? value.tp / (value.tp + value.fn) : 0
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0
  const sampleSize = value.tp + value.fp + value.fn + value.tn
  return { ...value, sampleSize, precision, recall, f1, accuracy: sampleSize ? (value.tp + value.tn) / sampleSize : 0 }
}

const report = {
  mode,
  generatedAt: new Date().toISOString(),
  datasetPath,
  datasetSha256: datasetHash,
  sampleSize: cases.length,
  tagCounts: Object.fromEntries(['positive', 'negative', 'boundary', 'failure'].map((tag) => [tag, cases.filter((item) => item.tags.includes(tag as never)).length])),
  metrics: Object.fromEntries(Object.entries(counts).map(([key, value]) => [key, score(value)])),
  failures: predictions.filter((item) => !item.passed),
  predictions,
  labelBoundary: 'Synthetic anonymous cases authored for internal engineering QA; no real creators or external annotators.',
}

const outputDir = path.resolve(root, 'artifacts', 'evaluation')
await mkdir(outputDir, { recursive: true })
await writeFile(path.join(outputDir, `${mode}.json`), JSON.stringify(report, null, 2), 'utf8')
console.log(JSON.stringify({ mode, sampleSize: cases.length, datasetSha256: datasetHash, metrics: report.metrics, failures: report.failures.map((item) => item.id) }, null, 2))
