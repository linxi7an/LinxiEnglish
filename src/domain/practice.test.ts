import {test} from 'node:test'
import assert from 'node:assert/strict'
import {choices,typingMetrics} from './practice.ts'
import {parseWords} from './files.ts'
test('多選題排除同拼字與重疊詞義',()=>{
 const words=parseWords('word,meaning,pos,kk\nbook,書,n.,\nbook,預約,v.,\nvolume,書,n.,\njourney,旅程,n.,')
 assert.deepEqual(choices(words[0],words,false).sort(),['書','旅程'].sort())
})
test('盲打統計同時計算時間、替換與漏字',()=>{
 const words=parseWords('apple')
 assert.deepEqual(typingMetrics([{word:words[0],given:'apple'}],12000),{wpm:5,accuracy:100})
 assert.deepEqual(typingMetrics([{word:words[0],given:'aple'}],12000),{wpm:4,accuracy:80})
})
