import { ChevronRight, Search } from 'lucide-react'
import type { Finding, ReviewStatus, RiskLevel } from '../analysis/types'

const statusLabel: Record<ReviewStatus, string> = { pending: '待复核', keep: '保留', false_positive: '误报', resolved: '已处理', uncertain: '无法判断' }
const riskLabel: Record<RiskLevel, string> = { high: '高', medium: '中', low: '低' }

export type FindingFilters = { risk: 'all' | RiskLevel; status: 'all' | ReviewStatus; query: string }

export function FindingList({ findings, selectedId, filters, onFilters, onSelect }: {
  findings: Finding[]
  selectedId?: string
  filters: FindingFilters
  onFilters: (filters: FindingFilters) => void
  onSelect: (id: string) => void
}) {
  return <section className="finding-list" aria-label="问题列表">
    <div className="filter-bar">
      <label>风险<select value={filters.risk} onChange={(event) => onFilters({ ...filters, risk: event.target.value as FindingFilters['risk'] })}><option value="all">全部</option><option value="high">高</option><option value="medium">中</option><option value="low">低</option></select></label>
      <label>处理状态<select value={filters.status} onChange={(event) => onFilters({ ...filters, status: event.target.value as FindingFilters['status'] })}><option value="all">全部</option><option value="pending">待复核</option><option value="keep">保留</option><option value="false_positive">误报</option><option value="resolved">已处理</option><option value="uncertain">无法判断</option></select></label>
      <label className="search-box"><Search size={16} /><input aria-label="搜索证据内容" value={filters.query} onChange={(event) => onFilters({ ...filters, query: event.target.value })} placeholder="搜索证据内容" /></label>
      <span className="result-count">共 {findings.length} 条</span>
    </div>
    <div className="finding-head" aria-hidden="true"><span>风险</span><span>置信度</span><span>章节</span><span>证据与原因</span><span>处理状态</span></div>
    <div className="finding-scroll">
      {findings.length ? findings.map((finding) => <button type="button" className={`finding-row ${selectedId === finding.id ? 'selected' : ''}`} onClick={() => onSelect(finding.id)} key={finding.id}>
        <span className={`risk risk-${finding.risk}`}><i />{riskLabel[finding.risk]}</span>
        <span className="confidence">{finding.confidence.toFixed(2)}</span>
        <span className="chapters">{finding.chapters.length ? finding.chapters.slice(0, 2).map((chapter) => `第${chapter}章`).join(' ↔ ') : '全局'}</span>
        <span className="finding-copy"><strong>{finding.title}</strong><small>{finding.evidence[0]?.excerpt ?? finding.detail}</small></span>
        <span className={`status status-${finding.status}`}>{statusLabel[finding.status]}</span>
        <ChevronRight size={17} />
      </button>) : <div className="empty-results"><strong>当前筛选下没有问题</strong><p>调整风险、状态或关键词后再试。</p></div>}
    </div>
  </section>
}
