import { FileText, ShieldCheck, Upload } from 'lucide-react'

export function ImportPanel({ error, busy, parseRecovery, onExample, onFile, onSingleChapter }: {
  error?: string
  busy: boolean
  parseRecovery: boolean
  onExample: () => void
  onFile: (file: File) => void
  onSingleChapter: () => void
}) {
  return <main className="import-panel"><div className="import-copy"><FileText size={34} strokeWidth={1.5} /><h1>导入长篇文本，先找最值得复核的地方</h1><p>支持 UTF-8 TXT，最大 5MB。人物、重复、声线和设定检查全部在本机浏览器完成。</p></div><div className="import-actions"><label className="primary file-button"><Upload size={17} />导入TXT<input type="file" accept=".txt,text/plain" onChange={(event) => { const file = event.target.files?.[0]; if (file) onFile(file); event.target.value = '' }} /></label><button type="button" className="secondary" onClick={onExample} disabled={busy}>载入匿名示例</button></div>{error ? <div className="import-error" role="alert"><strong>无法继续</strong><p>{error}</p>{parseRecovery ? <button type="button" onClick={onSingleChapter}>作为单章继续</button> : null}</div> : null}<div className="privacy-row"><ShieldCheck size={17} /><span>不上传正文 · 不写入本地存储 · 导出只含短证据片段</span></div></main>
}
