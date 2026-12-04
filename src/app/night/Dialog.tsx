import {useEffect,useRef,type ReactNode} from 'react'

export function Dialog({title,close,children}:{title:string;close?:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog=ref.current!,previous=document.activeElement
    dialog.showModal()
    const focusFirst=()=>dialog.querySelector<HTMLElement>('input,textarea,button')?.focus({preventScroll:true})
    focusFirst()
    const frame=requestAnimationFrame(()=>{if(!dialog.contains(document.activeElement))focusFirst()})
    return ()=>{
      cancelAnimationFrame(frame);dialog.close()
      const target=previous instanceof HTMLElement && previous.isConnected && previous!==document.body
        ? previous : document.querySelector<HTMLElement>('.night-list')
      target?.focus({preventScroll:true})
    }
  },[])
  return <dialog className="night-dialog" ref={ref} aria-label={title} onCancel={e=>{e.preventDefault();close?.()}}>
    <h2>{title}</h2>{children}
    {close && <button className="dialog-x" aria-label="닫기" onClick={close}>×</button>}
  </dialog>
}
