import {useCallback, useEffect, useState} from 'react'
import {uid, getSaved, save, type Task} from './model'

declare global {
  interface Window {
    ShiguangAndroid?: {
      enabled:()=>boolean
      requestPermission:()=>void
      openSettings:()=>void
      exactAllowed:()=>boolean
      requestExact:()=>void
      schedule:(id:string,timestamp:number,title:string,body:string)=>void
      cancel:(id:string)=>void
      notify:(id:string,title:string,body:string)=>void
    }
  }
}

export const native=window.ShiguangAndroid
export const canNotify=!!native||('Notification' in window&&window.isSecureContext)
const granted=()=>native?native.enabled():canNotify&&Notification.permission==='granted'
export const reminderAt=(t:Task)=>new Date(t.date+'T'+t.time+':00').getTime()
export const upcoming=(tasks:Task[])=>tasks.filter(t=>t.time&&t.remind&&!t.done&&reminderAt(t)>Date.now()).sort((a,b)=>reminderAt(a)-reminderAt(b))
const reminderId=(t:Task)=>'task-'+t.id+'-'+reminderAt(t)

async function push(title:string,body:string,id:string) {
  if(!granted()) return
  if(native) return native.notify(id,title,body)
  const settings={body,tag:id,icon:'./icon-192.png'}
  try {
    const registration=await navigator.serviceWorker?.getRegistration()
    if(registration?.active) await registration.showNotification(title,settings)
    else new Notification(title,settings)
  } catch { /* In-app notices also work without system notification access. */ }
}

export function useReminders(tasks:Task[],toast:(s:string)=>void) {
  const [enabled,setEnabled]=useState(()=>getSaved('notify',()=>false))
  const [allowed,setAllowed]=useState(granted)
  const [exact,setExact]=useState(()=>native?.exactAllowed()??false)
  const [asked,setAsked]=useState(false)

  const change=useCallback((on:boolean)=>{
    save('notify',on)
    setEnabled(on)
  },[])

  useEffect(()=>{
    const refresh=()=>{
      setAllowed(granted())
      setExact(native?.exactAllowed()??false)
    }
    window.addEventListener('notificationchange',refresh)
    window.addEventListener('focus',refresh)
    return ()=>{
      window.removeEventListener('notificationchange',refresh)
      window.removeEventListener('focus',refresh)
    }
  },[])
  const active=enabled&&allowed
  const toggle=async()=>{
    if(active) return change(false)
    if(!canNotify) return
    change(true)
    if(!granted()) {
      if(native) {
        if(asked) native.openSettings()
        else native.requestPermission()
      } else {
        try { await Notification.requestPermission() } catch { /* use in-page reminders */ }
      }
      setAsked(true)
    }
    setAllowed(granted())
  }
  const notify=useCallback((title:string,body:string,id:string=uid())=>{
    if(active) void push(title,body,id)
  },[active])

  useEffect(()=>{
    if(!native) return
    const next=active?upcoming(tasks):[]
    const ids=next.map(reminderId)
    const last=getSaved<string[]>('scheduled',()=>[])
    for(const id of last) if(!ids.includes(id)) native.cancel(id)
    next.forEach(t=>native.schedule(reminderId(t),reminderAt(t),'计划提醒',t.title+' · '+t.time))
    save('scheduled',ids)
  },[tasks,active,exact])

  useEffect(()=>{
    function check() {
      const now=Date.now()
      const seen=getSaved<string[]>('reminded',()=>[])
      const due=tasks.filter(t=>t.time&&t.remind&&!t.done&&reminderAt(t)<=now&&now-reminderAt(t)<12*3600000&&!seen.includes(reminderId(t)))
      if(!due.length) return
      save('reminded',[...seen,...due.map(reminderId)].slice(-500))
      const text=due.length>1?due.length+' 项计划到时间了':due[0].title+' · '+due[0].time
      toast('计划提醒  '+text)
      notify('计划提醒',text,reminderId(due[0]))
    }
    check()
    const id=setInterval(check,2000)
    document.addEventListener('visibilitychange',check)
    return ()=>{clearInterval(id);document.removeEventListener('visibilitychange',check)}
  },[tasks,notify,toast])
  return {active,enabled,toggle,notify,exact,asked}
}

export function useFocusAlarm(active:boolean,exact:boolean,id:string,at:number,title?:string) {
  useEffect(()=>{
    if(!native) return
    const last=getSaved('focus-alarm',()=>'')
    const next=active&&at>Date.now()?id:''
    if(last&&next!==last) native.cancel(last)
    if(next) native.schedule(next,at,'专注结束',(title||'自由专注')+' · 专注时间到了')
    save('focus-alarm',next)
  },[active,id,at,title,exact])
}
