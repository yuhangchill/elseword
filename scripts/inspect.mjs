import {readFileSync} from 'node:fs'
import {pieces} from '../src/pieces.ts'
import {shelves} from '../src/words.ts'
import {parsePhrase, combine, equal, closest} from '../src/logic.ts'
import {indexEmbeddings} from '../src/embeddings.ts'
const buf=new Float32Array(readFileSync('public/lexicon.f32').buffer)
const bank=new Map();indexEmbeddings(buf,bank)
for(const p of pieces){
  for(const words of parsePhrase(p.script).slots){
    let mix=combine(words.map(w=>bank.get(w)),equal(words.length))
    let ranks=closest(mix,bank,shelves[p.shelf],words)
    console.log(p.id, ranks.slice(0,7).map(i=>i.word+' '+i.score.toFixed(2)).join(', '),p.id==='home'?ranks.find(x=>x.word==='saudade'):'')
  }
}
