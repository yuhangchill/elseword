import test from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas} from '@napi-rs/canvas'
import {fonts} from '../film/fonts.mjs'
import {erasures,proofAt,cleanBreaths} from '../src/breaths.ts'
import {appendUtterance,arrange,flat,serialize,setup} from '../src/plane.ts'
import {attachWord,writeAt,parallelReadings} from '../src/selection.ts'
import {drift} from '../src/placement.ts'
import {chooseFace,pointSize} from '../src/ink.ts'
import {automatic,queries} from '../src/understanding.ts'
import {resolve} from '../src/resolve.ts'
import {forkOf,forkPage,highlight} from '../src/relations.ts'
import {fromText,personal,validBoard} from '../src/studio.ts'
import {pieces,translatedRate} from '../src/pieces.ts'

fonts()
const c=createCanvas(64,64).getContext('2d')
const raw='It was, um, um, a cold or rather a quiet evening by the river.'
const example='It was a [cold|quiet] evening by the river.'
const cn='我记得那片干净，或者说清澈的天空。'
const fresh=(text,w=1440,h=810)=>parallelReadings(c,[],w,h,{x:w*.18,y:h*.45},text,true,[])

test('a pause stays dim and leaves one complete character at a time',()=>{
  const pending=erasures(raw,[],100)
  const start=proofAt(raw,pending,100)
  assert.equal(start.text,raw)
  assert.equal(raw.slice(start.dim[0].start,start.dim[0].end),', um, um, ')
  assert.equal(proofAt(raw,pending,360).text,raw)
  let t=start.next,dropped=0
  while(Number.isFinite(t)){
    const next=proofAt(raw,pending,t)
    assert.equal(next.text.split(' a cold')[0],raw.slice(0,raw.indexOf(' a cold')-++dropped).trimEnd())
    t=next.next
    assert.ok(dropped<15)
  }
  assert.equal(dropped,9)
  assert.equal(proofAt(raw,pending,Infinity).text,cleanBreaths(raw))
  assert.deepEqual(proofAt(raw,[],Infinity),{text:raw,dim:[],next:Infinity})
  const a=erasures('I saw, um, ',[],0)
  const b=erasures('I saw, um, um, rain.',a,1050)
  assert.equal(proofAt('I saw, um, um, rain.',b,1200).text,'I saw um, rain.')
  assert.equal(proofAt('I saw, um, um, rain.',b,2000).text,'I saw rain.')
})
test('wait for word boundaries and protect quotes, acknowledgements and emphasis',()=>{
  for(const v of ['um','We um','the the','a uhm','I was in er'])assert.deepEqual(erasures(v,[],0),[],v)
  for(const v of ['We use umbrellas.','The band The The','the theme','I said “um, um” in class.',
    "She wrote 'um, um","I wrote `uh uh`.","The word um is not here.","UM is an acronym.",
    '嗯嗯。','我嗯嗯地答应了。','他把然后然后写了两遍。','我听见呃呃的回声。','他说「呃呃，然后然后',
    'No, no. Very, very still.','I had had enough.', 'I mean it.', '不，不是这个。','然后她就走了。']){
    assert.equal(cleanBreaths(v),v,v)
  }
  assert.equal(cleanBreaths('嗯嗯，呃呃，然后然后，我在等。'),'我在等。')
  assert.equal(cleanBreaths('然後然後，我在等。'),'我在等。')
  assert.equal(cleanBreaths('呃呃呃呃。'),'')
  assert.equal(cleanBreaths('I saw the the train.'),'I saw the train.')
  assert.equal(cleanBreaths('the the the arrival of of rain'),'the arrival of rain')
  assert.equal(cleanBreaths('and then, and then we left.'),'we left.')
})
test('a restart shares the resumed noun or clause even without dictated commas',()=>{
  for(const text of [raw,'It was a cold, or rather, quiet evening by the river.',
    'It was a cold or rather quiet evening by the river.','It was a cold, or more precisely a quiet, evening by the river.']){
    assert.equal(automatic(text)?.script,example,text)
  }
  assert.equal(automatic('It was the sea, or rather the sound of the sea, that brought me home.')?.script,
    'It was the [sea|sound of the sea] that brought me home.')
  assert.equal(automatic('The room looked blue, or rather green, under the light.')?.script,'The room looked [blue|green] under the light.')
  assert.equal(automatic(cn)?.script,'我记得那片[干净|清澈]的天空。')
  assert.equal(automatic('我記得那片乾淨或者說清澈的天空。')?.script,'我記得那片[乾淨|清澈]的天空。')
  for(const p of [translatedRate,...pieces.filter(p=>['scope','speed','rain'].includes(p.id))]){
    assert.equal(automatic(p.line)?.script,p.script)
  }
  for(const text of ['I thought I saw him, I thought I heard him.','I mean it.','Coffee or tea?',
    '她说「安静，或者说，寂寞。」','I think “or rather” is right.', '没有，真的没有。', 'I hope I can. I hope I can. I hope I can.']){
    assert.equal(automatic(text),undefined,text)
  }
})
test('the Text copy, the page and the two independent preferences agree',()=>{
  const s={c,W:1440,H:810}
  const p=(trim,autoBranch,txt=raw)=>fromText({...s,trim,autoBranch},txt,'',personal(''))
  assert.equal(p(false,false).script,raw)
  assert.equal(p(true,false).script,cleanBreaths(raw))
  assert.equal(p(false,true).script,'It was, um, um, a [cold|quiet] evening by the river.')
  const out=p(true,true)
  assert.equal(out.script,example)
  assert.equal(out.line,raw)
  assert.deepEqual(out.selection,[1])
  assert.ok(validBoard(out.board))
  assert.equal(serialize(out.board),example)
  assert.equal(out.board[0].utterance,raw)
  assert.equal(p(true,true,'He said [um|yes].').script,'He said [um|yes].')
  assert.equal(appendUtterance('First sentence.','第二句。'),'First sentence. 第二句。')
  assert.equal(appendUtterance('第一句。','第二句。'),'第一句。第二句。')
  assert.equal(appendUtterance('an apple','a pear'),'an apple, a pear')
})
test('the worker can add evidence for a modified word, but never reposition the source',()=>{
  for(const [source,head,pair] of [[raw,'evening',['cold','quiet']],[cn,'天空',['干净','清澈']]]){
    const {nodes,node}=fresh(source),page=flat(c,nodes,1440,810)
    const before=JSON.stringify(nodes)
    const f=forkOf(nodes,node.id),[q]=queries(nodes)
    assert.equal(f.key,q.key)
    const support=resolve(q)
    assert.ok(support)
    assert.equal(nodes.find(n=>n.id===support.id).text.slice(support.start,support.end),head)
    const marked=highlight(page.glyphs,{...f,support}).flatMap(g=>g.runs.filter(r=>!r.shade).map(r=>r.text))
    assert.deepEqual(marked,[pair[0],head,pair[1]])
    assert.equal(JSON.stringify(nodes),before)
  }
  const nodes=setup(c,'A [day|night] to remember.',1050,860)
  const f=forkOf(nodes,nodes[1].id)
  const marked=highlight(flat(c,nodes,1050,860).glyphs,{...f,support:null})
  assert.deepEqual(marked.flatMap(g=>g.runs.filter(r=>!r.shade).map(r=>r.text)),['day','night'])
})
test('automatic branches inside an existing branch retain the clicked occurrence',()=>{
  const W=1440,H=810,nodes=[]
  const main=writeAt(c,nodes,W,H,{x:140,y:310},'I remembered a sound. I remembered a sound.')
  const start=main.text.lastIndexOf('sound')
  const range={id:main.id,start,end:start+5}
  const old=structuredClone(nodes)
  const output=parallelReadings(c,nodes,W,H,{x:0,y:0},raw.slice(0,-1),false,[0],range)
  assert.ok(output)
  assert.deepEqual(nodes,old)
  const fork=forkOf(output.nodes,output.node.id)
  assert.deepEqual(forkPage(flat(c,output.nodes,W,H),fork).glyphs.map(g=>g.text),['cold','quiet'])
  assert.equal(serialize(output.nodes,[output.node.index]),main.text.slice(0,start)+'It was a quiet evening by the river.')
  assert.equal(serialize(output.nodes,[0]),main.text)
  assert.deepEqual(output.main.within,[start,start+5])
  assert.ok(validBoard(JSON.parse(JSON.stringify(output.nodes))))
  assert.equal(output.main.utterance,raw.slice(0,-1))
})
test('automatic offsets favor the other side without hard alternation or mirroring',()=>{
  let other=0,mirrors=0,near=0,mean=0
  const trials=5000
  for(let i=0;i<trials;i++){
    const move=(k,prior)=>drift('p'+(i%31)+'/'+(i%23)+'/'+k+'/'+i,prior)
    const a=move(1,[]),b=move(2,[a.x])
    if(i<15)assert.deepEqual(move(2,[a.x]),b)
    assert.ok(Math.abs(a.x)<=1.26&&Math.abs(b.x)<=1.26&&Math.abs(b.dy)<=.0525)
    mean+=a.x
    other+=+(a.x*b.x<0)
    mirrors+=+(Math.abs(a.x+b.x)<.09)
    near+=+(Math.abs(a.x-b.x)<.22)
  }
  assert.ok(Math.abs(mean/trials)<.03)
  assert.ok(other/trials>.70&&other/trials<.90)
  assert.ok(mirrors/trials<.13&&near/trials<.025)
  console.log('Offset pairs',trials,'opposite sides',other,'near reflections',mirrors,'near repeats',near)
})
test('controlled offsets survive arrange and history, while hand placement stays exact',()=>{
  const text='我想回家，我想离开，我想你来车站接我。'
  for(const sans of [true,false])for(const [w,h] of [[390,844],[1440,810],[1024,460]]){
    chooseFace(sans)
    const {nodes,main}=fresh(text,w,h)
    const snapshot=JSON.stringify(nodes)
    assert.equal(serialize(nodes),'我想[回家|离开|你来车站接我]。')
    const page=flat(c,nodes,w,h),fs=pointSize(w,h)
    const hit=page.glyphs[0].runs.find(r=>r.text==='回家')
    const x=page.glyphs[0].x+hit.x-hit.w/2
    const shifts=page.glyphs.slice(1).map(g=>g.x-g.w/2-x)
    assert.ok(shifts.every(val=>Math.abs(val)>.01&&Math.abs(val)<=1.26*fs+.01))
    arrange(c,nodes,w,h)
    assert.equal(snapshot,JSON.stringify(nodes))
    assert.deepEqual(flat(c,JSON.parse(snapshot),w,h),page)
    const manual=attachWord(c,nodes,w,h,{id:main.id,start:hit.start,end:hit.end},'等你')
    const m=flat(c,nodes,w,h).glyphs.find(g=>g.id===manual.id)
    assert.ok(Math.abs(m.x-m.w/2-x)<.05)
  }
  chooseFace(true)
})
test('a high-scoring modifier marks the exact head in the presence of a homographic suffix',()=>{
  for(const [text,mark,word] of [['He wore the red coat.','red','coat'],['He held a blue pen.','blue','pen'],
    ['他穿着一件红色的外套。','红色','外套'],['我想起那片蓝色的大海。','蓝色','大海']]){
    const start=text.indexOf(mark)
    const head=resolve({key:'probe',parts:[{id:'p',text}],target:{id:'p',start,end:start+mark.length}})
    assert.equal(head?.id,'p',text)
    assert.equal(text.slice(head.start,head.end),word)
  }
})
test('successive independent drops take turns when their requested line is occupied',()=>{
  const W=900,H=560,board=[]
  for(let i=0;i<14;i++){
    const fixed=flat(c,board,W,H)
    const n=writeAt(c,board,W,H,{x:300,y:280},'The street is still bright. '+i,true)
    assert.ok(n)
    const page=flat(c,board,W,H)
    assert.deepEqual(page.glyphs.slice(0,-1),fixed.glyphs)
    assert.ok(fixed.glyphs.every(g=>Math.abs(g.y-n.y*H)>pointSize(W,H)))
  }
  const old=structuredClone(board)
  assert.equal(writeAt(c,board,W,H,{x:300,y:280},'A long sentence. '.repeat(700),true),undefined)
  assert.deepEqual(board,old)
})
