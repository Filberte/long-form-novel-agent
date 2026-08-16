import { AlertTriangle, BarChart3, Copy, LayoutDashboard, MessageCircle, Quote, Users } from 'lucide-react'

export type ViewKey = 'overview' | 'characters' | 'voices' | 'phrases' | 'duplicates' | 'conflicts'

const items: Array<{ key: ViewKey; label: string; icon: typeof LayoutDashboard }> = [
  { key: 'overview', label: '概览', icon: LayoutDashboard },
  { key: 'characters', label: '人物出场', icon: Users },
  { key: 'voices', label: '角色声音', icon: MessageCircle },
  { key: 'phrases', label: '高频句式', icon: Quote },
  { key: 'duplicates', label: '跨章重复', icon: Copy },
  { key: 'conflicts', label: '设定冲突', icon: AlertTriangle },
]

export function AnalysisNav({ current, onChange }: { current: ViewKey; onChange: (view: ViewKey) => void }) {
  return <nav className="analysis-nav" aria-label="分析结果导航">
    {items.map(({ key, label, icon: Icon }) => <button type="button" className={current === key ? 'active' : ''} onClick={() => onChange(key)} key={key}>
      <Icon size={19} strokeWidth={1.8} />
      <span>{label}</span>
    </button>)}
    <div className="nav-help">
      <BarChart3 size={18} />
      <strong>查看说明</strong>
      <p>检测结果用于定位复核点，不替代作者判断。</p>
    </div>
  </nav>
}
