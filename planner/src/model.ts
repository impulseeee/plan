export const categories=['学习','工作','运动','生活','其他'] as const
export type Category=(typeof categories)[number]
export type Task={
  id:string; title:string; date:string; time:string; category:Category
  done:boolean; notes:string; remind:boolean; sample?:boolean
}
export type Session={id:string;title:string;taskId?:string;seconds:number;endedAt:number;date:string}
export type Tab='today'|'calendar'|'focus'|'stats'
export const pad=(n:number)=>String(n).padStart(2,'0')
export const weekChars='一二三四五六日'
export const uid=()=>crypto.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2)
export function dateKey(d=new Date()) {
  return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())
}
export const localDay=(date:string)=>new Date(date+'T12:00:00')
export function addDays(date:string,n:number) {
  const d=localDay(date)
  d.setDate(d.getDate()+n)
  return dateKey(d)
}
export function weekStart(date:string) {
  return addDays(date,-(localDay(date).getDay()+6)%7)
}
export function monthShift(date:string,n:number) {
  const d=localDay(date)
  d.setDate(1)
  d.setMonth(d.getMonth()+n)
  return dateKey(d)
}
export function dateLabel(date:string, year=false) {
  const d=localDay(date)
  return (year?d.getFullYear()+'年':'')+(d.getMonth()+1)+'月'+d.getDate()+'日'
}
export const weekday=(date:string)=>'星期'+weekChars[(localDay(date).getDay()+6)%7]
export function dayName(day:string,today:string) {
  const ds=['昨天','今天','明天','后天']
  return ds[[-1,0,1,2].findIndex(delta=>addDays(today,delta)===day)]||dateLabel(day)
}
export function sampleTasks(now:string):Task[] {
  const task=(title:string,time:string,category:Category,done=false,date=now):Task=>({
    id:uid(),title,time,category,done,date,notes:'',sample:true,remind:false,
  })
  const sample=[
    task('阅读《小王子》','10:00','学习'),task('整理项目提案','14:00','工作'),
    task('傍晚慢跑','18:30','运动'),task('喝一杯温水','08:00','生活',true),
    task('晨间拉伸','08:30','运动',true)
  ]
  const start=weekStart(now)
  ;(['本周待办梳理','练习英语听力','整理书桌','公园散步'] as const).forEach((title,i)=>{
    const day=addDays(start,i*2)
    if(day!==now) sample.push(task(title,['09:00','19:30','16:00','13:00'][i],(['工作','学习','生活','运动'] as const)[i],day<now,day))
  })
  return sample
}
export function getSaved<T>(key:string, init:()=>T):T {
  try {
    const value=localStorage.getItem('sg-'+key)
    if(value) return JSON.parse(value)
  } catch { /* storage may be disabled */ }
  return init()
}
export function save<T>(key:string,value:T) {
  try {
    localStorage.setItem('sg-'+key,JSON.stringify(value))
    return true
  } catch { return false }
}
