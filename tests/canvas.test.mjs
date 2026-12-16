import test from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas} from '@napi-rs/canvas'
import {fonts} from '../film/fonts.mjs'
import {pieces} from '../src/pieces.ts'
import {glyph,hits,chooseFace} from '../src/ink.ts'
import {group,addAt,flat,arrange,setup,serialize,layered} from '../src/plane.ts'
import {scoreReading,readIn} from '../src/reading.ts'
import {splitNode} from '../src/selection.ts'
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
test('all 16 examples fit the plane in both typefaces with no overlapping glyph boxes',()=>{
  const bad=[]
  for(const [w,h] of [[1440,900],[1280,720],[1024,768],[820,540],[844,390],[768,1024],[390,844],[360,700],[320,568]]){
    for(const sans of [true,false]){
      chooseFace(sans)
      for(const p of pieces){
        const nodes=setup(c,p.script,w,h)
        for(const auto of [false,true]){
          const gs=flat(c,auto?arrange(c,nodes,w,h):nodes,w,h).glyphs
          assert.ok(gs.every(g=>g.size===gs[0].size))
          const fail=gs.some((g,i)=>g.x-g.w/2<0||g.x+g.w/2>w||g.y-g.h/2<.07*h||g.y+g.h/2>h*.87||
            gs.slice(i+1).some(b=>Math.abs(b.x-g.x)<(g.w+b.w)/2&&Math.abs(b.y-g.y)<(g.h+b.h)/2))
          if(fail)bad.push(p.id+'@'+w+'x'+h+(sans?'/sans':'/serif')+(auto?'/aligned':''))
        }
      }
    }
  }
  chooseFace(true)
  assert.equal(bad.length,0,bad.slice(0,20).join(' '))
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
test('projection rotates in depth, and the blend respects endpoints and the equal center',()=>{
  const cam={yaw:Math.PI/2,pitch:0,zoom:1}
  assert.ok(Math.abs(rotate({x:1,y:0,z:0},cam).z+1)<1e-6)
  assert.ok(project({x:-.1,y:0,z:0},cam,1200,710).k>1)
  const pts=[{x:50,y:80},{x:75,y:151},{x:93,y:52}]
  const center={x:76,y:85}
  assert.deepEqual(influences(pts,pts[1],center),[0,1,0])
  assert.deepEqual(influences(pts,center,center),[1/3,1/3,1/3])
})
