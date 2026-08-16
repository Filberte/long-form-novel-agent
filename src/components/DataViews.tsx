import type { AnalysisResult } from '../analysis/types'

export function OverviewView({ result }: { result: AnalysisResult }) {
  const risks = { high: 0, medium: 0, low: 0 }
  result.findings.forEach((finding) => { risks[finding.risk] += 1 })
  return <section className="data-view overview-view"><h2>分析概览</h2><p>先处理高风险冲突与整段重复，再复核声音和高频表达。</p><div className="metric-strip"><article><strong>{result.findings.length}</strong><span>待判断问题</span></article><article><strong>{risks.high}</strong><span>高风险</span></article><article><strong>{result.comparisonPairs.toLocaleString()}</strong><span>章节对已扫描</span></article><article><strong>{result.durationMs.toFixed(0)}ms</strong><span>本机分析耗时</span></article></div>{result.warnings.length ? <div className="warning-box"><strong>解析提醒</strong>{result.warnings.map((warning) => <p key={warning}>{warning}</p>)}</div> : null}</section>
}

export function CharactersView({ result }: { result: AnalysisResult }) {
  return <section className="data-view"><h2>人物出场</h2><p>按出现章节数排序，辅助发现消失过久或只在少数章节出现的角色。</p><div className="table-wrap"><table><thead><tr><th>人物</th><th>出场章节</th><th>文本提及</th><th>已归属对白</th></tr></thead><tbody>{result.characters.map((item) => <tr key={item.name}><td><strong>{item.name}</strong></td><td>{item.chapterCount}</td><td>{item.mentions}</td><td>{item.dialogueCount}</td></tr>)}</tbody></table></div></section>
}

export function VoicesView({ result }: { result: AnalysisResult }) {
  return <section className="data-view"><h2>角色声音差异</h2><p>至少 4 条可归属对白后，才进入趋同判定；画像保留样本量边界。</p><div className="table-wrap"><table><thead><tr><th>人物</th><th>样本</th><th>平均句长</th><th>≤10字</th><th>问句率</th><th>感叹率</th><th>高频二字组</th></tr></thead><tbody>{result.voices.map((item) => <tr key={item.name}><td><strong>{item.name}</strong></td><td>{item.dialogueCount}</td><td>{item.averageLength.toFixed(1)}</td><td>{Math.round(item.shortRatio * 100)}%</td><td>{Math.round(item.questionRatio * 100)}%</td><td>{Math.round(item.exclamationRatio * 100)}%</td><td>{item.signatureTerms.join('、') || '—'}</td></tr>)}</tbody></table></div></section>
}

export function PhrasesView({ result }: { result: AnalysisResult }) {
  return <section className="data-view"><h2>高频句式</h2><p>频率只是线索；人物母题、有意回响和规则原文需要人工保留。</p><div className="phrase-list">{result.phrases.map((item) => <article key={item.phrase}><strong>{item.phrase}</strong><span>{item.count}次 · {item.chapterCount}章</span><div><i style={{ width: `${Math.min(100, item.densityPer10k * 10)}%` }} /></div><small>每万字 {item.densityPer10k.toFixed(2)} 次</small></article>)}</div></section>
}
