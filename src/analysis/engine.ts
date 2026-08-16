import type {
  AnalysisResult,
  Chapter,
  CharacterStat,
  Finding,
  LabeledCase,
  PhraseStat,
  VoiceProfile,
} from './types'

const HAN_OR_ALNUM = /[^\p{Script=Han}A-Za-z0-9]/gu
const CHAPTER_HEADING = /^第\s*(\d{1,4})\s*章[\s　]*(.*)$/gm
const SPEAKER_BEFORE = /([\p{Script=Han}A-Za-z]{2,8})(?:说|问|答|道|喊|叫|开口|低声说|冷声说)[：，,]?\s*“([^”]{1,240})”/gu
const SPEAKER_AFTER = /“([^”]{1,240})”[，。！？…]*([\p{Script=Han}A-Za-z]{2,8})(?:说|问|答|道|喊|叫|开口)/gu
const FACT_PATTERN = /([\p{Script=Han}A-Za-z]{2,8})的(年龄|编号|生日|职位|身份|惯用手|发色)[是为：:]\s*([^，。！？\n]{1,20})/gu
const TEMPORAL_OR_UNCERTAIN = /(三年前|两年前|一年前|多年以前|此前|从前|当年|小时候|如今|现在|后来|任命后|升任后|梦里|梦中|据说|传闻|可能|也许|似乎|尚未核实|假如|如果)/
const BACK_REFERENCE = /(想起|原话|复述|还是那句|正如|曾说过|引用|口令|回声|照着.*说)/
const IGNORED_SPEAKERS = new Set(['他说', '她说', '有人', '对方', '两人', '众人'])
const COMMON_SHORT = new Set(['他点了点头', '她点了点头', '夜里起雾了', '不知道', '没关系'])
const TARGET_PHRASES = ['他忽然', '她忽然', '顿了顿', '停了停', '一点一点', '一寸一寸', '一层一层', '不是', '而是']
const NGRAM_STOP = new Set(['这个', '那个', '他们', '自己', '什么', '没有', '一个', '已经', '还是', '就是'])

export class AnalysisInputError extends Error {
  constructor(
    public readonly code: 'EMPTY' | 'NO_CHAPTERS' | 'TOO_LARGE',
    message: string,
  ) {
    super(message)
  }
}

export const normalize = (value: string) => value.replace(HAN_OR_ALNUM, '')
const hanOnly = (value: string) => [...value].filter((char) => /\p{Script=Han}/u.test(char)).join('')
const excerpt = (value: string, limit = 64) => {
  const compact = value.replace(/\s+/g, ' ').trim()
  return compact.length > limit ? `${compact.slice(0, limit)}…` : compact
}

export function parseChapters(text: string, allowSingleChapter = false): Chapter[] {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  if (!normalized.trim()) throw new AnalysisInputError('EMPTY', '文件为空，请选择包含正文的 UTF-8 TXT。')
  if (new Blob([normalized]).size > 5 * 1024 * 1024) throw new AnalysisInputError('TOO_LARGE', '文件超过 5MB 上限。')

  const matches = [...normalized.matchAll(CHAPTER_HEADING)]
  if (!matches.length) {
    if (!allowSingleChapter) throw new AnalysisInputError('NO_CHAPTERS', '未识别到“第N章”标题，可选择作为单章继续。')
    const paragraphs = normalized.split(/\n\s*\n|\n+/).map((item) => item.trim()).filter(Boolean)
    return [{ number: 1, title: '未命名单章', text: normalized.trim(), paragraphs }]
  }
  return matches.map((match, index) => {
    const start = (match.index ?? 0) + match[0].length
    const end = index + 1 < matches.length ? matches[index + 1].index ?? normalized.length : normalized.length
    const body = normalized.slice(start, end).trim()
    return {
      number: Number(match[1]),
      title: match[2].trim() || `第${match[1]}章`,
      text: body,
      paragraphs: body.split(/\n\s*\n|\n+/).map((item) => item.trim()).filter(Boolean),
    }
  })
}

function extractDialogues(chapters: Chapter[]): Map<string, Array<{ line: string; chapter: number }>> {
  const result = new Map<string, Array<{ line: string; chapter: number }>>()
  const add = (speaker: string, line: string, chapter: number) => {
    if (IGNORED_SPEAKERS.has(speaker) || speaker.length < 2) return
    const items = result.get(speaker) ?? []
    items.push({ line, chapter })
    result.set(speaker, items)
  }
  for (const chapter of chapters) {
    for (const match of chapter.text.matchAll(SPEAKER_BEFORE)) add(match[1], match[2], chapter.number)
    for (const match of chapter.text.matchAll(SPEAKER_AFTER)) add(match[2], match[1], chapter.number)
  }
  return result
}

function metadataNames(chapters: Chapter[]): string[] {
  const names = new Set<string>()
  for (const chapter of chapters) {
    for (const match of chapter.text.matchAll(/【人物[：:]([^】]+)】/gu)) {
      match[1].split(/[、，,\s]+/).filter(Boolean).forEach((name) => names.add(name))
    }
  }
  return [...names]
}

function voiceProfiles(dialogues: Map<string, Array<{ line: string; chapter: number }>>): VoiceProfile[] {
  return [...dialogues.entries()].map(([name, items]) => {
    let total = 0
    let short = 0
    let questions = 0
    let exclamations = 0
    const terms = new Map<string, number>()
    for (const item of items) {
      const compact = normalize(item.line)
      total += compact.length
      if (compact.length <= 10) short += 1
      if (/[？?]/.test(item.line)) questions += 1
      if (/[！!]/.test(item.line)) exclamations += 1
      const han = hanOnly(item.line)
      for (let index = 0; index <= han.length - 2; index += 1) {
        const term = han.slice(index, index + 2)
        if (!NGRAM_STOP.has(term)) terms.set(term, (terms.get(term) ?? 0) + 1)
      }
    }
    const signatureTerms = [...terms.entries()]
      .filter(([, count]) => count >= 2)
      .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0], 'zh-CN'))
      .slice(0, 4)
      .map(([term]) => term)
    return {
      name,
      dialogueCount: items.length,
      averageLength: items.length ? total / items.length : 0,
      shortRatio: items.length ? short / items.length : 0,
      questionRatio: items.length ? questions / items.length : 0,
      exclamationRatio: items.length ? exclamations / items.length : 0,
      signatureTerms,
    }
  }).sort((left, right) => right.dialogueCount - left.dialogueCount || left.name.localeCompare(right.name, 'zh-CN'))
}

function voiceDistance(left: VoiceProfile, right: VoiceProfile): number {
  const length = Math.min(Math.abs(left.averageLength - right.averageLength) / 30, 1)
  return (length + Math.abs(left.shortRatio - right.shortRatio) + Math.abs(left.questionRatio - right.questionRatio) + Math.abs(left.exclamationRatio - right.exclamationRatio)) / 4
}

function voiceFindings(profiles: VoiceProfile[]): Finding[] {
  const findings: Finding[] = []
  for (let leftIndex = 0; leftIndex < profiles.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < profiles.length; rightIndex += 1) {
      const left = profiles[leftIndex]
      const right = profiles[rightIndex]
      if (left.dialogueCount < 4 || right.dialogueCount < 4) continue
      const distance = voiceDistance(left, right)
      if (distance > 0.12) continue
      const confidence = Math.min(0.94, 0.66 + Math.min(left.dialogueCount, right.dialogueCount) / 100 + (0.12 - distance))
      findings.push({
        id: `voice-${left.name}-${right.name}`,
        category: 'voice',
        title: `${left.name} 与 ${right.name} 的声音轮廓接近`,
        detail: `平均句长、短句率、问句率和感叹率的归一化距离为 ${distance.toFixed(3)}。`,
        risk: distance < 0.07 && Math.min(left.dialogueCount, right.dialogueCount) >= 8 ? 'medium' : 'low',
        confidence,
        chapters: [],
        evidence: [
          { chapter: 0, excerpt: `${left.name}：${left.dialogueCount}条，均长${left.averageLength.toFixed(1)}，短句${Math.round(left.shortRatio * 100)}%` },
          { chapter: 0, excerpt: `${right.name}：${right.dialogueCount}条，均长${right.averageLength.toFixed(1)}，短句${Math.round(right.shortRatio * 100)}%` },
        ],
        status: 'pending',
        reviewerNote: '',
      })
    }
  }
  return findings
}

function grams(value: string, size = 6): Set<string> {
  const result = new Set<string>()
  for (let index = 0; index <= value.length - size; index += 1) result.add(value.slice(index, index + size))
  return result
}

function jaccard(left: Set<string>, right: Set<string>): number {
  if (!left.size || !right.size) return 0
  const smaller = left.size <= right.size ? left : right
  const larger = smaller === left ? right : left
  let intersection = 0
  smaller.forEach((value) => { if (larger.has(value)) intersection += 1 })
  return intersection / (left.size + right.size - intersection)
}

function duplicateFindings(chapters: Chapter[]): { findings: Finding[]; comparisonPairs: number } {
  const findings: Finding[] = []
  const exact = new Map<string, Array<{ chapter: number; paragraph: string }>>()
  const paragraphItems: Array<{ chapter: number; paragraph: string; normalized: string; grams: Set<string> }> = []
  for (const chapter of chapters) {
    for (const paragraph of chapter.paragraphs) {
      const normalized = normalize(paragraph)
      if (normalized.length < 16 || COMMON_SHORT.has(paragraph.trim()) || BACK_REFERENCE.test(paragraph)) continue
      const records = exact.get(normalized) ?? []
      records.push({ chapter: chapter.number, paragraph })
      exact.set(normalized, records)
      if (normalized.length >= 18) paragraphItems.push({ chapter: chapter.number, paragraph, normalized, grams: grams(normalized) })
    }
  }

  const seenPairs = new Set<string>()
  for (const records of exact.values()) {
    const chapterIds = [...new Set(records.map((record) => record.chapter))]
    if (chapterIds.length < 2) continue
    const first = records[0]
    const id = `duplicate-exact-${chapterIds.join('-')}-${normalize(first.paragraph).slice(0, 12)}`
    findings.push({
      id,
      category: 'duplicate',
      title: '跨章出现相同段落',
      detail: `归一化后完全相同，长度 ${normalize(first.paragraph).length} 字。`,
      risk: normalize(first.paragraph).length >= 36 ? 'high' : 'medium',
      confidence: 0.98,
      chapters: chapterIds,
      evidence: records.slice(0, 3).map((record) => ({ chapter: record.chapter, excerpt: excerpt(record.paragraph) })),
      status: 'pending',
      reviewerNote: '',
    })
    for (let i = 0; i < chapterIds.length; i += 1) for (let j = i + 1; j < chapterIds.length; j += 1) seenPairs.add(`${chapterIds[i]}:${chapterIds[j]}:${normalize(first.paragraph)}`)
  }

  // Inverted-index candidate generation avoids comparing every paragraph pair.
  const postings = new Map<string, number[]>()
  paragraphItems.forEach((item, index) => item.grams.forEach((gram) => {
    const values = postings.get(gram) ?? []
    if (values.length <= 24) values.push(index)
    postings.set(gram, values)
  }))
  const overlap = new Map<string, number>()
  postings.forEach((indices) => {
    if (indices.length > 24) return
    for (let left = 0; left < indices.length; left += 1) {
      for (let right = left + 1; right < indices.length; right += 1) {
        const a = paragraphItems[indices[left]]
        const b = paragraphItems[indices[right]]
        if (a.chapter === b.chapter) continue
        const key = `${Math.min(indices[left], indices[right])}:${Math.max(indices[left], indices[right])}`
        overlap.set(key, (overlap.get(key) ?? 0) + 1)
      }
    }
  })
  const candidates = [...overlap.entries()].filter(([, count]) => count >= 4)
  for (const [key] of candidates) {
    const [leftIndex, rightIndex] = key.split(':').map(Number)
    const left = paragraphItems[leftIndex]
    const right = paragraphItems[rightIndex]
    if (left.normalized === right.normalized) continue
    const score = jaccard(left.grams, right.grams)
    if (score < 0.22) continue
    const pairKey = `${Math.min(left.chapter, right.chapter)}:${Math.max(left.chapter, right.chapter)}:${left.normalized}`
    if (seenPairs.has(pairKey)) continue
    findings.push({
      id: `duplicate-near-${left.chapter}-${right.chapter}-${leftIndex}`,
      category: 'duplicate',
      title: '跨章段落高度相似',
      detail: `6 字 shingle Jaccard 为 ${(score * 100).toFixed(1)}%。`,
      risk: score >= 0.72 ? 'high' : 'medium',
      confidence: Math.min(0.94, 0.55 + score / 2),
      chapters: [left.chapter, right.chapter],
      evidence: [
        { chapter: left.chapter, excerpt: excerpt(left.paragraph) },
        { chapter: right.chapter, excerpt: excerpt(right.paragraph) },
      ],
      status: 'pending',
      reviewerNote: '',
    })
    if (findings.filter((item) => item.category === 'duplicate').length >= 40) break
  }

  const chapterGrams = chapters.map((chapter) => {
    const han = hanOnly(chapter.text)
    return { chapter: chapter.number, hanLength: han.length, grams: grams(han) }
  })
  let comparisonPairs = 0
  for (let left = 0; left < chapterGrams.length; left += 1) {
    for (let right = left + 1; right < chapterGrams.length; right += 1) {
      comparisonPairs += 1
      if (chapterGrams[left].hanLength < 200 || chapterGrams[right].hanLength < 200) continue
      const score = jaccard(chapterGrams[left].grams, chapterGrams[right].grams)
      // Whole-chapter alerts should represent near-duplication, not recurring
      // cast, setting or stylistic scaffolding. Paragraph-level checks above
      // remain deliberately more sensitive.
      if (score < 0.72) continue
      findings.push({
        id: `duplicate-chapter-${chapterGrams[left].chapter}-${chapterGrams[right].chapter}`,
        category: 'duplicate',
        title: '整章重合度超过阈值',
        detail: `整章 6 字 shingle Jaccard 为 ${(score * 100).toFixed(2)}%。`,
        risk: 'high',
        confidence: Math.min(0.99, 0.7 + score),
        chapters: [chapterGrams[left].chapter, chapterGrams[right].chapter],
        evidence: [],
        status: 'pending',
        reviewerNote: '',
      })
    }
  }
  return { findings, comparisonPairs }
}

function factsAndConflicts(chapters: Chapter[]): Finding[] {
  const facts = new Map<string, Array<{ value: string; chapter: number; sentence: string }>>()
  for (const chapter of chapters) {
    for (const paragraph of chapter.paragraphs) {
      for (const match of paragraph.matchAll(FACT_PATTERN)) {
        const contextStart = Math.max(0, (match.index ?? 0) - 12)
        const context = paragraph.slice(contextStart, Math.min(paragraph.length, (match.index ?? 0) + match[0].length + 12))
        if (TEMPORAL_OR_UNCERTAIN.test(context)) continue
        const key = `${match[1]}::${match[2]}`
        const values = facts.get(key) ?? []
        values.push({ value: normalize(match[3]), chapter: chapter.number, sentence: paragraph })
        facts.set(key, values)
      }
    }
  }
  const findings: Finding[] = []
  facts.forEach((records, key) => {
    const unique = [...new Set(records.map((record) => record.value))]
    if (unique.length < 2) return
    const [entity, attribute] = key.split('::')
    findings.push({
      id: `conflict-${entity}-${attribute}`,
      category: 'conflict',
      title: `${entity}的${attribute}存在多个口径`,
      detail: `抽取到互不相同的值：${unique.join(' / ')}。`,
      risk: ['编号', '身份', '生日'].includes(attribute) ? 'high' : 'medium',
      confidence: 0.86,
      chapters: [...new Set(records.map((record) => record.chapter))],
      evidence: records.slice(0, 4).map((record) => ({ chapter: record.chapter, excerpt: excerpt(record.sentence) })),
      status: 'pending',
      reviewerNote: '',
    })
  })
  return findings
}

function phraseStats(chapters: Chapter[], nonWhitespaceChars: number): PhraseStat[] {
  const counts = new Map<string, { count: number; chapters: Set<number> }>()
  const add = (phrase: string, chapter: number, amount = 1) => {
    const current = counts.get(phrase) ?? { count: 0, chapters: new Set<number>() }
    current.count += amount
    current.chapters.add(chapter)
    counts.set(phrase, current)
  }
  for (const chapter of chapters) {
    for (const target of TARGET_PHRASES) {
      const count = chapter.text.split(target).length - 1
      if (count) add(target === '不是' ? '不是X而是Y（候选）' : target, chapter.number, count)
    }
    const chapterCounts = new Map<string, number>()
    for (const paragraph of chapter.paragraphs) {
      // Preserve digits and Latin identifiers so “第1次” and “第2次” do not
      // collapse into the same artificial phrase after normalization.
      const normalized = normalize(paragraph)
      for (let index = 0; index <= normalized.length - 4; index += 1) {
        const gram = normalized.slice(index, index + 4)
        if (NGRAM_STOP.has(gram) || [...NGRAM_STOP].some((stop) => gram.includes(stop))) continue
        chapterCounts.set(gram, (chapterCounts.get(gram) ?? 0) + 1)
      }
    }
    chapterCounts.forEach((count, gram) => { if (count >= 2) add(gram, chapter.number, count) })
  }
  return [...counts.entries()]
    .filter(([, value]) => value.count >= 4 && value.chapters.size >= 2)
    .map(([phrase, value]) => ({
      phrase,
      count: value.count,
      chapterCount: value.chapters.size,
      densityPer10k: nonWhitespaceChars ? (value.count * 10000) / nonWhitespaceChars : 0,
      chapters: [...value.chapters].sort((left, right) => left - right),
    }))
    .sort((left, right) => right.densityPer10k - left.densityPer10k || right.chapterCount - left.chapterCount)
    .slice(0, 20)
}

function phraseFindings(phrases: PhraseStat[]): Finding[] {
  return phrases.slice(0, 10).map((phrase, index) => ({
    id: `phrase-${index}-${phrase.phrase}`,
    category: 'phrase',
    title: `高频表达“${phrase.phrase}”`,
    detail: `${phrase.count} 次，分布于 ${phrase.chapterCount} 章；每万字 ${phrase.densityPer10k.toFixed(2)} 次。`,
    risk: phrase.densityPer10k >= 4 ? 'medium' : 'low',
    confidence: 0.82,
    chapters: phrase.chapters,
    evidence: phrase.chapters.slice(0, 4).map((chapter) => ({ chapter, excerpt: `第${chapter}章出现该表达` })),
    status: 'pending',
    reviewerNote: '',
  }))
}

function characterStats(chapters: Chapter[], dialogues: Map<string, Array<{ line: string; chapter: number }>>): CharacterStat[] {
  const names = new Set([...metadataNames(chapters), ...dialogues.keys()])
  const fullText = chapters.map((chapter) => chapter.text).join('\n')
  return [...names].map((name) => {
    const pattern = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gu')
    const mentions = [...fullText.matchAll(pattern)].length
    const chapterCount = chapters.filter((chapter) => chapter.text.includes(name)).length
    return { name, mentions, chapterCount, dialogueCount: dialogues.get(name)?.length ?? 0 }
  }).filter((item) => item.mentions >= 2 || item.dialogueCount >= 2)
    .sort((left, right) => right.chapterCount - left.chapterCount || right.mentions - left.mentions)
    .slice(0, 30)
}

export function analyzeNovel(text: string, documentName: string, allowSingleChapter = false): AnalysisResult {
  const started = performance.now()
  const chapters = parseChapters(text, allowSingleChapter)
  // Count parsed chapter bodies directly. Subtracting reconstructed headings is
  // inaccurate when the source heading contains punctuation such as “｜”.
  const nonWhitespaceChars = chapters.reduce((sum, chapter) => sum + chapter.text.replace(/\s/gu, '').length, 0)
  const dialogues = extractDialogues(chapters)
  const voices = voiceProfiles(dialogues)
  const characters = characterStats(chapters, dialogues)
  const duplicate = duplicateFindings(chapters)
  const phrases = phraseStats(chapters, nonWhitespaceChars)
  const findings = [
    ...factsAndConflicts(chapters),
    ...duplicate.findings,
    ...voiceFindings(voices),
    ...phraseFindings(phrases),
  ].sort((left, right) => {
    const riskOrder = { high: 0, medium: 1, low: 2 }
    return riskOrder[left.risk] - riskOrder[right.risk] || right.confidence - left.confidence
  })
  const warnings: string[] = []
  const numbers = chapters.map((chapter) => chapter.number)
  if (new Set(numbers).size !== numbers.length) warnings.push('检测到重复章节编号。')
  if (numbers.some((number, index) => index > 0 && number !== numbers[index - 1] + 1)) warnings.push('章节编号不连续。')
  if (!characters.length) warnings.push('未自动识别到人物名；角色声音和人物出场结果可能为空。')
  return {
    documentName,
    generatedAt: new Date().toISOString(),
    durationMs: performance.now() - started,
    chapterCount: chapters.length,
    characterCount: characters.length,
    nonWhitespaceChars: Math.max(0, nonWhitespaceChars),
    comparisonPairs: duplicate.comparisonPairs,
    warnings,
    characters,
    voices,
    phrases,
    findings,
  }
}

function improvedDuplicate(text: string): boolean {
  try {
    return duplicateFindings(parseChapters(text, true)).findings.some((finding) => finding.category === 'duplicate')
  } catch {
    return false
  }
}

function improvedVoice(text: string): boolean {
  try {
    const profiles = voiceProfiles(extractDialogues(parseChapters(text, true)))
    return voiceFindings(profiles).length > 0
  } catch {
    return false
  }
}

function improvedConflict(text: string): boolean {
  try {
    return factsAndConflicts(parseChapters(text, true)).length > 0
  } catch {
    return false
  }
}

export function predictImproved(testCase: LabeledCase): boolean {
  if (testCase.module === 'duplicate') return improvedDuplicate(testCase.text)
  if (testCase.module === 'voice') return improvedVoice(testCase.text)
  return improvedConflict(testCase.text)
}
