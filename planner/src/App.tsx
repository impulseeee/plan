import {Bars,Stopwatch} from './PlannerIcons'
import {useEffect,useRef,useState,useCallback} from 'react'
import {CalendarCheck, Calendar, Bell, Check, Plus} from 'lucide-react'
import {dateKey,getSaved,sampleTasks,save,pad,type Task,type Tab,type Session} from './model'
import {Week,Month,Heading,TaskList} from './Schedule'
import {Focus,useFocus} from './Focus'
import {Stats} from './Stats'
import {Sheet} from './Sheet'
import {Editor,NoticeSheet} from './PlannerSheets'
import {useReminders,useFocusAlarm} from './reminders'

const tabs=[
  ['today','今日',CalendarCheck],['calendar','日历',Calendar],
  ['focus','专注',Stopwatch],['stats','统计',Bars]
] as const
type Popup={kind:'edit';task?:Task}|{kind:'date'}|{kind:'notice'}|null

function Nav({tab,go,add,bell,timer}:{tab:Tab;go:(t:Tab)=>void;add:()=>void;bell:React.ReactNode;timer:string}) {
  return <div className="nav-wrap"><div className="nav-inner">
    <button aria-label="拾光首页" className="brand" onClick={()=>go('today')}><img src="./icon-192.png" alt=""/>拾光</button>
    <nav aria-label="主导航">{tabs.map(([id,label,Icon])=>
      <button key={id} className={'tab tab-'+id} aria-current={tab===id?'page':undefined} onClick={()=>go(id)}>
        <Icon strokeWidth={1.85}/>
        {id==='today'&&tab===id&&<span className="nav-checked"><Check strokeWidth={3.3}/></span>}
        <span>{id==='focus'&&timer?timer:label}</span>
      </button>)}
      <button aria-label="新建计划" className="add-mobile" onClick={add}><Plus size={28}/></button>
    </nav>
    <div className="nav-tools">{bell}<button className="primary new-btn" onClick={add}><Plus/>新建计划</button></div>
  </div></div>
}

export default function App() {
  const [today,setToday]=useState(()=>dateKey())
  const [day,setDay]=useState(today)
  const [tab,setTab]=useState<Tab>('today')
  const [tasks,setTasks]=useState(()=>getSaved<Task[]>('plans',()=>sampleTasks(today)))
  const [sessions,setSessions]=useState(()=>getSaved<Session[]>('sessions',()=>[]))
  const [popup,setPopup]=useState<Popup>(null)
  const [finished,setFinished]=useState<Session|null>(null)
  const [message,setMessage]=useState('')
  const [listKey,reset]=useState(0)
  const timeout=useRef<number>(undefined)

  const toast=useCallback((s:string)=>{
    window.clearTimeout(timeout.current)
    setMessage(s)
    timeout.current=window.setTimeout(()=>setMessage(''),3100)
  },[])
  const reminders=useReminders(tasks,toast)
  const focus=useFocus({tasks,sessions,today,toast,notify:reminders.notify,onFinish:s=>{
    setSessions(all=>all.some(x=>x.id===s.id)?all:[s,...all])
    setFinished(s)
  }})
  useFocusAlarm(reminders.active,reminders.exact,focus.alarmId,focus.alarmAt,focus.title)

  useEffect(()=>{
    if(!save('plans',tasks))toast('浏览器存储不可用，计划可能无法保存')
  },[tasks,toast])
  useEffect(()=>{
    if(!save('sessions',sessions))toast('存储空间不足，专注记录可能无法保存')
  },[sessions,toast])
  useEffect(()=>{
    function sync(e:StorageEvent) {
      if(!e.newValue)return
      if(e.key==='sg-plans')setTasks(getSaved('plans',()=>[]))
      if(e.key==='sg-sessions')setSessions(getSaved('sessions',()=>[]))
    }
    function rollover() {
      const next=dateKey()
      if(next!==today) {
        if(day===today&&tab==='today')setDay(next)
        setToday(next)
      }
    }
    const timer=setInterval(rollover,15000)
    document.addEventListener('visibilitychange',rollover)
    window.addEventListener('storage',sync)
    return ()=>{
      clearInterval(timer)
      document.removeEventListener('visibilitychange',rollover)
      window.removeEventListener('storage',sync)
    }
  },[day,today,tab])

  function go(dest:Tab) {
    setPopup(null)
    if(dest==='today')setDay(today)
    setTab(dest)
    reset(k=>k+1)
    window.scrollTo(0,0)
  }
  useEffect(()=>{
    const back=(e:Event)=>{
      if(document.querySelector('dialog[open]')||e.defaultPrevented)return
      if(tab!=='today'||day!==today){e.preventDefault();go('today')}
    }
    window.addEventListener('appback',back)
    return ()=>window.removeEventListener('appback',back)
  })
  function toggle(task:Task) {
    const next=tasks.map(t=>t.id===task.id?{...t,done:!t.done}:t)
    setTasks(next)
    const list=next.filter(t=>t.date===task.date)
    const count=list.filter(t=>t.done).length
    const all=count===list.length
    const label=task.date===today?'今日':'当天'
    if(all) {
      toast(label+'计划已全部完成，辛苦了！')
      if(task.date===today)reminders.notify('今日计划全部完成','今天的 '+count+' 项计划都完成了，辛苦了！')
    } else toast((task.done?'已恢复为待完成':'已完成')+' · '+label+'进度 '+count+'/'+list.length)
  }
  function saveTask(t:Task) {
    const exists=tasks.some(task=>task.id===t.id)
    setTasks(prev=>exists?prev.map(task=>task.id===t.id?t:task):[...prev,t])
    go(tab==='calendar'?'calendar':'today')
    setDay(t.date)
    toast((exists?'计划已更新':'计划已添加')+(t.remind&&!t.done?' · 已设提醒':''))
  }
  const close=()=>setPopup(null)
  const add=()=>setPopup({kind:'edit'})
  const edit=(task:Task)=>setPopup({kind:'edit',task})
  const select=(day:string)=>{setDay(day);reset(k=>k+1)}
  const bell=<button className="icon-btn bell" aria-label="提醒与设置" onClick={()=>setPopup({kind:'notice'})}><Bell/></button>
  const common={day,today,tasks,select}
  const linked=finished&&tasks.find(t=>!t.done&&t.id===finished.taskId)
  const timer=focus.active?pad(Math.floor(focus.remaining/60))+':'+pad(focus.remaining%60):''
  const toFocus=()=>go('focus')
  const sharedList=<TaskList key={listKey} {...common} edit={edit} toggle={toggle} add={add}/>
  return <>
    <Nav tab={tab} go={go} add={add} bell={bell} timer={timer}/>
    <main className="page">
      <Heading tab={tab} day={day} today={today} pick={()=>setPopup({kind:'date'})} bell={bell}/>
      {tab==='today'&&<div className="today-layout">
        <div className="agenda"><Week {...common}/>{sharedList}</div>
        <div className="aside"><Focus focus={focus} compact expand={toFocus}/></div>
      </div>}
      {tab==='calendar'&&<div className="calendar-layout"><Month {...common}/>{sharedList}</div>}
      {tab==='focus'&&<Focus focus={focus} expand={toFocus}/>}
      {tab==='stats'&&<div className="stats-area"><Stats tasks={tasks} sessions={sessions} today={today}/></div>}
    </main>
    {popup?.kind==='edit'&&<Editor item={popup.task} day={tab==='calendar'||tab==='today'?day:today} today={today} onClose={close}
      notifications={reminders} saveTask={saveTask}
      removeTask={t=>{setTasks(prev=>prev.filter(x=>x.id!==t.id));close();toast('计划已删除')}}
      link={t=>{focus.link(t.id);toFocus()}}/>}
    {popup?.kind==='date'&&<DatePicker {...common} onClose={close}/>}
    {popup?.kind==='notice'&&<NoticeSheet notifications={reminders} tasks={tasks} today={today} open={edit}
      clear={()=>{setTasks(prev=>prev.filter(t=>!t.sample));close();toast('已清除示例计划')}} onClose={close}/>}
    {finished&&!popup&&<Sheet title="专注已记录" onClose={()=>setFinished(null)}>
      <div className="finish-info"><Stopwatch/><h3>{finished.title}</h3><p>本次专注 {Math.floor(finished.seconds/60)?Math.floor(finished.seconds/60)+' 分钟 ':''}{finished.seconds%60?finished.seconds%60+' 秒':''}</p></div>
      {linked?<div className="actions"><button className="soft" onClick={()=>setFinished(null)}>暂不完成</button><button className="primary" onClick={()=>{toggle(linked);setFinished(null)}}>标记计划完成</button></div>
        :<button className="primary" onClick={()=>setFinished(null)}>知道了</button>}
    </Sheet>}
    <div role="status" aria-live="polite" className={'toast'+(message?' visible':'')}>{message}</div>
  </>
}
function DatePicker({day,today,tasks,select,onClose}:{day:string;today:string;tasks:Task[];select:(d:string)=>void;onClose:()=>void}) {
  const [date,setDate]=useState(day)
  return <Sheet title="选择日期" onClose={onClose}>
    <Month day={date} today={today} tasks={tasks} select={setDate}/>
    <button className="primary" onClick={()=>{select(date);onClose()}}>确定</button>
  </Sheet>
}
