import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blankLibrary, applyCommand, scopeWords } from './library.ts'
import { parseWords, exportCsv } from './files.ts'
test('同詞跨集合共用，刪除資料夾提升子項，保留單字',()=>{
 let db=blankLibrary()
 const w=parseWords('take off')[0]
 db=applyCommand(db,{type:'folder',item:{id:'f',name:'段考',parent:null}})
 for(const id of ['a','b']){
  db=applyCommand(db,{type:'set',item:{id,name:id,parent:'f'}})
  db=applyCommand(db,{type:'import',words:[{...w,id}],setId:id})
 }
 assert.equal(scopeWords(db,{type:'folder',id:'f'}).length,1)
 db=applyCommand(db,{type:'removeFolder',id:'f'})
 assert.equal(db.sets[0].parent,null);assert.equal(db.words.length,1)
})
test('重送作答只記一次，跟打不更新錯題，連對三次移除',()=>{
 const w=parseWords('book')[0]
 let db=applyCommand(blankLibrary(),{type:'import',words:[w]})
 function submit(id:string,correct:boolean,scoring=true){
  db=applyCommand(db,{type:'session',session:{id,scope:'全部',mode:'拼字',date:'2026-11-29',scoring,answers:[{word:w,given:'',correct,prompt:''}]}})
 }
 submit('1',false);submit('1',false);submit('copy',true,false)
 assert.deepEqual(db.stats[w.id],{right:0,wrong:1,streak:0,mistake:true})
 for(const id of ['2','3','4'])submit(id,true)
 assert.equal(db.stats[w.id].mistake,false)
 db=applyCommand(db,{type:'deleteWord',id:w.id});assert.equal(db.history.length,5)
})
test('CSV 處理 UTF-8、引號、逗號、多行與危險公式',()=>{
 const w=parseWords('word,meaning,pos,kk\r\n"take off","起飛,\n脫下",v.,')[0]
 assert.equal(w.meaning,'起飛,\n脫下');assert.equal(parseWords(exportCsv([w]))[0].meaning,w.meaning)
 assert.match(exportCsv([{...w,meaning:'=1+2'}]),/"'=1\+2"/)
 assert.throws(()=>parseWords('word,meaning,pos,kk\n"unclosed'))
})

test('相同拼字疊加中文與詞性，沿用原 ID、保留單字集且重匯不重複',()=>{
 const book={id:'book',word:'book',meaning:'書；書籍',pos:'n.',kk:'[bʊk]'}
 const verb={id:'verb',word:' BOOK ',meaning:'書；預約',pos:'v.',kk:''}
 let db=applyCommand(blankLibrary(),{type:'import',words:[book]})
 db=applyCommand(db,{type:'set',item:{id:'set',name:'片語',parent:null}})
 db=applyCommand(db,{type:'import',words:[verb,verb],setId:'set'})
 assert.deepEqual(db.words,[{...book,meaning:'書；書籍；預約',pos:'n.；v.'}])
 assert.deepEqual(db.sets[0].words,['book'])
 assert.equal(book.meaning,'書；書籍')
})

test('既有重複單字合併時保留關聯、標籤、統計與原始作答快照',()=>{
 const first={id:'r1',word:'record',meaning:'紀錄',pos:'n.',kk:''}
 const second={id:'r2',word:'Record',meaning:'錄製',pos:'v.',kk:''}
 const db=blankLibrary()
 db.words=[first,second]
 db.sets=[{id:'s',name:'片語',parent:null,words:['r2','r1']}]
 db.tags={r1:['甲'],r2:['乙']}
 db.familiarity={r1:1,r2:2}
 db.stats={r1:{right:2,wrong:0,streak:2,mistake:false},r2:{right:0,wrong:1,streak:0,mistake:true}}
 db.history=[{id:'h',mode:'紙筆聽寫',scope:'全部',date:'2026-11-29',answers:[{word:second,given:'',prompt:'錄製',correct:false}],scoring:true}]
 const merged=applyCommand(db,{type:'mergeDuplicates'})
 assert.deepEqual(merged.words,[{...first,meaning:'紀錄；錄製',pos:'n.；v.'}])
 assert.deepEqual(merged.sets[0].words,['r1'])
 assert.deepEqual(merged.tags,{r1:['甲','乙']})
 assert.deepEqual(merged.familiarity,{r1:2})
 assert.deepEqual(merged.stats,{r1:{right:2,wrong:1,streak:0,mistake:true}})
 assert.deepEqual(merged.history,db.history)
})


test('新版三欄 CSV 可匯入及匯出，舊版四欄 CSV 仍可匯入且忽略音標',()=>{
 const fresh=parseWords('word,meaning,pos\nbook,書,n.')[0]
 const old=parseWords('word,meaning,pos,kk\nbook,書,n.,[bʊk]')[0]
 assert.equal(fresh.kk,'');assert.equal(old.kk,'')
 assert.equal(exportCsv([{...fresh,kk:'[bʊk]'}]).split('\r\n')[0],'\uFEFFword,meaning,pos')
 assert.equal(parseWords(exportCsv([fresh]))[0].word,'book')
 assert.throws(()=>parseWords('word,meaning,pos\nbook,書'))
})
