import { useState } from 'react'
import { Bell, CalendarDays, ChevronRight, Clock3, FileText, Timer, Trash2, X, AlarmClock, CheckCheck } from 'lucide-react'
import {categories, dayName, uid, dateLabel, type Task} from './model'
import {Sheet} from './Sheet'
import {CategoryIcon} from './CategoryIcon'
import {canNotify, native, reminderAt, upcoming, type useReminders} from './reminders'

type ReminderState=ReturnType<typeof useReminders>
type EditorProps={
  item?:Task;day:string;today:string; onClose:()=>void
  saveTask:(t:Task)=>void;removeTask:(t:Task)=>void; link:(task:Task)=>void
  notifications:ReminderState
}

function Switch({label,on,change}:{label:string;on:boolean;change:()=>void}) {
  return <button type="button" className="switch" role="switch" aria-label={label} aria-checked={on} onClick={change}><span/></button>
}

export function Editor({item,day,today,onClose,saveTask,removeTask,link,notifications}:EditorProps) {
  const [task,set]=useState<Task>(()=>item?{...item,remind:item.remind&&reminderAt(item)>Date.now()}:{id:uid(),title:'',date:day,time:'',done:false,category:'学习',notes:'',remind:false})
  const [error,setError]=useState('')
  const [confirm,setConfirm]=useState(false)
  const elapsedReminder=!!(item?.remind&&task.time===item.time&&task.date===item.date&&reminderAt(task)<=Date.now())
  const patch=(p:Partial<Task>)=>{setError('');set({...task,...p})}
  const submit=(focus=false)=>{
    if(!task.title.trim())return setError('请填写计划名称')
    if(!task.date||task.date.length!==10)return setError('请选择有效日期')
    if(task.remind&&!task.done) {
      if(!task.time)return setError('请先设置提醒时间')
      if(reminderAt(task)<=Date.now()&&!elapsedReminder)return setError('提醒时间已过，请调整日期或时间，或关闭提醒')
    }
    const result={...task,remind:task.remind&&!elapsedReminder,title:task.title.trim(),notes:task.notes.trim(),sample:false}
    saveTask(result)
    if(focus)link(result)
  }
  if(confirm&&item)return <Sheet title="删除计划？" onClose={()=>setConfirm(false)}>
    <p className="muted-copy">将删除「{item.title}」，已保存的专注记录会保留。</p>
    <div className="actions"><button className="soft" onClick={()=>setConfirm(false)}>取消</button><button className="danger" onClick={()=>removeTask(item)}>确认删除</button></div>
  </Sheet>
  return <Sheet title={item?'编辑计划':'新建计划'} onClose={onClose}>
    <form className="editor" onSubmit={e=>{e.preventDefault();submit()}}>
      <input name="title" className="title-input" aria-label="计划名称" placeholder="计划做什么？" maxLength={90} value={task.title} onChange={e=>patch({title:e.target.value})}/>
      <div className="category-pick" role="group" aria-label="计划分类">
        {categories.map(c=><button key={c} type="button" aria-pressed={task.category===c} onClick={()=>patch({category:c})}>
          <CategoryIcon category={c}/>{c}
        </button>)}
      </div>
      <label className="form-row">
        <CalendarDays/>日期
        <span className="form-value">{task.date?(task.date.slice(0,4)!==today.slice(0,4)?dateLabel(task.date,true):dayName(task.date,today)):'选择日期'}<ChevronRight/></span>
        <input type="date" aria-label="计划日期" min="1900-01-01" max="9999-12-31" value={task.date} onChange={e=>patch({date:e.target.value})} onClick={openPicker}/>
      </label>
      <div className="form-time">
        <label className="form-row">
          <Clock3/>时间
          <span className="form-value">{task.time||'未设置'}<ChevronRight/></span>
          <input type="time" aria-label="计划时间" value={task.time} onChange={e=>patch({time:e.target.value,...(!e.target.value?{remind:false}:{})})} onClick={openPicker}/>
        </label>
        {task.time&&<button type="button" className="clear-time" aria-label="清除时间" onClick={()=>patch({time:'',remind:false})}><X size={16}/></button>}
      </div>
      <div className="form-row">
        <Bell/>提醒
        <span className="form-value"><Switch label="计划提醒" on={task.remind&&!elapsedReminder} change={()=>elapsedReminder?setError('这次提醒已到期。如需再次提醒，请先调整日期或时间。'):patch({remind:!task.remind})}/></span>
      </div>
      {task.remind&&!elapsedReminder&&!task.done&&!notifications.active&&<div className="inline-info">
        {task.time?'当前仅在应用内提醒。':'请先选择时间。'}
        {canNotify&&<button type="button" onClick={notifications.toggle}>{notifications.asked&&!native?'请在浏览器中允许通知':'开启系统通知'}</button>}
      </div>}
      <label className="note-field">
        <span><FileText/>备注</span>
        <textarea placeholder="添加备注（可选）" value={task.notes} maxLength={1000} rows={2} onChange={e=>patch({notes:e.target.value})}/>
      </label>
      {error&&<p role="alert" className="error">{error}</p>}
      <button type="submit" className="primary">{item?'保存修改':'保存计划'}</button>
      {item&&<div className="edit-footer">
        {!task.done&&<button type="button" onClick={()=>submit(true)}><Timer size={18}/>保存并前往专注</button>}
        <button className="remove" type="button" onClick={()=>setConfirm(true)}><Trash2 size={17}/>删除计划</button>
      </div>}
    </form>
  </Sheet>
}

function openPicker(e:React.MouseEvent<HTMLInputElement>) {
  try { e.currentTarget.showPicker?.() } catch { /* browser handles a normal input click */ }
}

export function NoticeSheet({notifications,tasks,today,open,clear,onClose}:{notifications:ReminderState;tasks:Task[];today:string;open:(t:Task)=>void;clear:()=>void;onClose:()=>void}) {
  const [confirm,setConfirm]=useState(false)
  const due=upcoming(tasks)
  const todays=tasks.filter(t=>t.date===today)
  const count=todays.filter(t=>t.done).length
  if(confirm)return <Sheet title="清除示例计划？" onClose={()=>setConfirm(false)}>
    <p className="muted-copy">只移除首次使用时提供的示例。你新建或编辑过的计划和专注记录都会保留。</p>
    <div className="actions"><button className="soft" onClick={()=>setConfirm(false)}>取消</button><button className="danger" onClick={clear}>确认清除</button></div>
  </Sheet>
  return <Sheet title="提醒与设置" onClose={onClose}>
    <div className="notice-list">
      <div className="notice-line"><CheckCheck/> 今日进度 <span>已完成 {count} / {todays.length} 项</span></div>
      <div className="notice-line"><Bell/> 系统通知 {canNotify?<Switch label="系统通知" on={notifications.active} change={notifications.toggle}/>:<span>当前环境不支持</span>}</div>
      <p className="small-copy">{notifications.enabled&&!notifications.active?(native?'请在系统设置中允许拾光发送通知。':'请在浏览器的网站权限中允许通知。'):'通知包括计划到点、当日计划全部完成和专注结束。'}
      {!native&&'网页关闭或被系统暂停时，提醒可能延迟。'}</p>
      {native&&notifications.active&&<div className="notice-line"><AlarmClock/> 准时提醒 {notifications.exact?<span>已开启</span>:<button className="text-blue" onClick={()=>native?.requestExact()}>去设置</button>}</div>}
      <h3>即将提醒</h3>
      {due.length?due.map(t=><button className="reminder" key={t.id} onClick={()=>open(t)}><span>{t.title}</span><small>{dayName(t.date,today)} {t.time}</small><ChevronRight size={18}/></button>):<p className="small-copy">还没有待提醒的计划。在计划里选择时间并打开提醒即可。</p>}
      <h3>本机数据</h3>
      <p className="small-copy">计划和专注记录仅保存在{native?'这台设备':'当前浏览器'}。清除{native?'应用数据或卸载应用':'网站数据'}也会清除记录。</p>
      {tasks.some(t=>t.sample)&&<button className="clear-samples" onClick={()=>setConfirm(true)}>清除示例计划</button>}
    </div>
  </Sheet>
}
