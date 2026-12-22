import {useEffect,useRef,useState} from 'react'
import {Play,Pause,SkipBack,SkipForward,RotateCcw,AudioLines} from 'lucide-react'
import {type Word,type Answer} from '../domain/library'
import {cancelSpeech,speak} from '../services/speech'
import {shuffled} from '../domain/practice'
export function Player({words,paper,finish}:{words:Word[];paper:boolean;finish:(a:Answer[])=>Promise<void>}){
 const [order,setOrder]=useState(()=>paper?shuffled(words):[...words]),[index,setIndex]=useState(0),[active,playing]=useState(false)
 const [rate,setRate]=useState(1),[gap,setGap]=useState(3),[repeat,setRepeat]=useState(1),[english,en]=useState(true),[chinese,zh]=useState(false)
 const [hidden,hide]=useState(paper),[loop,setLoop]=useState(false),[random,setRandom]=useState(false),[review,setReview]=useState(false),[wrong,mark]=useState<string[]>([]),[error,report]=useState('')
 const token=useRef(0),heard=useRef<Word[]>([]),timer=useRef<number|undefined>(undefined),release=useRef<(() => void)|null>(null),opts=useRef({rate,gap,repeat,english,chinese,loop,random})
 opts.current={rate,gap,repeat,english,chinese,loop,random}
 function stop(){token.current++;window.clearTimeout(timer.current);release.current?.();release.current=null;cancelSpeech();playing(false)}
 useEffect(()=>{const change=()=>{if(document.hidden)stop()};document.addEventListener('visibilitychange',change);return()=>{token.current++;window.clearTimeout(timer.current);release.current?.();release.current=null;cancelSpeech();document.removeEventListener('visibilitychange',change)}},[])
 async function run(start:number,single=false){
  stop();report('');const generation=token.current;playing(true)
  let sequence=order,i=start
  try{
   while(generation===token.current){
    setIndex(i);const w=sequence[i]
    for(let n=0;n<opts.current.repeat;n++){
     const o=opts.current
     if(!o.english&&!o.chinese)throw new Error('請選擇至少一種朗讀內容。')
     if(o.english)await speak(w.word,'en-US',o.rate)
     if(generation!==token.current)return
     if(o.chinese){if(!w.meaning)throw new Error('這個單字尚未填寫中文意思。');await speak(w.meaning,'zh-TW',o.rate)}
     if(generation!==token.current)return
     if(paper&&!heard.current.some(p=>p.id===w.id))heard.current.push(w)
    }
    if(single)break
    if(i===sequence.length-1){
     if(!opts.current.loop){if(paper)setReview(true);break}
     if(opts.current.random){sequence=shuffled(sequence);setOrder(sequence)}i=0
    }else i++
    await new Promise<void>(resolve=>{release.current=resolve;timer.current=window.setTimeout(resolve,opts.current.gap*1000)})
   }
  }catch(e){if(generation===token.current)report((e as Error).message)}
  finally{if(generation===token.current)playing(false)}
 }
 function move(next:number){const resume=active;stop();setIndex(next);if(resume)void run(next)}
 if(review)return <section className="panel"><h2>紙筆聽寫核對</h2><p>依首次成功播放的順序，勾選寫錯的單字。已播放 {heard.current.length}／{words.length} 題。</p>{heard.current.map((w,i)=><label className="check row" key={w.id}><input type="checkbox" checked={wrong.includes(w.id)} onChange={e=>mark(e.target.checked?[...wrong,w.id]:wrong.filter(id=>id!==w.id))}/>{i+1}. {w.word}　{w.meaning}</label>)}<button className="primary" onClick={()=>void finish(heard.current.map(w=>({word:w,prompt:'英文發音',given:wrong.includes(w.id)?'紙筆自評答錯':'紙筆自評答對',correct:!wrong.includes(w.id)}))).catch(e=>report(e.message))}>確認成績</button><p role="status">{error}</p></section>
 const w=order[index]
 return <section className="panel"><div className="player"><AudioLines/><p>{index+1} / {order.length}</p><h2>{hidden?'第 '+(index+1)+' 個單字':w.word}</h2>{!hidden&&<p>{w.meaning}</p>}
 <div className="actions"><button aria-label="上一個" disabled={!index} onClick={()=>move(index-1)}><SkipBack/></button><button className="primary" onClick={()=>active?stop():void run(index)}>{active?<Pause/>:<Play/>}{active?'暫停':'播放'}</button><button aria-label="下一個" disabled={index===order.length-1} onClick={()=>move(index+1)}><SkipForward/></button><button onClick={()=>void run(index,true)}><RotateCcw/>重播</button></div></div>
 <details><summary>速度調整　{rate}× · {gap} 秒 · {repeat} 次</summary><div className="formgrid">{[['播放速度',rate,setRate,.75,1.25,.05],['單字間隔（秒）',gap,setGap,0,30,1],['每字重複次數',repeat,setRepeat,1,5,1]].map(([title,val,set,min,max,step])=><label key={String(title)}>{String(title)}<input type="number" value={Number(val)} min={Number(min)} max={Number(max)} step={Number(step)} onChange={e=>(set as (v:number)=>void)(Math.max(Number(min),Math.min(Number(max),Number(e.target.value))))}/></label>)}</div></details>
 {!paper&&<div className="checks">{[['朗讀英文',english,en],['朗讀中文',chinese,zh],['隱藏文字',hidden,hide],['整份循環',loop,setLoop]].map(([label,value,fn])=><label className="check" key={String(label)}><input type="checkbox" checked={Boolean(value)} onChange={e=>(fn as (x:boolean)=>void)(e.target.checked)}/>{String(label)}</label>)}<label className="check"><input type="checkbox" checked={random} onChange={e=>{stop();setRandom(e.target.checked);setOrder(e.target.checked?shuffled(words):[...words]);setIndex(0)}}/>隨機播放</label></div>}
 {paper&&<button disabled={!heard.current.length} onClick={()=>{stop();setReview(true)}}>結束並核對已播放題目</button>}<p role="status">{error}</p></section>
}
