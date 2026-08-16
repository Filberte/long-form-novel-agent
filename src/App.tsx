import { startTransition, useCallback, useEffect, useMemo, useState } from 'react'
import { Download, FileText, RotateCcw, ShieldCheck } from 'lucide-react'
import { AnalysisInputError, analyzeNovel } from './analysis/engine'
import type { AnalysisResult, Finding, ReviewStatus } from './analysis/types'
import { AnalysisNav, type ViewKey } from './components/AnalysisNav'
import { CharactersView, OverviewView, PhrasesView, VoicesView } from './components/DataViews'
import { ExportDialog } from './components/ExportDialog'
import { FindingList, type FindingFilters } from './components/FindingList'
import { ImportPanel } from './components/ImportPanel'
import { ReviewInspector } from './components/ReviewInspector'
import { WorkflowRail } from './components/WorkflowRail'
import { buildAnonymousDemo } from './demo'
import { analysisToCsv, analysisToHtml, analysisToJson, downloadText } from './exporters'
import { decodeUtf8File } from './fileImport'

type PendingInput = { text: string; name: string; hash: string }

const defaultFilters: FindingFilters = { risk: 'all', status: 'all', query: '' }
const categoryForView: Partial<Record<ViewKey, Finding['category']>> = { duplicates: 'duplicate', conflicts: 'conflict' }

export default function App() {
  const [result, setResult] = useState<AnalysisResult>()
  const [view, setView] = useState<ViewKey>('duplicates')
  const [selectedId, setSelectedId] = useState<string>()
  const [filters, setFilters] = useState(defaultFilters)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [parseRecovery, setParseRecovery] = useState(false)
  const [pendingInput, setPendingInput] = useState<PendingInput>()
  const [lastHash, setLastHash] = useState<string>()
  const [exportOpen, setExportOpen] = useState(false)
  const [mobileInspector, setMobileInspector] = useState(false)
  const [toast, setToast] = useState<string>()

  const runAnalysis = useCallback((input: PendingInput, allowSingle = false) => {
    setBusy(true)
    setError(undefined)
    setParseRecovery(false)
    setPendingInput(input)
    requestAnimationFrame(() => setTimeout(() => {
      try {
        const next = analyzeNovel(input.text, input.name, allowSingle)
        startTransition(() => {
          setResult(next)
          setLastHash(input.hash)
          setView('duplicates')
          const duplicate = next.findings.find((finding) => finding.category === 'duplicate')
          setSelectedId((duplicate ?? next.findings[0])?.id)
          setFilters(defaultFilters)
        })
      } catch (cause) {
        if (cause instanceof AnalysisInputError && cause.code === 'NO_CHAPTERS') setParseRecovery(true)
        setError(cause instanceof Error ? cause.message : '分析失败，请重试。')
      } finally {
        setBusy(false)
      }
    }, 30))
  }, [])

  const loadExample = useCallback(() => {
    const input = { text: buildAnonymousDemo(), name: '匿名示例：雾港来信', hash: 'anonymous-demo-v1' }
    if (lastHash === input.hash) {
      setError('该示例已分析，无需重复上传。')
      return
    }
    runAnalysis(input)
  }, [lastHash, runAnalysis])

  const loadFile = useCallback(async (file: File) => {
    try {
      const imported = await decodeUtf8File(file)
      if (imported.hash === lastHash) throw new Error('检测到重复上传，当前结果仍然有效。')
      runAnalysis({ text: imported.text, name: file.name.replace(/\.txt$/i, ''), hash: imported.hash })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '文件读取失败。')
      setParseRecovery(false)
    }
  }, [lastHash, runAnalysis])

  const filteredFindings = useMemo(() => {
    if (!result) return []
    const category = categoryForView[view]
    return result.findings.filter((finding) => {
      if (category && finding.category !== category) return false
      if (filters.risk !== 'all' && finding.risk !== filters.risk) return false
      if (filters.status !== 'all' && finding.status !== filters.status) return false
      if (filters.query && !`${finding.title}${finding.detail}${finding.evidence.map((item) => item.excerpt).join('')}`.includes(filters.query)) return false
      return true
    })
  }, [filters, result, view])

  const selected = result?.findings.find((finding) => finding.id === selectedId)
  const updateFinding = useCallback((patch: Partial<Finding>) => {
    if (!selectedId) return
    setResult((current) => current ? { ...current, findings: current.findings.map((finding) => finding.id === selectedId ? { ...finding, ...patch } : finding) } : current)
  }, [selectedId])

  const saveAndNext = useCallback(() => {
    if (!selectedId || !result) return
    const currentIndex = filteredFindings.findIndex((finding) => finding.id === selectedId)
    const next = filteredFindings[currentIndex + 1] ?? filteredFindings[0]
    if (next) setSelectedId(next.id)
    setToast('复核状态已保存在当前会话')
  }, [filteredFindings, result, selectedId])

  useEffect(() => {
    if (!toast) return
    const timeout = window.setTimeout(() => setToast(undefined), 2200)
    return () => window.clearTimeout(timeout)
  }, [toast])

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || !selected || (event.target as HTMLElement)?.tagName === 'TEXTAREA') return
      saveAndNext()
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [saveAndNext, selected])

  const exportResult = (format: 'json' | 'csv' | 'html') => {
    if (!result) return
    const safeName = result.documentName.replace(/[\\/:*?"<>|]/g, '_')
    if (format === 'json') downloadText(`${safeName}_一致性报告.json`, analysisToJson(result), 'application/json;charset=utf-8')
    if (format === 'csv') downloadText(`${safeName}_一致性报告.csv`, analysisToCsv(result), 'text/csv;charset=utf-8')
    if (format === 'html') downloadText(`${safeName}_一致性报告.html`, analysisToHtml(result), 'text/html;charset=utf-8')
    setToast(`已生成 ${format.toUpperCase()} 报告`)
    setExportOpen(false)
  }

  const reviewedCount = result?.findings.filter((finding) => finding.status !== 'pending').length ?? 0
  const activeStep = exportOpen ? 5 : result ? 4 : busy ? 3 : 1

  return <div className="app-shell">
    <header className="app-header"><div className="brand"><span className="brand-mark"><FileText size={19} /></span><strong>长篇校准台</strong></div><div className="privacy-copy"><ShieldCheck size={16} /><span>文本仅在本机浏览器处理，不上传、不留存</span></div></header>
    <WorkflowRail activeStep={activeStep} />
    {!result ? <ImportPanel error={error} busy={busy} parseRecovery={parseRecovery} onExample={loadExample} onFile={loadFile} onSingleChapter={() => pendingInput && runAnalysis(pendingInput, true)} /> : <>
      <section className="document-bar"><div><h1>{result.documentName}</h1><span>{result.chapterCount}章</span><span>{result.nonWhitespaceChars.toLocaleString()}字</span><span>{result.characterCount}位人物</span><strong>{result.findings.filter((finding) => finding.status === 'pending').length}条待复核</strong></div><div className="document-actions"><button type="button" className="secondary" onClick={loadExample}>载入匿名示例</button><label className="secondary file-button">导入TXT<input type="file" accept=".txt,text/plain" onChange={(event) => { const file = event.target.files?.[0]; if (file) loadFile(file); event.target.value = '' }} /></label><button type="button" className="secondary" onClick={() => pendingInput && runAnalysis(pendingInput)}><RotateCcw size={16} />重新分析</button><button type="button" className="primary" onClick={() => setExportOpen(true)}><Download size={16} />导出报告</button></div>{error ? <p className="bar-error" role="alert">{error}</p> : null}</section>
      <div className="workspace">
        <AnalysisNav current={view} onChange={(next) => { setView(next); setFilters(defaultFilters); const category = categoryForView[next]; const item = result.findings.find((finding) => !category || finding.category === category); if (item) setSelectedId(item.id) }} />
        <main className="analysis-content">
          {view === 'overview' ? <OverviewView result={result} /> : null}
          {view === 'characters' ? <CharactersView result={result} /> : null}
          {view === 'voices' ? <VoicesView result={result} /> : null}
          {view === 'phrases' ? <PhrasesView result={result} /> : null}
          {view === 'duplicates' || view === 'conflicts' ? <FindingList findings={filteredFindings} selectedId={selectedId} filters={filters} onFilters={setFilters} onSelect={(id) => { setSelectedId(id); setMobileInspector(true) }} /> : null}
        </main>
        {view === 'duplicates' || view === 'conflicts' ? <ReviewInspector finding={selected} mobileOpen={mobileInspector} onClose={() => setMobileInspector(false)} onChange={updateFinding} onSaveNext={saveAndNext} /> : null}
      </div>
      <footer className="status-footer"><span className="analysis-done"><i />分析完成</span><span>耗时 {result.durationMs.toFixed(0)}ms（本机）</span><div className="review-progress"><span>人工复核进度：{reviewedCount} / {result.findings.length}</span><div><i style={{ width: `${result.findings.length ? reviewedCount / result.findings.length * 100 : 0}%` }} /></div><span>{result.findings.length ? Math.round(reviewedCount / result.findings.length * 100) : 0}%</span></div><button type="button" onClick={() => setExportOpen(true)}><Download size={15} />导出报告</button></footer>
    </>}
    {busy ? <div className="busy-overlay" role="status"><span className="spinner" /><strong>正在解析与分析…</strong><small>不上传正文</small></div> : null}
    {toast ? <div className="toast" role="status">{toast}</div> : null}
    <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} onExport={exportResult} />
  </div>
}
