import type { AnalysisResult, Finding, ReviewStatus } from './analysis/types'

const statusLabels: Record<ReviewStatus, string> = {
  pending: '待复核',
  keep: '保留',
  false_positive: '误报',
  resolved: '已处理',
  uncertain: '无法判断',
}

const csvEscape = (value: unknown) => {
  const text = String(value ?? '')
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}
const htmlEscape = (value: unknown) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;')

export function analysisToJson(result: AnalysisResult): string {
  return JSON.stringify({
    schemaVersion: '1.0',
    privacy: 'No full manuscript is included; only short evidence excerpts and aggregate metrics.',
    ...result,
  }, null, 2)
}

export function analysisToCsv(result: AnalysisResult): string {
  const headers = ['id', 'category', 'risk', 'confidence', 'chapters', 'title', 'status', 'reviewer_note', 'evidence_excerpt']
  const rows = result.findings.map((finding) => [
    finding.id,
    finding.category,
    finding.risk,
    finding.confidence.toFixed(3),
    finding.chapters.join('|'),
    finding.title,
    statusLabels[finding.status],
    finding.reviewerNote,
    finding.evidence.map((item) => `第${item.chapter}章:${item.excerpt}`).join(' / '),
  ])
  return `\uFEFF${[headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\r\n')}`
}

export function analysisToHtml(result: AnalysisResult): string {
  const rows = result.findings.map((finding: Finding) => `
    <tr>
      <td>${htmlEscape(finding.risk)}</td>
      <td>${Math.round(finding.confidence * 100)}%</td>
      <td>${htmlEscape(finding.title)}</td>
      <td>${htmlEscape(finding.chapters.join('、'))}</td>
      <td>${htmlEscape(statusLabels[finding.status])}</td>
      <td>${htmlEscape(finding.evidence.map((item) => item.excerpt).join(' / '))}</td>
    </tr>`).join('')
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${htmlEscape(result.documentName)} · 一致性报告</title><style>
  body{font:14px/1.6 system-ui,"Microsoft YaHei",sans-serif;color:#171a22;margin:40px;max-width:1200px}h1{font-size:28px}p{color:#667085}table{width:100%;border-collapse:collapse;margin-top:24px}th,td{padding:10px;border-bottom:1px solid #e3e6ec;text-align:left;vertical-align:top}th{background:#f7f8fa}.meta{display:flex;gap:24px;flex-wrap:wrap}.meta b{font-size:20px;display:block}footer{margin-top:32px;color:#667085}
  </style></head><body><h1>${htmlEscape(result.documentName)} · 一致性检查报告</h1><p>报告只包含聚合指标和短证据片段，不包含完整正文。</p><div class="meta"><span><b>${result.chapterCount}</b>章节</span><span><b>${result.nonWhitespaceChars.toLocaleString()}</b>不含空白字符</span><span><b>${result.characterCount}</b>人物</span><span><b>${result.findings.length}</b>问题</span></div><table><thead><tr><th>风险</th><th>置信度</th><th>问题</th><th>章节</th><th>状态</th><th>短证据</th></tr></thead><tbody>${rows}</tbody></table><footer>由“长篇校准台”在本地浏览器生成 · ${htmlEscape(result.generatedAt)}</footer></body></html>`
}

export function downloadText(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}
