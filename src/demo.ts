const names = ['沈砚', '陆青', '周恒', '叶宁', '唐音', '程雨', '顾禾', '闻溪']
const places = ['北堤', '旧港', '白塔', '潮门', '灰仓', '南桥']

const voices: Record<string, string[]> = {
  沈砚: ['目前资料不足以确认门后的对象是否仍然存活。', '当前记录不足以支持继续打开下一层封条。', '现有证据无法排除名单被人提前替换。', '目前只能把这条结论登记为待核验。', '请把时间和责任人补进交接单。'],
  陆青: ['目前资料不足以确认楼上的对象是否仍然存活。', '当前记录不足以支持继续打开下一只木箱。', '现有证据无法排除钥匙被人提前替换。', '目前只能把这条判断登记为待核验。', '请把时间和经办人补进记录单。'],
  周恒: ['谁签的？', '几点到的？', '还有谁？', '你确认了吗？', '为什么没封门？'],
  叶宁: ['先关灯！', '别回头！', '跟紧我！', '潮声来了！', '快离开窗边！'],
  唐音: ['灯灭人停。', '钟响换岗。', '名单不离手。', '先数人，再开门。', '没有回执就不交班。'],
  程雨: ['我只记得七码头。', '那只箱子不是灰色。', '我没见过第二把钥匙。', '信封上没有名字。', '我不确定他是不是一个人。'],
  顾禾: ['就文义而言，这项记录仍然有效。', '当前可核验内容中，没有第二名见证人。', '目前无法确认这是谁的笔迹。', '我只承认纸面已经出现的内容。', '请不要把推测写成事实。'],
  闻溪: ['潮水退到第三层台阶，门才会打开。', '第七声钟响之前，谁也不要离开。', '蓝信封要交给没有影子的人。', '雾里出现第二座灯塔时立刻闭眼。', '如果名单多出一人，不要念出他的名字。'],
}

export function buildAnonymousDemo(): string {
  const chapters: string[] = []
  for (let chapter = 1; chapter <= 12; chapter += 1) {
    const lines: string[] = [`第${chapter}章 ${places[(chapter - 1) % places.length]}来信`]
    if (chapter === 1) {
      lines.push(`【人物：${names.join('、')}】`)
      lines.push('沈砚的年龄是27岁。')
      lines.push('程雨的编号：Q-009。')
    }
    if (chapter === 8) lines.push('沈砚的年龄是29岁。')
    if (chapter === 10) lines.push('程雨的编号：Q-006。')
    for (const name of names) {
      const line = voices[name][(chapter - 1) % voices[name].length]
      lines.push(`${name}说：“${line}”`)
    }
    for (let index = 1; index <= 22; index += 1) {
      const place = places[(chapter + index) % places.length]
      const keeper = names[(chapter * 3 + index) % names.length]
      const action = index % 3 === 0 ? '核对潮位刻度' : index % 3 === 1 ? '抄录灯塔编号' : '检查封条折痕'
      lines.push(`第${chapter}次夜巡的第${index}项记录写着：${keeper}在${place}${action}，随后把只属于这一轮的蓝铅笔记号压在页边。`)
      if (index % 7 === 0) lines.push('他忽然停住，先看门缝，再看名单，最后才把那一页翻过去。')
    }
    if (chapter === 2 || chapter === 7) lines.push('雾从海面漫上来，像一封迟到的信，把整个码头都捂得湿漉漉的。')
    if (chapter === 4) lines.push('他把七码头的十二只木箱按编号排开，最后一只没有封条。')
    if (chapter === 11) lines.push('他把七码头的十三只木箱按编号排开，最后一只仍没有封条。')
    if (chapter === 9) lines.push('她想起闻溪的原话：潮水退到第三层台阶，门才会打开。')
    chapters.push(lines.join('\n\n'))
  }
  return chapters.join('\n\n')
}
