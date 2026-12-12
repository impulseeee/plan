import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Sheet({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}) {
  const ref=useRef<HTMLDialogElement>(null)
  const label=useId()
  const close=useRef(onClose)
  close.current=onClose
  useLayoutEffect(()=>{
    const dialog=ref.current!
    const focus=document.activeElement as HTMLElement|null
    const oldOverflow=document.body.style.overflow
    document.body.style.overflow='hidden'
    dialog.showModal()
    const back=(event:Event)=>{
      if(!event.defaultPrevented&&Array.from(document.querySelectorAll('dialog[open]')).at(-1)===dialog) {
        event.preventDefault()
        close.current()
      }
    }
    window.addEventListener('appback',back)
    return ()=>{
      window.removeEventListener('appback',back)
      dialog.close()
      document.body.style.overflow=oldOverflow
      focus?.focus({preventScroll:true})
    }
  },[])
  return <dialog className="sheet" ref={ref} aria-labelledby={label} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===ref.current)onClose()}}>
    <div className="sheet-in">
      <div className="sheet-handle"/>
      <div className="sheet-heading"><h2 id={label}>{title}</h2><button aria-label="关闭" type="button" className="icon-btn" onClick={onClose}><X size={22}/></button></div>
      {children}
    </div>
  </dialog>
}
