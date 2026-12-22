import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
export function Dialog({title,onClose,children,className}:{title:string;onClose:()=>void;children:ReactNode;className?:string}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const el=ref.current;el?.showModal();return ()=>el?.close()},[])
 return <dialog ref={ref} className={className} onCancel={e=>{e.preventDefault();onClose()}} aria-label={title}>
   <header><h2>{title}</h2><button className="icon" aria-label="關閉" onClick={onClose}><X/></button></header>{children}</dialog>
}
