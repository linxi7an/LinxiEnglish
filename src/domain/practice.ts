import {normalize,type Word} from './library.ts'
export function shuffled<T>(source:T[]):T[]{
 const out=[...source]
 for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]]}
 return out
}
export function choices(target:Word,all:Word[],reverse:boolean){
 const prompt=reverse?'meaning':'word',answer=reverse?'word':'meaning'
 const meanings=(w:Word)=>w.meaning.split(/[；;、，,／/]/).map(normalize).filter(Boolean)
 const collides=(a:Word,b:Word)=>normalize(a.word)===normalize(b.word)||meanings(a).some(v=>meanings(b).includes(v))
 const family=all.filter(w=>normalize(w[prompt])===normalize(target[prompt])||collides(w,target))
 const options:Word[]=[target]
 for(const w of shuffled(all)){
  if(!w.meaning.trim()||family.some(x=>collides(x,w))||options.some(x=>collides(x,w)))continue
  options.push(w);if(options.length===4)break
 }
 return shuffled(options.map(w=>w[answer]))
}
function distance(a:string,b:string){
 let row=Array.from({length:b.length+1},(_,i)=>i)
 for(let i=1;i<=a.length;i++){
  const next=[i]
  for(let j=1;j<=b.length;j++) next[j]=Math.min(row[j]+1,next[j-1]+1,row[j-1]+Number(a[i-1]!==b[j-1]))
  row=next
 }
 return row[b.length]
}
export function typingMetrics(items:{word:Word;given:string}[],ms:number){
 let chars=0,letters=0,matches=0
 for(const item of items){
  const a=normalize(item.word.word),b=normalize(item.given)
  chars+=Math.max(0,Math.min(a.length,b.length,Math.max(a.length,b.length)-distance(a,b)))
  const left=a.replace(/[^a-z]/g,''),right=b.replace(/[^a-z]/g,'')
  const n=Math.max(left.length,right.length);letters+=n;matches+=n-distance(left,right)
 }
 return {wpm:ms>0?Math.round(chars*12000/ms):0,accuracy:letters?Math.round(matches*100/letters):0}
}
