import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { analyzeNovel } from '../src/analysis/engine'
import { buildAnonymousDemo } from '../src/demo'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const outputDir = path.resolve(root, 'artifacts', 'evaluation')
const optionalInputPath = process.argv[2]
const runs = Number(process.argv[3] ?? 20)

const percentile = (values: number[], fraction: number) => {
  const sorted = [...values].sort((left, right) => left - right)
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)]
}

async function runCase(name: string, text: string, documentName: string) {
  const durations: number[] = []
  const fingerprints = new Set<string>()
  const failures: Array<{ run: number; error: string }> = []
  let summary: Record<string, number> = {}
  for (let index = 0; index < runs; index += 1) {
    const started = performance.now()
    try {
      const result = analyzeNovel(text, documentName)
      durations.push(performance.now() - started)
      summary = {
        chapterCount: result.chapterCount,
        nonWhitespaceChars: result.nonWhitespaceChars,
        comparisonPairs: result.comparisonPairs,
        characterCount: result.characterCount,
        findingCount: result.findings.length,
      }
      fingerprints.add(createHash('sha256').update(JSON.stringify({
        chapterCount: result.chapterCount,
        characterCount: result.characterCount,
        nonWhitespaceChars: result.nonWhitespaceChars,
        comparisonPairs: result.comparisonPairs,
        warnings: result.warnings,
        characters: result.characters,
        voices: result.voices,
        phrases: result.phrases,
        findings: result.findings,
      })).digest('hex'))
    } catch (error) {
      failures.push({ run: index + 1, error: error instanceof Error ? error.message : String(error) })
    }
  }
  return {
    name,
    runs,
    successfulRuns: durations.length,
    failures,
    p50Ms: durations.length ? percentile(durations, 0.5) : null,
    p95Ms: durations.length ? percentile(durations, 0.95) : null,
    minMs: durations.length ? Math.min(...durations) : null,
    maxMs: durations.length ? Math.max(...durations) : null,
    deterministicFingerprintCount: fingerprints.size,
    summary,
  }
}

if (!Number.isInteger(runs) || runs < 2 || runs > 100) {
  throw new Error('runs must be an integer between 2 and 100')
}

const anonymousDemo = buildAnonymousDemo()
const inputs: Record<string, unknown> = {
  anonymousDemo: {
    generated: true,
    bytes: Buffer.byteLength(anonymousDemo),
    sha256: createHash('sha256').update(anonymousDemo).digest('hex'),
  },
}
const cases = [await runCase('anonymous-demo-12-chapters', anonymousDemo, 'anonymous-demo.txt')]

if (optionalInputPath) {
  const custom = await readFile(optionalInputPath, 'utf8')
  inputs.optionalPrivateInput = {
    fileName: path.basename(optionalInputPath),
    bytes: Buffer.byteLength(custom),
    sha256: createHash('sha256').update(custom).digest('hex'),
  }
  cases.push(await runCase('optional-private-input', custom, path.basename(optionalInputPath)))
}

const report = {
  generatedAt: new Date().toISOString(),
  method: `${runs} cold in-process synchronous runs per input; P50/P95 use nearest-rank percentiles.`,
  environment: { platform: process.platform, arch: process.arch, node: process.version },
  inputs,
  cases,
  boundary: 'The bundled benchmark uses generated anonymous text. Optional private text is read locally and is never copied into the report.',
}
await mkdir(outputDir, { recursive: true })
await writeFile(path.join(outputDir, 'performance.json'), JSON.stringify(report, null, 2), 'utf8')
console.log(JSON.stringify(report, null, 2))
