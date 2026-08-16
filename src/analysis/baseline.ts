import type { LabeledCase } from './types'

const chapterSplit = /(?=^第\d+章[^\n]*$)/m
const heading = /^第\d+章[^\n]*$/m
const normalize = (value: string) => value.replace(/[^\p{Script=Han}A-Za-z0-9]/gu, '')

function baselineDuplicate(text: string): boolean {
  const chapters = text.split(chapterSplit).filter(Boolean)
  const seen = new Map<string, number>()
  for (let index = 0; index < chapters.length; index += 1) {
    for (const paragraph of chapters[index].replace(heading, '').split(/\n+/)) {
      const value = normalize(paragraph)
      if (value.length < 8) continue
      const prior = seen.get(value)
      if (prior !== undefined && prior !== index) return true
      seen.set(value, index)
    }
  }
  return false
}

function extractDialogueBySpeaker(text: string): Map<string, string[]> {
  const result = new Map<string, string[]>()
  const pattern = /([\p{Script=Han}A-Za-z]{2,6})(?:说|问|答|道|喊)[：，,]?\s*“([^”]+)”/gu
  for (const match of text.matchAll(pattern)) {
    const [, speaker, line] = match
    const items = result.get(speaker) ?? []
    items.push(line)
    result.set(speaker, items)
  }
  return result
}

function baselineVoice(text: string): boolean {
  const dialogues = [...extractDialogueBySpeaker(text).entries()]
  for (let left = 0; left < dialogues.length; left += 1) {
    for (let right = left + 1; right < dialogues.length; right += 1) {
      const leftLines = dialogues[left][1]
      const rightLines = dialogues[right][1]
      const leftAverage = leftLines.reduce((sum, line) => sum + normalize(line).length, 0) / leftLines.length
      const rightAverage = rightLines.reduce((sum, line) => sum + normalize(line).length, 0) / rightLines.length
      if (Math.abs(leftAverage - rightAverage) <= 2) return true
    }
  }
  return false
}

const factPattern = /([\p{Script=Han}A-Za-z]{2,6})的(年龄|编号|生日|职位|身份|惯用手|发色)[是为：:]\s*([^，。！？\n]{1,16})/gu

function baselineConflict(text: string): boolean {
  const facts = new Map<string, Set<string>>()
  for (const match of text.matchAll(factPattern)) {
    const key = `${match[1]}::${match[2]}`
    const values = facts.get(key) ?? new Set<string>()
    values.add(normalize(match[3]))
    facts.set(key, values)
  }
  return [...facts.values()].some((values) => values.size > 1)
}

export function predictBaseline(testCase: LabeledCase): boolean {
  if (testCase.module === 'duplicate') return baselineDuplicate(testCase.text)
  if (testCase.module === 'voice') return baselineVoice(testCase.text)
  return baselineConflict(testCase.text)
}
