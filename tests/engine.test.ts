import { describe, expect, it } from 'vitest'
import { analyzeNovel, AnalysisInputError, parseChapters } from '../src/analysis/engine'
import { buildAnonymousDemo } from '../src/demo'

const sample = `第1章 雾港
【人物：林屿、苏澄】
林屿的年龄是27岁。
林屿说：“目前证据不足以确认。”
苏澄说：“几点到的？”

这一段足够长，用来形成可以复核的跨章文字重复证据。

第2章 回声
林屿的年龄是29岁。
林屿说：“当前记录不足以确认。”
苏澄说：“谁签的？”

这一段足够长，用来形成可以复核的跨章文字重复证据。`

describe('chapter parsing', () => {
  it('parses numbered chapters and paragraphs', () => {
    const chapters = parseChapters(sample)
    expect(chapters).toHaveLength(2)
    expect(chapters[0].number).toBe(1)
    expect(chapters[1].title).toBe('回声')
  })

  it('reports empty and no-heading inputs explicitly', () => {
    expect(() => parseChapters('   ')).toThrowError(AnalysisInputError)
    expect(() => parseChapters('只有一段正文')).toThrowError(/未识别到/)
    expect(parseChapters('只有一段正文', true)).toHaveLength(1)
  })
})

describe('analysis engine', () => {
  it('finds characters, duplicates and setting conflicts', () => {
    const result = analyzeNovel(sample, 'anonymous-test.txt')
    expect(result.chapterCount).toBe(2)
    expect(result.characters.map((item) => item.name)).toEqual(expect.arrayContaining(['林屿', '苏澄']))
    expect(result.findings.some((item) => item.category === 'duplicate')).toBe(true)
    expect(result.findings.some((item) => item.category === 'conflict')).toBe(true)
    expect(result.nonWhitespaceChars).toBe(parseChapters(sample).reduce((sum, chapter) => sum + chapter.text.replace(/\s/gu, '').length, 0))
  })

  it('is deterministic apart from timestamps and measured duration', () => {
    const first = analyzeNovel(sample, 'anonymous-test.txt')
    const second = analyzeNovel(sample, 'anonymous-test.txt')
    const stable = ({ generatedAt: _generatedAt, durationMs: _durationMs, ...rest }: typeof first) => rest
    expect(stable(first)).toEqual(stable(second))
  })

  it('does not escalate recurring chapter scaffolding as a whole-chapter duplicate', () => {
    const result = analyzeNovel(buildAnonymousDemo(), 'anonymous-demo.txt')
    expect(result.findings.some((item) => item.id.startsWith('duplicate-chapter-'))).toBe(false)
    expect(result.phrases.some((item) => item.phrase.includes('第次'))).toBe(false)
  })
})
