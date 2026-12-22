import {useEffect,useRef,useState} from 'react'
import {Volume2,ChevronLeft,ChevronRight} from 'lucide-react'
import {normalize,type Library,type Command,type Word,type Answer,type Session} from '../domain/library'
import {choices,shuffled,typingMetrics} from '../domain/practice'
import {speak,cancelSpeech} from '../services/speech'
import {Player} from './Player'
export const modes=['單字卡','循環播放','紙筆聽寫','選擇題測驗','拼字測驗','盲打練習']
type Props={mode:string;words:Word[];db:Library;scope:string;save:(...c:Command[])=>Promise<void>;back:()=>void}
function Cards({words,db,save}:{words:Word[];db:Library;save:Props['save']}){
 const [i,set]=useState(0),[flip,turn]=useState(false),[reverse,rev]=useState(false),[mark,rate]=useState(false),[message,report]=useState('')
 const touch=useRef(0),suppress=useRef(false)
 function move(d:number){set(n=>Math.max(0,Math.min(words.length-1,n+d)));turn(false)}
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.target as HTMLElement).closest('input,select,button,textarea'))return
 if(e.code==='Space'){e.preventDefault();turn(v=>!v)}if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1)}
 window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[words.length])
 const w=words[i],english=reverse===flip
 return <section className="panel"><div className="actions"><label>方向<select value={Number(reverse)} onChange={e=>{rev(Boolean(Number(e.target.value)));turn(false)}}><option value={0}>英翻中</option><option value={1}>中翻英</option></select></label><label className="check"><input type="checkbox" checked={mark} onChange={e=>rate(e.target.checked)}/>標記熟悉程度</label></div><button className="flash" onTouchStart={e=>{touch.current=e.touches[0].clientX;suppress.current=false}} onTouchEnd={e=>{const d=e.changedTouches[0].clientX-touch.current;if(Math.abs(d)>45){suppress.current=true;move(d<0?1:-1)}}} onClick={()=>{if(!suppress.current)turn(!flip);suppress.current=false}}><small>{i+1} / {words.length}</small><strong>{english?w.word:w.meaning||'詞義待補'}</strong><span>{english?[w.pos,w.kk].filter(Boolean).join('　'):'繁體中文'}</span><small>點擊翻面</small></button><div className="actions"><button disabled={!i} onClick={()=>move(-1)}><ChevronLeft/>上一張</button><button onClick={()=>{cancelSpeech();void speak(w.word,'en-US').catch(e=>report(e.message))}}><Volume2/>發音</button><button disabled={i+1===words.length} onClick={()=>move(1)}>下一張<ChevronRight/></button></div>{mark&&<div className="actions">{['不會','不熟悉','熟悉'].map((t,n)=><button key={t} aria-pressed={db.familiarity[w.id]===n} onClick={()=>void save({type:'familiarity',id:w.id,level:n}).catch(e=>report(e.message))}>{t}</button>)}</div>}<p role="status">{message}</p></section>
}
export function Study({mode,words,db,scope,save,back}:Props){
 const [phase,setPhase]=useState<'setup'|'run'|'result'>('setup'),[limit,setLimit]=useState(10),[range,setRange]=useState('all'),[variant,setVariant]=useState('default')
 const [immediate,setImmediate]=useState(false),[correction,setCorrection]=useState(false),[retest,setRetest]=useState(true),[error,report]=useState('')
 const [items,setItems]=useState<Word[]>([]),[options,setOptions]=useState<string[][]>([]),[answers,setAnswers]=useState<Answer[]>([]),[given,input]=useState(''),[solution,correctInput]=useState('')
 const [feedback,showFeedback]=useState(false),[pos,setPos]=useState(0),[result,setResult]=useState<Session|null>(null),[full,expand]=useState(false),[saving,setSaving]=useState(false)
 const clock=useRef<number|null>(null),elapsed=useRef(0),started=useRef(false),sessionId=useRef(''),committing=useRef(false)
 const reverse=variant==='reverse',copy=mode==='盲打練習'&&variant==='copy',audio=variant==='default'&&['拼字測驗','盲打練習'].includes(mode)
 const w=items[pos]
 const listen=(word:Word)=>{cancelSpeech();void speak(word.word,'en-US').catch(e=>report(e.message))}
 function start(subset?:Word[]){
  let list=subset??words.filter(w=>range==='mistakes'?db.stats[w.id]?.mistake:range==='unfamiliar'?[0,1].includes(db.familiarity[w.id]):true)
  if(!list.length){report('這個範圍目前沒有可練習的單字。');return}
  list=shuffled(list)
  const pairs=list.map(word=>({word,options:mode==='選擇題測驗'?choices(word,db.words,reverse):[]}))
    .filter(p=>mode==='選擇題測驗'?(p.word.meaning&&p.options.length>=2):variant==='reverse'?p.word.meaning:true)
  const pick=!subset&&range==='random'?pairs.slice(0,limit):pairs
  if(!pick.length){report('詞義或有效選項不足，請擴充單字庫或改用其他模式。');return}
  setItems(pick.map(p=>p.word));setOptions(pick.map(p=>p.options));setAnswers([]);setPos(0);input('');correctInput('');showFeedback(false);setResult(null);expand(false)
  clock.current=null;elapsed.current=0;started.current=false;sessionId.current=crypto.randomUUID();setPhase('run')
  report(pairs.length<list.length?'已略過詞義或有效選項不足的題目。':'')
  if(audio)listen(pick[0].word)
 }
 useEffect(()=>{function visibility(){if(document.hidden && clock.current!==null){elapsed.current+=performance.now()-clock.current;clock.current=null}else if(!document.hidden&&started.current&&clock.current===null)clock.current=performance.now()}
 document.addEventListener('visibilitychange',visibility);return()=>{cancelSpeech();document.removeEventListener('visibilitychange',visibility)}},[])
 async function finish(done:Answer[]){
  if(committing.current)return
  committing.current=true;setSaving(true)
  const record:Session={id:sessionId.current,mode:copy?'盲打練習（跟打）':mode,scope,date:new Date().toISOString(),answers:done,scoring:!copy,...(mode==='盲打練習'?typingMetrics(done,elapsed.current):{})}
  try{await save({type:'session',session:record});setResult(record);setPhase('result');report('')}
  catch(e){report((e as Error).message);throw e}finally{committing.current=false;setSaving(false)}
 }
 function next(done:Answer[]){
  if(pos+1===items.length){void finish(done).catch(()=>{});return}
  setPos(pos+1);input('');correctInput('');showFeedback(false);if(audio)listen(items[pos+1])
 }
 function submit(value:string){
  if(!value.trim()||saving)return
  if(clock.current!==null)elapsed.current+=performance.now()-clock.current
  started.current=false;clock.current=null
  const expected=mode==='選擇題測驗'&&!reverse?w.meaning:w.word
  const a={word:w,prompt:audio?'英文發音':copy?w.word:mode==='選擇題測驗'&&!reverse?w.word:w.meaning,given:value,correct:normalize(value)===normalize(expected)}
  const done=[...answers.slice(0,pos),a];setAnswers(done);report('')
  if(immediate){showFeedback(true)}else next(done)
 }
 if(!words.length&&(phase==='setup'||mode==='單字卡'||mode==='循環播放'))return <p>此範圍暫無可練習的單字。</p>
 if(mode==='單字卡')return <Cards words={words} db={db} save={save}/>
 if(mode==='循環播放')return <Player words={words} paper={false} finish={finish}/>
 if(phase==='result'&&result){
  const wrong=result.answers.filter(a=>!a.correct),total=result.answers.length
  return <section className="panel"><h2>測驗結果</h2><strong className="score">{Math.round((total-wrong.length)*100/total)} 分</strong><p>共 {total} 題，答對 {total-wrong.length} 題，答錯 {wrong.length} 題。</p>{result.wpm!=null&&<p>{result.wpm} WPM · 字母準確率 {result.accuracy}%</p>}<p>{result.scoring?'錯題本與學習紀錄已更新。':'跟打練習已記錄。'}</p><button onClick={()=>expand(!full)}>{full?'只看錯題':'完整作答紀錄'}</button>{(full?result.answers:wrong).map(a=><p key={a.word.id}><b>{a.correct?'答對':'答錯'} · {a.word.word}</b>　{a.word.meaning}<br/>你的答案　{a.given}</p>)}{correction&&!immediate&&wrong.length>0&&<details><summary>錯題訂正</summary>{wrong.map(a=><Correction key={a.word.id} value={mode==='選擇題測驗'&&!reverse?a.word.meaning:a.word.word}/>)}</details>}<footer>{retest&&wrong.length>0&&<button onClick={()=>start(wrong.map(a=>a.word))}>重測錯題</button>}<button className="primary" onClick={back}>返回單字庫</button></footer></section>
 }
 if(phase==='setup')return <section className="panel"><h2>練習設定</h2><label>測驗範圍<select value={range} onChange={e=>setRange(e.target.value)}><option value="all">範圍內全部單字</option><option value="random">隨機指定數量</option><option value="mistakes">錯題</option><option value="unfamiliar">不會或不熟悉</option></select></label>{range==='random'&&<label>題數<input type="number" min="1" max={words.length} value={limit} onChange={e=>setLimit(Math.max(1,Math.floor(Number(e.target.value))))}/></label>}
 {mode!=='紙筆聽寫'&&<><label>出題方式<select value={variant} onChange={e=>setVariant(e.target.value)}><option value="default">{mode==='選擇題測驗'?'英文翻中文':'純英文發音'}</option><option value="reverse">中文翻英文</option>{mode==='盲打練習'&&<option value="copy">跟打英文原文</option>}</select></label><label className="check"><input type="checkbox" checked={immediate} onChange={e=>setImmediate(e.target.checked)}/>即時批改</label><label className="check"><input type="checkbox" checked={correction} onChange={e=>setCorrection(e.target.checked)}/>錯題訂正</label></>}<label className="check"><input type="checkbox" checked={retest} onChange={e=>setRetest(e.target.checked)}/>完成後提供錯題重測</label><footer><button className="primary" onClick={()=>start()}>開始{mode}</button></footer><p role="status">{error}</p></section>
 if(mode==='紙筆聽寫')return <Player words={items} paper finish={finish}/>
 const expected=mode==='選擇題測驗'&&!reverse?w.meaning:w.word
 return <section className="panel"><small>第 {pos+1} 題／共 {items.length} 題</small><h2 className="question">{audio?'聽發音，輸入英文':copy?w.word:mode==='選擇題測驗'&&!reverse?w.word:w.meaning}</h2>{mode!=='選擇題測驗'&&<button onClick={()=>listen(w)}><Volume2/>英文發音</button>}
 {!feedback?(mode==='選擇題測驗'?<div className="optiongrid">{options[pos].map(o=><button disabled={saving} key={o} onClick={()=>submit(o)}>{o}</button>)}</div>:<form onSubmit={e=>{e.preventDefault();submit(given)}}><label>你的答案<input key={pos} autoFocus autoCapitalize="none" autoComplete="off" spellCheck={false} value={given} onPaste={e=>{if(mode==='盲打練習')e.preventDefault()}} onChange={e=>{input(e.target.value);if(clock.current===null){started.current=true;clock.current=performance.now()}}}/></label><button className="primary" disabled={saving||!given.trim()}>提交</button></form>):<div><h3>{answers[pos].correct?'答對了':'答錯了'}</h3><p>正確答案　{expected}</p>{correction&&!answers[pos].correct&&<label>輸入正確答案訂正<input value={solution} onChange={e=>correctInput(e.target.value)}/></label>}<button disabled={saving||(correction&&!answers[pos].correct&&normalize(solution)!==normalize(expected))} onClick={()=>next(answers)}>{pos+1===items.length?'完成測驗':'下一題'}</button></div>}<p role="status">{error}</p></section>
}
function Correction({value}:{value:string}){const [text,set]=useState('');return <label>{value}<input value={text} onChange={e=>set(e.target.value)}/>{text&&normalize(text)===normalize(value)?'已訂正':''}</label>}
