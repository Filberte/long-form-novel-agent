import { X } from 'lucide-react'
import type { Finding, ReviewStatus } from '../analysis/types'

const options: Array<{ value: ReviewStatus; label: string }> = [
  { value: 'pending', label: '待复核' }, { value: 'keep', label: '保留' }, { value: 'false_positive', label: '误报' }, { value: 'resolved', label: '已处理' }, { value: 'uncertain', label: '无法判断' },
]

export function ReviewInspector({ finding, mobileOpen, onClose, onChange, onSaveNext }: {
  finding?: Finding
  mobileOpen: boolean
  onClose: () => void
  onChange: (patch: Partial<Finding>) => void
  onSaveNext: () => void
}) {
  if (!finding) return <aside className="review-inspector empty"><p>选择一条问题开始人工复核。</p></aside>
  return <aside className={`review-inspector ${mobileOpen ? 'mobile-open' : ''}`} aria-label="复核详情">
    <header><h2>复核详情</h2><button type="button" aria-label="关闭复核详情" onClick={onClose}><X size={18} /></button></header>
    <dl className="review-meta"><div><dt>风险</dt><dd><span className={`risk risk-${finding.risk}`}><i />{finding.risk === 'high' ? '高' : finding.risk === 'medium' ? '中' : '低'}</span></dd></div><div><dt>置信度</dt><dd>{finding.confidence.toFixed(2)}</dd></div><div><dt>章节</dt><dd>{finding.chapters.length ? finding.chapters.map((chapter) => `第${chapter}章`).join(' ↔ ') : '全局画像'}</dd></div></dl>
    <section className="evidence-block"><h3>证据（短片段）</h3>{finding.evidence.length ? finding.evidence.map((item, index) => <div className="evidence-row" key={`${item.chapter}-${index}`}><span>{item.chapter ? `第${item.chapter}章` : '指标'}</span><p>{item.excerpt}</p></div>) : <p>{finding.detail}</p>}</section>
    <label className="note-field">复核备注（可选）<textarea maxLength={200} value={finding.reviewerNote} onChange={(event) => onChange({ reviewerNote: event.target.value })} placeholder="记录判断依据、修改思路或需要关注的点…" /><small>{finding.reviewerNote.length}/200</small></label>
    <fieldset className="status-options"><legend>处理状态</legend>{options.map((option) => <label key={option.value}><input type="radio" name="review-status" checked={finding.status === option.value} onChange={() => onChange({ status: option.value })} /><span className={`option-dot ${option.value}`} />{option.label}</label>)}</fieldset>
    <button type="button" className="primary wide" onClick={onSaveNext}>保存状态并查看下一条 <kbd>Enter</kbd></button>
  </aside>
}
