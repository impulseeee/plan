import { useState } from 'react'
import { CircleCheck, Target, Timer } from 'lucide-react'
import { addDays, categories, monthShift, weekChars, weekStart } from './model'
import type { Task, Session } from './model'
import { CategoryIcon } from './CategoryIcon'
import './stats.css'

type Scope = '本周' | '本月'
type StatsProps = { tasks: Task[]; sessions: Session[]; today: string }

function getRange(today: string, scope: Scope) {
  if (scope === '本周') {
    const start = weekStart(today)
    return {
      start,
      end: addDays(start, 7),
      buckets: Array.from(weekChars, (label, i) => ({
        label, start: addDays(start, i), end: addDays(start, i + 1),
      })),
    }
  }

  const [year, month] = today.split('-').map(Number)
  const start = monthShift(today, 0)
  const days = new Date(year, month, 0).getDate()
  // Use seven-day groups from the 1st so even a small screen can show all values.
  const buckets = Array.from({ length: Math.ceil(days / 7) }, (_, i) => {
    const first = i * 7 + 1
    const last = Math.min(days, first + 6)
    return {
      label: (first === last ? first : `${first}–${last}`) + '日',
      start: addDays(start, first - 1),
      end: addDays(start, last),
    }
  })
  return { start, end: monthShift(today, 1), buckets }
}

function completionRate(done: number, total: number) {
  return total === 0 ? 0 : Math.round(done * 100 / total)
}

function FocusDuration({ seconds }: { seconds: number }) {
  if (seconds > 0 && seconds < 60) return <>{seconds}<small>秒</small></>
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
  return (
    <>
      {hours > 0 && <>{hours}<small>小时</small></>}
      {(minutes > 0 || hours === 0) && <>{minutes}<small>分钟</small></>}
    </>
  )
}

function CompletionChart({ data }: { data: { label: string; value: number }[] }) {
  const peak = Math.max(...data.map(item => item.value))
  const step = Math.max(1, Math.ceil(peak / 5))
  const max = step * 5
  return (
    <section className="stats-chart">
      <h2>计划完成情况</h2>
      <div className="stats-graph" style={{ marginLeft: `${String(max).length + 1.6}ch` }}>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="stats-rule" style={{ bottom: `${i * 20}%` }} aria-hidden="true">
            <span>{i * step}</span>
          </div>
        ))}
        {data.map(({ label, value }) => (
          <div key={label} className="stats-column">
            <span className="stats-axis-label">{label}</span>
            <div className="stats-bar" style={{ height: `${value * 100 / max}%` }}>
              <span>{value}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export function Stats({ tasks, sessions, today }: StatsProps) {
  const [scope, setScope] = useState<Scope>('本周')
  const { start, end, buckets } = getRange(today, scope)
  const inRange = ({ date }: { date: string }) => date >= start && date < end
  const planned = tasks.filter(inRange)
  const completed = planned.filter(task => task.done)
  const seconds = sessions.filter(inRange).reduce((sum, session) => sum + session.seconds, 0)
  const data = buckets.map(bucket => ({
    label: bucket.label,
    value: completed.filter(task => task.date >= bucket.start && task.date < bucket.end).length,
  }))

  return (
    <div className="stats">
      <div role="group" aria-label="统计范围" className="stats-switch">
        {(['本周', '本月'] as const).map(period => (
          <button key={period} type="button" aria-pressed={period === scope}
            onClick={() => setScope(period)}>{period}</button>
        ))}
      </div>
      <dl className="stats-summary" aria-live="polite">
        <div>
          <dt><CircleCheck aria-hidden="true" />已完成</dt>
          <dd>{completed.length}<small>项</small></dd>
        </div>
        <div>
          <dt><Target aria-hidden="true" />完成率</dt>
          <dd>{completionRate(completed.length, planned.length)}%</dd>
        </div>
        <div>
          <dt><Timer aria-hidden="true" />专注时长</dt>
          <dd className={seconds >= 3600 ? 'stats-long-duration' : undefined}>
            <FocusDuration seconds={seconds} />
          </dd>
        </div>
      </dl>
      <div className="stats-breakdown">
        <CompletionChart data={data} />
        <section className="stats-categories">
          <h2>分类统计</h2>
          {planned.length === 0 && <p className="stats-empty">{scope}还没有计划</p>}
          {categories.map(category => {
            const total = planned.filter(task => task.category === category).length
            if (!total) return null
            const done = completed.filter(task => task.category === category).length
            const rate = completionRate(done, total)
            return (
              <div key={category} className="stats-category">
                <CategoryIcon category={category} />
                <div className="stats-category-info">
                  <div><strong>{category}</strong><span>{done} 项</span></div>
                  <div className="stats-track" role="progressbar" aria-label={category + '已完成'}
                    aria-valuenow={done} aria-valuemin={0} aria-valuemax={total}
                    aria-valuetext={`共 ${total} 项，已完成 ${done} 项`}>
                    <div style={{ width: `${rate}%` }} />
                  </div>
                </div>
                <span className="stats-rate">{rate}%</span>
              </div>
            )
          })}
        </section>
      </div>
    </div>
  )
}
