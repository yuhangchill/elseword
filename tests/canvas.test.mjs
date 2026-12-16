import test from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas} from '@napi-rs/canvas'
import {fonts} from '../film/fonts.mjs'
import {pieces,translatedRate} from '../src/pieces.ts'
import {glyph,hits,chooseFace,pointSize,motion,lineLayout,drawGlyph,matrix} from '../src/ink.ts'
import {group,addAt,flat,arrange,setup,serialize,layered,asPhrase,restoreStops} from '../src/plane.ts'
import {scoreReading,readIn} from '../src/reading.ts'
import {splitNode,attachWord,wordAt} from '../src/selection.ts'
import {rotate,project,scene,influences} from '../src/space.ts'
import {reading} from '../src/logic.ts'

fonts()
const c=createCanvas(16,16).getContext('2d')
test('preserve each reading exactly, including Chinese and English punctuation',()=>{
  for(const p of pieces){
    const nodes=setup(c,p.script,1200,750)
    assert.equal(serialize(nodes),p.script)
    for(const f of [[0,0],[1,1]])assert.equal(serialize(nodes,f),reading(p.script,f),p.id)
  }
})
const corpus=[...pieces,translatedRate]
const viewports=[[1920,861],[1680,920],[1440,900],[1280,720],[1024,768],[820,540],[844,390],[768,1024],[430,932],[390,844],[375,667],[360,700],[320,568]]
function inkBoxes(gs){
  return gs.flatMap(g=>g.runs.map(r=>({text:r.text,id:g.id,x:g.x+r.x,y:g.y+r.y,w:r.w*(r.k??1),h:g.size*(r.k??1)})))
}
function check(gs,w,h,key){
  // The last line of a wrapped lead can have a fork beside it. Test actual
  // ink runs, not the empty area under the lead's longest line.
  const boxes=inkBoxes(gs)
  for(const [i,a] of boxes.entries()){
    assert.ok(a.x-a.w/2>=0&&a.x+a.w/2<=w&&a.y-a.h/2>=h*.07&&a.y+a.h/2<=h*.86,key+' edge '+a.text)
    const bad=boxes.slice(i+1).find(b=>a.id!==b.id&&Math.abs(b.x-a.x)<(a.w+b.w)/2-.15&&Math.abs(a.y-b.y)<(a.h+b.h)/2-.1)
    assert.ok(!bad,key+' '+a.text+' / '+bad?.text)
  }
}
test('compact typography, no overlap, stable breaks in both faces at six camera angles',()=>{
  for(const [w,h] of viewports)for(const sans of [true,false]){
    chooseFace(sans)
    for(const p of corpus){
      const key=p.id+'@'+w+'x'+h+(sans?'/sans':'/serif')
      const nodes=setup(c,p.script,w,h)
      const page=flat(c,nodes,w,h)
      assert.deepEqual(arrange(c,nodes,w,h),nodes,key+' repeated arrangement')
      assert.ok(page.glyphs.every(g=>g.size===pointSize(w,h)))
      check(page.glyphs,w,h,key)
      for(const yaw of [0,.46,1.8,3.5,4.5,5.7]){
        const s=scene(c,nodes,w,h,{yaw,pitch:.19,zoom:1},0,0,0,page)
        check(s.labels,w,h,key+' in space')
        assert.deepEqual(s.labels.map(g=>g.lines),page.glyphs.map(g=>g.lines))
        assert.ok(s.labels.every(g=>g.alpha===1))
      }
    }
  }
  chooseFace(true)
})
test('the lead finishes before the first alternative and the sentence resolves to its unmodified layout',()=>{
  for(const p of pieces){
    const layout=flat(c,setup(c,p.script,1280,720),1280,720)
    const score=scoreReading(layout)
    const part=readIn(layout,score,score.beats[0].end)
    assert.equal(part.glyphs[0].alpha,1)
    assert.ok(part.glyphs.slice(1).every(g=>g.alpha===0))
    assert.deepEqual(readIn(layout,score,score.duration),layout)
  }
})
test('manual placement, alternative insertion and rotating the scene do not change other positions',()=>{
  const nodes=[]
  const a=addAt(nodes,'安静',{x:449.2,y:329.9},1333,711)
  const b=addAt(nodes,'寂寥',{x:577.1,y:383.5},1333,711)
  const before=JSON.stringify(nodes)
  arrange(c,nodes,1333,711)
  scene(c,nodes,1333,711,{yaw:.6,pitch:.2,zoom:1},0,1,1)
  assert.equal(JSON.stringify(nodes),before)
  assert.equal(a.x,449.2/1333);assert.equal(b.y,383.5/711)
  assert.equal(b.parent,a.id)
})
test('on-canvas split keeps the surrounding clause and its original position',()=>{
  const input='回到旧居的那天，我终于听见了久违的雨声。'
  const nodes=setup(c,input,1280,720)
  const start=input.indexOf('雨声')
  const alt=splitNode(c,nodes,1280,720,{start,end:start+2,id:nodes[0].id},'雨落在铁皮屋顶上的声音',{x:779,y:433})
  assert.equal(serialize(nodes,[0]),input)
  assert.equal(serialize(nodes),'回到旧居的那天，我终于听见了久违的[雨声|雨落在铁皮屋顶上的声音]。')
  assert.equal(group(nodes,0)[1],alt)
  assert.equal(alt.x,779/1280)
  assert.equal(alt.y,433/720)
  const en=setup(c,'I waited for a sound near the door.',1280,720)
  splitNode(c,en,1280,720,{start:13,end:20,id:en[0].id},'a voice',{x:777,y:415})
  assert.equal(serialize(en,[1]),'I waited for a voice near the door.')
})
test('word hit boxes follow the correct line in a wrapped clause',()=>{
  const g=glyph(c,'When I came home I could hear the rain',420,220,18,'clause',0,0,204)
  const boxes=hits(c,g)
  assert.ok(boxes.at(-1).y>boxes[0].y)
  assert.equal(boxes.at(-1).text,'rain')
  for(const b of boxes)assert.ok(b.x>=g.x-g.w/2&&b.x<=g.x+g.w/2)
})
test('full pressure leaves a single reading and clears its ghosts',()=>{
  for(const p of pieces){
    const n=setup(c,p.script,390,844)
    const l=layered(c,n,390,844,[1,1],1)
    assert.ok(l.glyphs.every(g=>!g.blur))
    assert.equal(l.glyphs.map(g=>g.text).join('').replace(/\s/g,''),serialize(n,[1,1]).replace(/\s/g,''),p.id)
  }
})
test('pressing a reading preserves its word spaces and the type of each branch',()=>{
  for(const sans of [true,false]){
    chooseFace(sans)
    for(const [w,h] of viewports)for(const p of corpus){
      const nodes=setup(c,p.script,w,h)
      for(const index of [0,1]){
        const result=layered(c,nodes,w,h,[index,index],1)
        check(result.glyphs,w,h,p.id+' pressed '+w)
        if(p.id==='scope'&&w===1920){
          const [start,branch,tail]=result.glyphs
          assert.ok(branch.italic)
          assert.ok(tail.x-tail.w/2-branch.x-branch.w/2>2)
          assert.ok(branch.x-branch.w/2-start.x-start.w/2>2)
        }
      }
    }
  }
  chooseFace(true)
})
test('a saved, previously hidden stop follows the final word without moving the writing',()=>{
  const n=setup(c,'这里有[回声|一个空房间]。',1200,750)
  n.at(-2).x=.613
  n.at(-2).y=.421
  n.at(-1).x=n.at(-1).y=0
  const before=JSON.stringify(n.slice(0,-1))
  const page=restoreStops(c,n,1200,750)
  assert.equal(JSON.stringify(page.slice(0,-1)),before)
  const [word,stop]=flat(c,page,1200,750).glyphs.slice(-2)
  assert.equal(stop.y,word.y)
  assert.ok(Math.abs(stop.x-stop.w/2-word.x-word.w/2)<.01)
})
test('projection rotates in depth, and the blend respects endpoints and the equal center',()=>{
  const cam={yaw:Math.PI/2,pitch:0,zoom:1}
  assert.ok(Math.abs(rotate({x:1,y:0,z:0},cam).z+1)<1e-6)
  assert.ok(project({x:-.1,y:0,z:0},cam,1200,710).k>1)
  const pts=[{x:50,y:80},{x:75,y:151},{x:93,y:52}]
  const center={x:76,y:85}
  assert.deepEqual(influences(pts,pts[1],center),[0,1,0])
  assert.deepEqual(influences(pts,center,center),[1/3,1/3,1/3])
})

test('a click identifies an occurrence, with no global blank space',()=>{
  const W=1920,H=861
  const source=pieces.find(p=>p.id==='scope')
  const nodes=setup(c,source.script,W,H)
  const get=(word,layout=flat(c,nodes,W,H))=>inkBoxes(layout.glyphs).find(b=>b.text===word)
  const left=box=>box.x-box.w/2
  const fork=(word,alternative)=>{
    const before=get(word)
    const g=flat(c,nodes,W,H).glyphs.find(g=>g.id===before.id)
    const span=wordAt(g,before)
    assert.equal(g.text.slice(span.start,span.end),word)
    const alt=attachWord(c,nodes,W,H,span,alternative)
    assert.ok(alt)
    const shape=flat(c,[alt],W,H).glyphs[0]
    assert.ok(Math.abs(left(shape)-left(before))<.02)
    return shape
  }
  assert.ok(Math.abs(pointSize(W,H)-.8*H*.027)<.001)
  const initial=get('I'),anchor=get('why'),first=get('That')
  const attached=fork('why','for which')
  assert.ok(Math.abs(get('I').x-initial.x-(attached.w-anchor.w))<.03)
  assert.deepEqual(get('why').x,anchor.x)
  const after=get('I')
  fork('not','never')
  assert.equal(get('I').x,after.x)
  assert.equal(get('why').x,anchor.x)
  assert.equal(get('That').x,first.x)
  assert.equal(serialize(nodes,[1,1,1]),'That is never the sole reason for which I should be interested in what they are doing.')
  assert.equal(serialize(nodes,[0,0,0]),'That is not the reason why I should be interested in what they are doing.')
  check(flat(c,nodes,W,H).glyphs,W,H,'successive attachments')
  const word=flat(c,nodes,W,H).glyphs.find(g=>g.text==='the sole reason')
  const r=word.runs.find(r=>r.text==='reason')
  const target=wordAt(word,{x:word.x+r.x,y:word.y+r.y})
  const alt=attachWord(c,nodes,W,H,target,'explanation')
  assert.equal(alt.text,'explanation')
  assert.equal(serialize(nodes,[0,2,0]),'That is not the sole explanation why I should be interested in what they are doing.')
  check(flat(c,nodes,W,H).glyphs,W,H,'embedded word')
})
test('shared question is printed once, and joins use only ordinary word spacing',()=>{
  for(const p of [translatedRate,...pieces.filter(p=>['scope','speed','seasons','spring'].includes(p.id))]){
    const gs=flat(c,setup(c,p.script,1920,861),1920,861).glyphs
    const stem=gs[0],family=gs.filter(g=>g.slot===0)
    const tail=gs.at(-1),start=family[0].x-family[0].w/2
    assert.ok(family.every(g=>Math.abs(g.x-g.w/2-start)<.01))
    assert.ok(start-stem.x-stem.w/2<stem.size*.4)
    assert.ok(tail.x-tail.w/2-Math.max(...family.map(g=>g.x+g.w/2))<stem.size*.4)
    for(let i=1;i<family.length;i++)assert.ok(family[i].y-family[i-1].y<stem.size*1.36)
  }
})
test('line, plane and space share ink runs, position is continuous, no fade or connector path',()=>{
  const W=1280,H=720
  for(const p of corpus){
    const nodes=setup(c,p.script,W,H),page=flat(c,nodes,W,H)
    const raw=lineLayout(c,asPhrase(nodes),p.line,W,H)
    const cam={yaw:.5,pitch:.19,zoom:1}
    const space={glyphs:scene(c,nodes,W,H,cam,0,0,0,page).labels}
    for(const [a,b] of [[raw,page],[page,space],[space,page]]){
      const move=motion(a,b)
      assert.equal(move(0),a);assert.equal(move(1),b)
      const mid=move(.5)
      assert.ok(mid.glyphs.every(g=>g.alpha===1&&!g.blur))
      assert.deepEqual(mid.glyphs.filter(g=>!g.id.startsWith('out/')).map(g=>g.text),b.glyphs.map(g=>g.text))
      const old=inkBoxes(move(.49999).glyphs),next=inkBoxes(move(.50001).glyphs)
      assert.ok(old.every((r,i)=>Math.hypot(r.x-next[i].x,r.y-next[i].y)<.05))
    }
  }
})
test('annotation uses actual signed dimensions and does not draw a waveform',()=>{
  const nums=[]
  const context={fillText:s=>nums.push(s)}
  matrix(context,Float32Array.from([.12345,-.1212,.5,-.25]),0,0,1,1,4)
  assert.deepEqual(nums,['000','+0.1235','−0.1212','+0.5000','−0.2500'])
  const noDecorations={save(){},restore(){},translate(){},fillText(){},scale(){},rotate(){}}
  drawGlyph(noDecorations,glyph(c,'words',50,22,16,'a'))
})

test('new alternatives reserve only the widest continuation, even on a second click',()=>{
  const W=1920,H=861,n=setup(c,pieces.find(p=>p.id==='scope').script,W,H)
  const layout=()=>flat(c,n,W,H).glyphs
  const box=text=>inkBoxes(layout()).find(r=>r.text===text)
  const add=(at,value)=>{
    const p=box(at),g=layout().find(g=>g.id===p.id)
    return attachWord(c,n,W,H,wordAt(g,p),value)
  }
  const lead=box('That'),at=box('why')
  add('why','for which')
  const first=box('I')
  add('why','on account of which')
  const next=box('I')
  assert.ok(next.x>first.x)
  assert.equal(add('why','for which'),undefined)
  add('why','how')
  assert.deepEqual(box('I'),next)
  assert.equal(box('why').x,at.x)
  add('sole','principal')
  assert.equal(box('That').x,lead.x)
  assert.equal(box('That').y,lead.y)
  check(layout(),W,H,'repeat width')
})
test('clicks within wrapped clauses, before punctuation and at the edge of a line',()=>{
  const large=process.env.ELSEWORD_STRESS==='1'
  const screens=large?viewports:[[390,844],[375,667],[1920,861]]
  for(const [w,h] of screens)for(const sans of [true,false]){
    chooseFace(sans)
    for(const p of corpus){
      if(!large&&!['window','seasons','river','one','truths','voice'].includes(p.id))continue
      const original=setup(c,p.script,w,h)
      for(const g of flat(c,original,w,h).glyphs)for(const r of g.runs){
        if(!/[\p{L}\p{N}]/u.test(r.text))continue
        if(!large&&!['会','回去','若夫','大江东去','a','device','that','那','声音'].includes(r.text))continue
        const n=original.map(o=>({...o}))
        const text=/\p{Script=Han}/u.test(r.text)?'另一种说法':'something else'
        const key=[p.id,w,sans,g.id,r.text].join('/')
        const hit=wordAt(g,{x:g.x+r.x,y:g.y+r.y})
        assert.ok(attachWord(c,n,w,h,hit,text),key)
        assert.equal(serialize(n,[0,0,0]),serialize(original,[0,0]),key)
        check(flat(c,n,w,h).glyphs,w,h,key)
        check(flat(c,arrange(c,n,w,h),w,h).glyphs,w,h,'arrange/'+key)
      }
    }
  }
  chooseFace(true)
})
