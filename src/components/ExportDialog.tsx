import { FileJson, FileSpreadsheet, FileText, X } from 'lucide-react'

export function ExportDialog({ open, onClose, onExport }: { open: boolean; onClose: () => void; onExport: (format: 'json' | 'csv' | 'html') => void }) {
  if (!open) return null
  return <div className="dialog-backdrop" role="presentation"><section className="export-dialog" role="dialog" aria-modal="true" aria-labelledby="export-title"><header><div><h2 id="export-title">导出复核报告</h2><p>完整保留风险、置信度、人工状态和短证据，不包含原始正文。</p></div><button type="button" aria-label="关闭导出窗口" onClick={onClose}><X size={18} /></button></header><div className="export-options"><button type="button" onClick={() => onExport('json')}><FileJson /><strong>JSON</strong><span>机器可读，可复读核验</span></button><button type="button" onClick={() => onExport('csv')}><FileSpreadsheet /><strong>CSV</strong><span>适合筛选和交接</span></button><button type="button" onClick={() => onExport('html')}><FileText /><strong>HTML</strong><span>可直接打开的报告</span></button></div></section></div>
}
