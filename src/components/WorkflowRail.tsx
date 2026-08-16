import { Check } from 'lucide-react'

const steps = ['导入', '解析', '分析', '人工复核', '导出']

export function WorkflowRail({ activeStep }: { activeStep: number }) {
  return <ol className="workflow-rail" aria-label="工作流程">
    {steps.map((step, index) => {
      const number = index + 1
      const state = number < activeStep ? 'done' : number === activeStep ? 'active' : 'future'
      return <li className={`workflow-step ${state}`} key={step}>
        <span className="workflow-dot">{state === 'done' ? <Check size={14} strokeWidth={2.5} /> : number}</span>
        <span className="workflow-name">{step}</span>
        <small>{state === 'done' ? '已完成' : state === 'active' ? '进行中' : '待进行'}</small>
      </li>
    })}
  </ol>
}
