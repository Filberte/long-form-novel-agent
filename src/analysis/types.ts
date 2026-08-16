export type FindingCategory = 'voice' | 'phrase' | 'duplicate' | 'conflict'
export type RiskLevel = 'high' | 'medium' | 'low'
export type ReviewStatus = 'pending' | 'keep' | 'false_positive' | 'resolved' | 'uncertain'

export interface Chapter {
  number: number
  title: string
  text: string
  paragraphs: string[]
}

export interface EvidenceSnippet {
  chapter: number
  excerpt: string
}

export interface Finding {
  id: string
  category: FindingCategory
  title: string
  detail: string
  risk: RiskLevel
  confidence: number
  chapters: number[]
  evidence: EvidenceSnippet[]
  status: ReviewStatus
  reviewerNote: string
}

export interface CharacterStat {
  name: string
  chapterCount: number
  mentions: number
  dialogueCount: number
}

export interface VoiceProfile {
  name: string
  dialogueCount: number
  averageLength: number
  shortRatio: number
  questionRatio: number
  exclamationRatio: number
  signatureTerms: string[]
}

export interface PhraseStat {
  phrase: string
  count: number
  chapterCount: number
  densityPer10k: number
  chapters: number[]
}

export interface AnalysisResult {
  documentName: string
  generatedAt: string
  durationMs: number
  chapterCount: number
  characterCount: number
  nonWhitespaceChars: number
  comparisonPairs: number
  warnings: string[]
  characters: CharacterStat[]
  voices: VoiceProfile[]
  phrases: PhraseStat[]
  findings: Finding[]
}

export interface LabeledCase {
  id: string
  module: 'duplicate' | 'voice' | 'conflict'
  label: boolean
  tags: Array<'positive' | 'negative' | 'boundary' | 'failure'>
  text: string
  rationale: string
}
