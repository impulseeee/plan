import {Sliders} from './PlannerIcons'
import {useRef, useState} from 'react'
import {Check,ChevronLeft,ChevronRight,Clock3,Bell,CalendarPlus,Search,ChevronDown,ArrowRight,CalendarDays} from 'lucide-react'
import {weekChars,weekStart,localDay,addDays,monthShift,dayName,weekday,dateLabel,categories,type Category,type Task} from './model'
import {Sheet} from './Sheet'
import {CategoryIcon} from './CategoryIcon'

type CalendarProps={
  day:string; today:string; tasks:Task[]; select:(date:string)=>void
}

function useSwipe(change:(offset:number)=>void) {
  const start=useRef<[number,number]>([0,0])
  return {
    onTouchStart:(e:React.TouchEvent)=>{start.current=[e.touches[0].clientX,e.touches[0].clientY]},
    onTouchEnd:(e:React.TouchEvent)=>{
      const dx=e.changedTouches[0].clientX-start.current[0]
      const dy=e.changedTouches[0].clientY-start.current[1]
      if(Math.abs(dx)>Math.max(48,Math.abs(dy)*1.5)) change(dx<0?1:-1)
    }
  }
}

export function Week({day,today,tasks,select}:CalendarProps) {
  const start=weekStart(day)
  const shift=(n:number)=>select(addDays(day,n*7))
  const swipe=useSwipe(shift)
  return <div className="week" {...swipe}>
    <button className="icon-btn week-arrow" onClick={()=>shift(-1)} aria-label="上一周"><ChevronLeft/></button>
    {Array.from(weekChars,(char,i)=>{
      const date=addDays(start,i)
      const has=tasks.some(t=>t.date===date)
      return <button key={date} className="week-day" aria-pressed={date===day} aria-current={date===today?'date':undefined} aria-label={dateLabel(date)+weekday(date)+(has?'，有计划':'')} onClick={()=>select(date)}>
        <span className="week-face"><span>{char}</span><b>{localDay(date).getDate()}</b><i className={has?'marked':''}/></span>
      </button>
    })}
    <button className="icon-btn week-arrow" onClick={()=>shift(1)} aria-label="下一周"><ChevronRight/></button>
  </div>
}

export function Month({day,today,tasks,select}:CalendarProps) {
  const month=day.slice(0,8)+'01'
  const first=weekStart(month)
  const d=localDay(month)
  const cells=Math.ceil((new Date(d.getFullYear(),d.getMonth()+1,0).getDate()+(d.getDay()+6)%7)/7)*7
  const shift=(step:number)=>select(monthShift(month,step))
  const swipe=useSwipe(shift)
  return <section className="month" {...swipe}>
    <div className="month-top">
      <button className="icon-btn" aria-label="上个月" onClick={()=>shift(-1)}><ChevronLeft size={20}/></button>
      <h2>{d.getFullYear()}年{d.getMonth()+1}月</h2>
      <button className="icon-btn" aria-label="下个月" onClick={()=>shift(1)}><ChevronRight size={20}/></button>
      <button className="soft small" onClick={()=>select(today)}>今天</button>
    </div>
    <div className="month-grid">
      {Array.from(weekChars,c=><span key={c}>{c}</span>)}
      {Array.from({length:cells},(_,i)=>{
        const date=addDays(first,i)
        const has=tasks.some(t=>t.date===date)
        return <button className={date.slice(0,7)!==month.slice(0,7)?'adjacent':''} aria-pressed={date===day} aria-current={date===today?'date':undefined}
            key={date} onClick={()=>select(date)} aria-label={dateLabel(date)+weekday(date)+(has?'，有计划':'')}>
          <span>{localDay(date).getDate()}<i className={has?'marked':''}/></span></button>
      })}
    </div>
  </section>
}

function TaskRow({task,edit,toggle,showDate}:{task:Task;edit:()=>void;toggle:()=>void;showDate:boolean}) {
  return <li className={'task-row'+(task.done?' done':'')}>
    <button className="task-main" onClick={edit}>
      <CategoryIcon category={task.category} title={task.title}/>
      <span className="task-lines">
        <span className="task-name">{task.title}</span>
        <span className="task-info">
          {showDate?<CalendarDays/>:<Clock3/>}
          {showDate?dateLabel(task.date)+' ':''}{task.time||'全天'}
          <span className="sep">·</span><i data-c={task.category}/>{task.category}
          {task.remind&&!task.done&&<Bell className="row-bell" aria-label="已设置提醒"/>}
        </span>
      </span>
    </button>
    <button className="task-check" role="checkbox" aria-checked={task.done} aria-label={task.title} onClick={toggle}>
      <span>{task.done&&<Check size={17} strokeWidth={3.2}/>}</span>
    </button>
  </li>
}
const modes=['全部','待完成','已完成'] as const
const emptyFilter={mode:0,category:'' as Category|'',query:''}
type Filter=typeof emptyFilter

export function TaskList({day,today,tasks,edit,toggle,add}:Omit<CalendarProps,'select'>&{
  edit:(t:Task)=>void;toggle:(t:Task)=>void;add:()=>void
}) {
  const [filter,setFilter]=useState<Filter>(emptyFilter)
  const [draft,setDraft]=useState<Filter|null>(null)
  const keyword=filter.query.trim().toLowerCase()
  const active=!!(filter.category||keyword||filter.mode)
  const dayTasks=tasks.filter(t=>t.date===day)
  const done=dayTasks.filter(t=>t.done).length
  const progress=Math.round(done/(dayTasks.length||1)*100)
  const show=(keyword?tasks:dayTasks).filter(t=>
    (!filter.category||t.category===filter.category)&&
    (!filter.mode||t.done===(filter.mode===2))&&
    (!keyword||(t.title+' '+t.notes).toLowerCase().includes(keyword))
  ).sort((a,b)=>keyword&&a.date!==b.date?b.date.localeCompare(a.date):
    Number(a.done)-Number(b.done)||a.time.localeCompare(b.time,'en'))
  return <section className="task-list">
    <div className="list-head">
      <h2>{keyword?'搜索结果':day===today?'今日计划':dayName(day,today)+'计划'}</h2>
      <span className="ratio">{keyword?show.length+' 项':done+'/'+dayTasks.length}</span>
      <button aria-label="筛选和搜索计划" className={'icon-btn filter-button'+(active?' filtered':'')} onClick={()=>setDraft(filter)}><Sliders/></button>
    </div>
    {!keyword&&<div className="progress">
      <div className="progress-track" role="progressbar" aria-label="计划完成率" aria-valuenow={progress}>
        <div style={{width:progress+'%'}}/></div>
      <span>{progress}%</span>
    </div>}
    {active&&<button className="filter-summary" onClick={()=>setFilter(emptyFilter)} aria-label="清除筛选">
      <span>{[keyword?'全部日期 · '+filter.query:'',filter.category,filter.mode?modes[filter.mode]:''].filter(Boolean).join(' · ')}</span><b>清除</b>
    </button>}
    {show.length?<ul>{show.map(t=><TaskRow key={t.id} task={t} showDate={!!keyword} edit={()=>edit(t)} toggle={()=>toggle(t)}/>)}</ul>
      :<div className="list-empty">
        {active?<Search size={30}/>:<CalendarPlus size={30}/>}
        <p>{active?'没有符合条件的计划':'这一天还没有计划'}</p>
        <button onClick={active?()=>setFilter(emptyFilter):add} className="soft">{active?'清除筛选':'新建计划'} <ArrowRight size={16}/></button>
      </div>}
    {draft&&<Sheet title="筛选和搜索" onClose={()=>setDraft(null)}>
      <form className="filter-form" onSubmit={e=>{e.preventDefault();setFilter(draft);setDraft(null)}}>
        <label className="search"><Search size={18}/><input aria-label="搜索计划或备注" type="search" placeholder="在所有日期中搜索计划或备注" value={draft.query} onChange={e=>setDraft({...draft,query:e.target.value})}/></label>
        <h3>完成状态</h3>
        <div className="options">{modes.map((label,i)=><button key={label} type="button" aria-pressed={draft.mode===i} onClick={()=>setDraft({...draft,mode:i})}>{label}</button>)}</div>
        <h3>计划分类</h3>
        <div className="options">{(['',...categories] as const).map(c=><button key={c} type="button" aria-pressed={draft.category===c} onClick={()=>setDraft({...draft,category:c})}>{c||'全部'}</button>)}</div>
        <div className="actions"><button type="button" className="soft" onClick={()=>{setDraft(null);setFilter(emptyFilter)}}>重置</button><button className="primary">应用</button></div>
      </form>
    </Sheet>}
  </section>
}

export function Heading({tab,day,today,pick,bell}:{tab:string;day:string;today:string;pick:()=>void;bell:React.ReactNode}) {
  const label=dayName(day,today)
  const date=localDay(day)
  const isLong=label.length>2
  const headings:Record<string,[string,string]>={
    today:[label,isLong?date.getFullYear()+'年 '+weekday(day):dateLabel(day)+'  '+weekday(day)],
    calendar:['日历',dateLabel(day)+'  '+weekday(day)],
    focus:['专注','专注当下，积累更好的自己'],
    stats:['统计','回顾积累，看见更好的自己']
  }
  const [title,subtitle]=headings[tab]
  return <header className={'hero hero-'+tab}>
    <div className="hero-text">
      <h1>{tab==='today'?<button onClick={pick} className={isLong?'long-date':''} aria-label={'选择日期，'+title}>{title}<ChevronDown strokeWidth={2.8}/></button>:title}</h1>
      <p>{subtitle}</p>
    </div>
    {bell}
  </header>
}
