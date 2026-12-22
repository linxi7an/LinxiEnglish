import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
test('兩帳號隔離、跨帳號關聯拒絕、版本衝突與失敗交易回滾',async()=>{
 const db=new PGlite()
 try{
 await db.exec(`create schema auth;create table auth.users(id uuid primary key);
 create role anon;create role authenticated; grant usage on schema auth to authenticated;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;`)
 await db.exec(await readFile(new URL('../migrations/0001_library.sql',import.meta.url),'utf8'))
 const [a,b,word,set,folder]=Array.from({length:5},()=>crypto.randomUUID())
 await db.query('insert into auth.users values ($1),($2)',[a,b])
 await db.exec('set role authenticated')
 const as=id=>db.query("select set_config('test.uid',$1,false)",[id])
 const save=(ver,obj)=>db.query('select public.save_library($1,$2::jsonb)',[ver,JSON.stringify(obj)])
 const read=async()=>(await db.query('select public.read_library() as data')).rows[0].data
 await as(a);await save(0,{words:{put:[{id:word,word:'book',meaning:'書',pos:'n.',kk:''}]}})
 assert.equal((await read()).words.length,1)
 await assert.rejects(save(0,{}),/revision_conflict/)
 await as(b);assert.equal((await read()).words.length,0)
 assert.equal((await db.query('select * from public.words')).rows.length,0)
 await assert.rejects(save(0,{word_sets:{put:[{id:set,name:'Test',parent:null}]},set_words:{put:[{set_id:set,word_id:word}]}}),/foreign key/)
 assert.equal((await read()).word_sets.length,0)
 await assert.rejects(save(0,{folders:{put:[{id:folder,parent:folder,name:'loop'}]}}),/folder_cycle/)
 await db.exec('set role anon');await assert.rejects(read(),/permission denied/)
 }finally{await db.close()}
})
