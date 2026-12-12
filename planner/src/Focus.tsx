import {Stopwatch} from './PlannerIcons'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Link2, Maximize2, Pause, Pencil, Play, Sprout, Square } from 'lucide-react'
import { dateKey, getSaved, pad, save, uid, type Task, type Session } from './model'
import { Sheet } from './Sheet'
import './focus.css'

interface FocusOptions {
  tasks: Task[]
  sessions: Session[]
  today: string
  onFinish: (session: Session) => void
  notify: (title: string, body: string, id?: string) => void
  toast: (message: string) => void
}

interface Run {
  id: string
  title: string
  leftMs: number
  deadline: number | null // Paused runs have no deadline.
}

interface Clock {
  minutes: number
  taskId?: string
  run?: Run
}

const key = 'focus-v1'
const presets = [15, 25, 45]
const clockText = (seconds: number) => pad(Math.floor(seconds / 60)) + ':' + pad(seconds % 60)
const duration = (seconds: number) => {
  const mins = Math.floor(seconds / 60)
  const s = seconds % 60
  if (!s) return mins + ' 分钟'
  return (mins ? mins + ' 分 ' : '') + s + ' 秒'
}

function readClock(): Clock | undefined {
  const data = getSaved<Clock | undefined>(key, () => undefined)
  if (!data || !Number.isInteger(data.minutes) || data.minutes < 1 || data.minutes > 180) return
  if (data.run && (!data.run.id || !Number.isFinite(data.run.leftMs) ||
    (data.run.deadline !== null && !Number.isFinite(data.run.deadline)))) return
  return data
}

function left(run: Run, now: number) {
  if (run.deadline === null) return run.leftMs
  return Math.max(0, Math.min(run.leftMs, run.deadline - now))
}

export function useFocus(options: FocusOptions) {
  const { tasks, sessions, today, toast } = options
  const callbacks = useRef(options)
  useLayoutEffect(() => { callbacks.current = options })
  const [clock, setClock] = useState<Clock>(() => readClock() ?? { minutes: 25 })
  const [now, setNow] = useState(Date.now)
  const current = useRef(clock)
  const storageFailed = useRef(false)

  // Persist transitions only. A deadline survives tab switches, reloads and device sleep.
  const commit = useCallback((next: Clock) => {
    current.current = next
    if (save(key, next)) {
      storageFailed.current = false
    } else {
      if (!storageFailed.current) callbacks.current.toast('无法保存计时进度，请保持页面打开')
      storageFailed.current = true
    }
    setClock(next)
    setNow(Date.now())
  }, [])

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== 'sg-' + key && event.key !== null) return
      current.current = readClock() ?? { minutes: 25 }
      setClock(current.current)
      setNow(Date.now())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  const finish = useCallback((state: Clock, automatic: boolean) => {
    const { run, minutes, taskId } = state
    if (!run || current.current !== state) return
    const saved = storageFailed.current ? undefined : readClock()
    if (saved && (saved.run?.id !== run.id || saved.run?.deadline !== run.deadline)) return
    const endedAt = automatic && run.deadline !== null ? run.deadline : Date.now()
    const seconds = Math.floor((minutes * 60000 - left(run, endedAt)) / 1000)
    commit({ minutes, taskId })
    if (seconds <= 0) return
    const { onFinish, notify, toast, sessions } = callbacks.current
    if (sessions.some(item => item.id === run.id)) return
    onFinish({ id: run.id, taskId, title: run.title, date: dateKey(new Date(endedAt)), endedAt, seconds })
    if (automatic) notify('专注结束', run.title + ' · 已专注 ' + duration(seconds), run.id)
    else toast('已记录 ' + duration(seconds) + '专注')
  }, [commit])

  useEffect(() => {
    const run = clock.run
    if (!run || run.deadline === null) return
    let timeout: number
    const tick = () => {
      window.clearTimeout(timeout)
      const time = Date.now()
      const remaining = left(run, time)
      if (!remaining) return finish(clock, true)
      setNow(time)
      timeout = window.setTimeout(tick, (remaining - 1) % 1000 + 1)
    }
    tick()
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('pageshow', tick)
    return () => {
      window.clearTimeout(timeout)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('pageshow', tick)
    }
  }, [clock, finish])

  const { minutes, taskId, run } = clock
  const plans = useMemo(() => {
    const rank = (date: string) => date === today ? 0 : date > today ? 1 : 2
    return tasks.filter(t => !t.done).sort((a, b) =>
      rank(a.date) - rank(b.date) || a.date.localeCompare(b.date) || a.time.localeCompare(b.time)
    )
  }, [tasks, today])
  const selected = plans.find(task => task.id === taskId)
  const remaining = run ? Math.ceil(left(run, now) / 1000) : minutes * 60

  function link(id: string) {
    if (run) return toast('请先结束当前专注')
    if (id && !plans.some(task => task.id === id)) return toast('请选择未完成的计划')
    commit({ minutes, taskId: id || undefined })
  }
  function configure(value: number, id = selected?.id) {
    if (run || !Number.isInteger(value) || value < 1 || value > 180) return
    commit({ minutes: value, taskId: id || undefined })
  }
  function toggle() {
    const time = Date.now()
    if (!run) {
      const leftMs = minutes * 60000
      const id = 'focus-' + uid()
      commit({ minutes, taskId: selected?.id, run: {
        id, leftMs, title: selected?.title || '自由专注', deadline: time + leftMs,
      } })
    } else if (run.deadline === null) {
      commit({ ...clock, run: { ...run, deadline: time + run.leftMs } })
    } else {
      const leftMs = left(run, time)
      if (!leftMs) return finish(clock, true)
      commit({ ...clock, run: { ...run, leftMs, deadline: null } })
    }
  }
  return {
    plans, tasks, sessions, today, minutes, remaining, link, configure, toggle,
    active: !!run,
    running: !!run?.deadline,
    alarmId: run?.deadline ? run.id : '',
    alarmAt: run?.deadline ?? 0,
    title: run?.title ?? selected?.title,
    selectedId: run ? taskId : selected?.id,
    save: () => finish(clock, false),
    discard: () => commit({ minutes, taskId }),
  }
}

type Controller = ReturnType<typeof useFocus>

function Presets({ minutes, choose }: { minutes: number; choose: (value: number) => void }) {
  return presets.map(value => (
    <button type="button" key={value} aria-pressed={value === minutes}
      onClick={() => choose(value)}>{value} 分钟</button>
  ))
}

function DurationSheet({ focus, close }: { focus: Controller; close: () => void }) {
  const [value, setValue] = useState(String(focus.minutes))
  return (
    <Sheet title="设置专注时长" onClose={close}>
      <form className="focus-duration" onSubmit={event => {
        event.preventDefault()
        focus.configure(Number(value))
        close()
      }}>
        <div className="focus-presets">
          <Presets minutes={Number(value)} choose={n => setValue(String(n))} />
        </div>
        <label>自定义时长（1–180 分钟）
          <input type="number" min="1" max="180" step="1" required inputMode="numeric"
            aria-label="专注分钟数" value={value} onFocus={e => e.target.select()}
            onChange={e => setValue(e.target.value)} />
        </label>
        <button type="submit" className="primary">确认</button>
      </form>
    </Sheet>
  )
}

function ChoosePlan({ focus, close }: { focus: Controller; close: () => void }) {
  function choose(id: string) {
    focus.link(id)
    close()
  }
  return (
    <Sheet title="选择关联计划" onClose={close}>
      <div className="focus-plans">
        <button onClick={() => choose('')}>自由专注{!focus.selectedId && <Check />}</button>
        {focus.plans.map(item => (
          <button key={item.id} onClick={() => choose(item.id)}>
            <span>{item.title}<small>{item.date === focus.today ? '今天' : item.date} {item.time} · {item.category}</small></span>
            {item.id === focus.selectedId && <Check />}
          </button>
        ))}
        {!focus.plans.length && <p>暂无未完成的计划，可直接开始自由专注。</p>}
      </div>
    </Sheet>
  )
}

function History({ focus }: { focus: Controller }) {
  const [limit, setLimit] = useState(10)
  const [item, select] = useState<Session | null>(null)
  const records = useMemo(() => [...focus.sessions].sort((a, b) => b.endedAt - a.endedAt), [focus.sessions])
  const tasks = useMemo(() => new Map(focus.tasks.map(t => [t.id, t])), [focus.tasks])
  const time = (session: Session) => {
    const d = new Date(session.endedAt)
    return (session.date === focus.today ? '今天' : session.date) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
  }
  return (
    <div className="focus-history">
      <h2>专注记录</h2>
      {!records.length && <p>完成第一次专注后，记录会出现在这里。</p>}
      {records.slice(0, limit).map(record => {
        const plan = record.taskId && tasks.get(record.taskId)
        return (
          <button className="focus-log" key={record.id} onClick={() => select(record)}>
            <span className="focus-log-icon"><Play size={14} fill="currentColor" /></span>
            <span className="focus-log-text"><b>{record.title}</b>
              <small>{time(record)}{plan && ' · ' + plan.category}</small>
            </span>
            {duration(record.seconds)}<ChevronRight size={16} />
          </button>
        )
      })}
      {records.length > limit && <button className="focus-more" onClick={() => setLimit(limit + 10)}>查看更多</button>}
      {item && <Sheet title="专注详情" onClose={() => select(null)}>
        <div className="focus-detail">
          <h3>{item.title}</h3>
          <p>专注时长<span>{duration(item.seconds)}</span></p>
          <p>结束时间<span>{time(item)}</span></p>
          {!focus.active && <button className="primary" onClick={() => {
            const task = focus.plans.find(plan => plan.id === item.taskId)
            focus.configure(Math.ceil(item.seconds / 60), task?.id || '')
            select(null)
            window.scrollTo({ top: 0 })
          }}>再次使用此设置</button>}
        </div>
      </Sheet>}
    </div>
  )
}

interface FocusProps {
  focus: Controller
  compact?: boolean
  expand: () => void
}

export function Focus({ focus, compact = false, expand }: FocusProps) {
  const [dialog, setDialog] = useState<'duration' | 'plans' | 'stop' | null>(null)
  const resumeAfterCancel = useRef(false)
  const close = () => setDialog(null)
  const { remaining, active, running, title, minutes } = focus
  const elapsed = minutes * 60 - remaining
  const secondsToday = focus.sessions.reduce((total, s) => total + (s.date === focus.today ? s.seconds : 0), 0)
  const ratio = active ? elapsed / (minutes * 60) : Math.min(1, minutes / (compact ? 100 : 50))
  const action = running ? '暂停' : active ? '继续' : '开始专注'
  const radius = compact ? 47 : 45
  const stroke = compact ? 3.6 : 5.6

  function stop() {
    resumeAfterCancel.current = running
    if (running) focus.toggle()
    setDialog('stop')
  }

  useEffect(() => {
    if (!active && dialog === 'stop') setDialog(null)
    if (active && (dialog === 'duration' || dialog === 'plans')) setDialog(null)
  }, [active, dialog])

  return (
    <section aria-label="专注计时" className={compact ? 'focus-root focus-compact' : 'focus-root focus-full'}>
      <div className="focus-body">
        {compact && <div className="focus-header">
          <Stopwatch /><h2>专注计时</h2>
          <button onClick={expand} aria-label="展开专注计时"><Maximize2 /></button>
        </div>}
        <button className="focus-dial" disabled={active} onClick={() => setDialog('duration')}
          aria-label={active ? (running ? '专注中 ' : '已暂停 ') + clockText(remaining) : '设置专注时长，当前 ' + minutes + ' 分钟'}>
          <svg aria-hidden="true" viewBox="0 0 100 100" className="focus-track" fill="none" strokeWidth={stroke}>
            <circle r={radius} cx="50" cy="50" />
            <circle r={radius} cx="50" cy="50" pathLength="100" transform="rotate(-90 50 50)"
              stroke="var(--blue)" strokeDasharray={Math.max(.01, ratio * 100) + ' 100'} strokeLinecap="round" />
            {!compact && <circle r="4.3" cx="50" cy={50 - radius} fill="white" stroke="var(--blue)" strokeWidth="1.2" />}
          </svg>
          <span role="timer" className={remaining >= 6000 ? 'focus-long' : ''}>{clockText(remaining)}</span>
          {active ? <small>{running ? '专注中' : '已暂停'}</small> : compact ? <Pencil /> : <Sprout />}
        </button>
        {!compact && !active && <div className="focus-presets">
          <Presets minutes={minutes} choose={focus.configure} />
          <button aria-pressed={!presets.includes(minutes)} onClick={() => setDialog('duration')}>自定义</button>
        </div>}
        <button className="focus-choose" disabled={active} onClick={() => setDialog('plans')}>
          {!compact && <Link2 size={20} />}
          <span>{title || '选择关联计划'}</span>
          {!active && (compact ? <ChevronDown size={20} /> : <ChevronRight size={20} />)}
        </button>
        <div className="focus-controls">
          {active && <button onClick={stop} className="focus-stop"><Square size={15} />结束</button>}
          <button className="primary" onClick={focus.toggle}>
            {running ? <Pause size={19} /> : <Play size={19} fill={compact ? 'none' : 'currentColor'} />}{action}
          </button>
        </div>
        {compact ? <p className="focus-summary">今日已专注 {duration(secondsToday)}</p> : <History focus={focus} />}
      </div>
      {dialog === 'duration' && <DurationSheet focus={focus} close={close} />}
      {dialog === 'plans' && <ChoosePlan focus={focus} close={close} />}
      {dialog === 'stop' && active && <Sheet title="提前结束专注？" onClose={() => {
        if (resumeAfterCancel.current && !running) focus.toggle()
        close()
      }}>
        <div className="focus-confirm">
          <p>{elapsed ? '已专注 ' + duration(elapsed) + '，要保存这次记录吗？' : '专注不足 1 秒，结束后不会生成记录。'}</p>
          {elapsed > 0 && <button className="primary" onClick={() => { close(); focus.save() }}>保存并结束</button>}
          <button onClick={() => { close(); focus.discard() }}>放弃本次专注</button>
        </div>
      </Sheet>}
    </section>
  )
}
