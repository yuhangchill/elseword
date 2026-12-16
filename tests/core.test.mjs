import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pieces} from '../src/pieces.ts'
import {parsePhrase,cleanBreaths,combine,equal,closest} from '../src/logic.ts'
import {addAt,serialize} from '../src/plane.ts'
import {indexEmbeddings} from '../src/embeddings.ts'
import {shelves} from '../src/words.ts'

const bank=new Map()
const data=readFileSync('public/lexicon.f32')
indexEmbeddings(new Float32Array(data.buffer,data.byteOffset,data.length/4),bank)
test('breaths disappear but successive attempts remain',()=>{
  assert.equal(cleanBreaths('呃呃，然后然后，安静、空旷，或者说，寂寥。'),'安静、空旷，或者说，寂寥。')
  assert.equal(cleanBreaths('I felt, um, um, warmth, longing, sorrow.'),'I felt warmth, longing, sorrow.')
})
test('proximity relates words without moving them',()=>{
  const nodes=[]
  const x=300.75,y=420.1
  addAt(nodes,'安静',{x:102,y:200},1280,720)
  const next=addAt(nodes,'空旷',{x,y},1280,720)
  assert.equal(next.x,x/1280);assert.equal(next.y,y/720)
  addAt(nodes,'雨',{x:250,y:80},1280,720,true)
  assert.equal(serialize(nodes),'[安静|空旷]雨')
})
test('every example can be embedded and has distinct neighbors',()=>{
  for(const piece of pieces)for(const words of parsePhrase(piece.script).slots){
    const vectors=words.map(w=>bank.get(w))
    assert.ok(vectors.every(v=>v?.length===384))
    const blend=combine(vectors,equal(words.length))
    assert.ok(Math.abs(Math.hypot(...blend)-1)<1e-5)
    const ranks=closest(blend,bank,shelves[piece.shelf],words)
    assert.ok(ranks.length>0)
    assert.equal(ranks.length,new Set(ranks.map(r=>r.word)).size)
    assert.ok(ranks.every((r,i)=>!words.includes(r.word)&&(!i||r.score<=ranks[i-1].score)))
  }
})
