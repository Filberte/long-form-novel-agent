import { describe, expect, it } from 'vitest'
import { analyzeNovel } from '../src/analysis/engine'
import { analysisToCsv, analysisToHtml, analysisToJson } from '../src/exporters'

const secret = '这是一条只用于验证导出隐私边界的完整正文标记SECRET-MANUSCRIPT-LINE'
const sample = `第1章 起点\n甲舟的年龄是27岁。\n${secret}\n\n第2章 终点\n甲舟的年龄是29岁。`

describe('report exports', () => {
  const result = analyzeNovel(sample, 'privacy-test.txt')

  it('round-trips JSON with schema and review status', () => {
    result.findings[0].status = 'resolved'
    result.findings[0].reviewerNote = '已核对人物卡。'
    const parsed = JSON.parse(analysisToJson(result))
    expect(parsed.schemaVersion).toBe('1.0')
    expect(parsed.findings[0].status).toBe('resolved')
    expect(parsed.findings[0].reviewerNote).toBe('已核对人物卡。')
  })

  it('exports one CSV row per finding', () => {
    const csv = analysisToCsv(result)
    expect(csv.split('\r\n')).toHaveLength(result.findings.length + 1)
    expect(csv).toContain('reviewer_note')
  })

  it('exports a standalone HTML report without the full manuscript marker', () => {
    const html = analysisToHtml(result)
    expect(html).toContain('<!doctype html>')
    expect(html).toContain('一致性检查报告')
    expect(html).not.toContain(secret)
  })
})
