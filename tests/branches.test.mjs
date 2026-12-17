import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas} from '@napi-rs/canvas'
import {fonts} from '../film/fonts.mjs'
import {chooseFace,pointSize,prefix,drawGlyph,glyph} from '../src/ink.ts'
import {flat,arrange,serialize,setup,pressureScore,route} from '../src/plane.ts'
import {fitPage} from '../src/placement.ts'
import {validBoard} from '../src/studio.ts'
import {attachWord,writeAt} from '../src/selection.ts'
import {forkOf,forkPage,forkAt,highlight} from '../src/relations.ts'
import {pieces} from '../src/pieces.ts'
import {scene,influences,project} from '../src/space.ts'
import {candidates,language} from '../src/candidates.ts'

fonts()
const c=createCanvas(64,64).getContext('2d')
const chord=pieces.find(p=>p.id==='chords')
const clause='neighbors, who came here from houses we could no longer find on any map, and who even now, when the air changes in September, bring their chairs out onto the steps,'
const close=(a,b,label='')=>assert.ok(Math.abs(a-b)<.03,label+' '+a+' vs '+b)
function words(layout){
  return layout.glyphs.flatMap(g=>g.runs.filter(r=>(r.cut??1)>0).map(r=>({
    id:g.id,word:r.text,start:r.start,end:r.end,left:g.x+r.x-r.w/2,right:g.x+r.x+r.w/2,y:g.y+r.y,size:g.size
  })))
}
function checkInk(layout,w,h,label){
  const runs=words(layout)
  for(const [i,r] of runs.entries()){
    assert.ok(r.left>0&&r.right<w&&r.y>0&&r.y<h,label+' bounds '+r.word)
    const hit=runs.slice(i+1).find(s=>s.left<r.right-.15&&s.right>r.left+.15&&Math.abs(s.y-r.y)<(r.size+s.size)/2-.1)
    assert.ok(!hit,label+' '+r.word+' / '+hit?.word)
  }
}
function exercise(w,h){
  const nodes=[]
  const page=()=>flat(c,nodes,w,h)
  const word=(text,id)=>words(page()).find(r=>r.word===text&&(!id||r.id===id))
  const put=(token,text,id,choice)=>{
    const r=word(token,id)
    assert.ok(r,token)
    const next=attachWord(c,nodes,w,h,r,text,choice)
    assert.ok(next,token+' / '+text)
    checkInk(page(),w,h,'attached '+token)
    return next
  }
  writeAt(c,nodes,w,h,{x:.11945*w,y:.429*h},chord.line)
  const m=put('memory','the songs our mothers sang at dusk')
  const a=put('songs','old melodies',m.id,[m.index])
  const b=put('melodies','hymns',a.id,[a.index])
  return {nodes,page,word,put,m,a,b}
}
test('clicking into a branch stores a local span and retains an independent sibling reading',()=>{
  for(const sans of [true,false])for(const [w,h] of [[1440,810],[1920,1080],[1280,720],[1024,768],[768,1024],[390,844]]){
    chooseFace(sans)
    const {nodes,word,page,m,a,b,put}=exercise(w,h)
    assert.equal(serialize(nodes,[b.index]),chord.line.replace('memory','the old hymns our mothers sang at dusk'))
    const before=words(page())
    const n=put('mothers',clause,m.id,[b.index])
    const expected=chord.line.replace('memory','the old hymns our '+clause+' sang at dusk')
    assert.equal(serialize(nodes,[n.index]),expected)
    assert.equal(serialize(nodes,[0]),chord.line)
    assert.equal(serialize(nodes,[a.index]),chord.line.replace('memory','the old melodies our mothers sang at dusk'))
    assert.deepEqual(route(nodes,n).applied.map(r=>r.text),[...(m.within?[m.text]:[]),'old melodies','hymns',clause])
    assert.equal(n.text,clause)
    const after=words(page())
    for(const r of before){
      const q=after.find(s=>s.id===r.id&&s.start===r.start)
      close(q.y,r.y,r.word+' baseline '+w)
      close(q.left,r.left,r.word+' left '+w)
    }
    if(w>=1024)close(word('neighbors').left,word('mothers').left)
    const saved=JSON.stringify(nodes)
    const placed=arrange(c,nodes,w,h)
    checkInk(flat(c,placed,w,h),w,h,'arranged')
    const scrub=pressureScore(c,nodes,w,h,[n.index])
    for(let frame=0;frame<=100;frame++)checkInk(scrub(frame/100),w,h,'layer '+w+' '+frame)
    assert.deepEqual(scrub(0),page())
    assert.equal(scrub(1).glyphs.map(g=>g.text).join('').replaceAll(' ',''),expected.replaceAll(' ',''))
    assert.equal(JSON.stringify(nodes),saved)
  }
  chooseFace(true)
})
test('an alternative in the same place supersedes only its target',()=>{
  const {nodes,m,a,b,put}=exercise(1440,810)
  const n=put('mothers','neighbors',m.id,[b.index])
  const j=put('melodies','refrains',a.id,[n.index])
  assert.equal(serialize(nodes,[j.index]),chord.line.replace('memory','the old refrains our neighbors sang at dusk'))
  const k=put('songs','ballads',m.id,[j.index])
  assert.equal(serialize(nodes,[k.index]),chord.line.replace('memory','the ballads our neighbors sang at dusk'))
  assert.equal(serialize(nodes,[n.index]),chord.line.replace('memory','the old hymns our neighbors sang at dusk'))
})
test('a growing clause keeps its anchor and never pushes an independent drop',()=>{
  const w=1440,h=810,{nodes,word,b,m}=exercise(w,h)
  const saved=writeAt(c,nodes,w,h,{x:112,y:170},'An entirely different note',true)
  const r=word('mothers'),s=word('sang')
  let left=s.left
  for(let i=1;i<=clause.length;i++){
    const draft=nodes.slice()
    const n=attachWord(c,draft,w,h,r,clause.slice(0,i),[b.index])
    const runs=words(flat(c,draft,w,h))
    const target=runs.find(a=>a.id===n.id)
    const next=runs.find(a=>a.id===m.id&&a.word==='sang')
    close(target.left,r.left)
    close(next.left,left,'continuation moved at '+i)
    assert.deepEqual(draft.find(q=>q.id===saved.id),saved)
  }
})
test('browse isolates the clicked depth, keeping only the related occurrence bright',()=>{
  const {nodes,page,word,m,a}=exercise(1440,810)
  const current=page(),at=r=>forkAt(nodes,current.glyphs,{x:(r.left+r.right)/2,y:r.y})
  const pair=at(word('melodies')),parent=at(word('old'))
  assert.deepEqual(forkPage(current,pair).glyphs.map(g=>g.text),['melodies','hymns'])
  assert.deepEqual(forkPage(current,parent).glyphs.map(g=>g.text),['songs','old melodies'])
  assert.notEqual(pair.key,parent.key)
  const bright=highlight(current.glyphs,pair).flatMap(g=>g.runs.filter(r=>!r.shade).map(r=>r.text))
  assert.deepEqual(bright,['melodies','hymns'])
  assert.equal(pair.anchor.id,a.id)
  assert.equal(parent.anchor.id,m.id)
  assert.equal(at(word('mystic')),undefined)
  assert.ok(current.glyphs.every(g=>g.runs.every(r=>r.shade===undefined)))
  const p=pieces.find(p=>p.id==='scope'),ex=setup(c,p.script,1440,810)
  const hit=forkOf(ex,ex[1].id)
  const marks=highlight(flat(c,ex,1440,810).glyphs,hit,p.relations).flatMap(g=>g.runs.filter(r=>!r.shade).map(r=>r.text))
  assert.deepEqual(marks,['not','the','reason','the','sole','reason','why'])
})
test('one grapheme at a time in both directions, including composed text',()=>{
  const clusters=['e\u0301','👩🏽‍💻','春','𠮷']
  for(let i=0;i<=4;i++)assert.equal(prefix(clusters.join(''),i/4),clusters.slice(0,i).join(''))
  const g=glyph(c,'e\u0301lan',90,27,18,'a')
  const ink=[]
  const stub={save(){},restore(){},translate(){},fillText:s=>ink.push(s)}
  for(let i=0;i<=12;i++)drawGlyph(stub,{...g,reveal:i/12})
  assert.deepEqual([...new Set(ink)],['e\u0301','e\u0301l','e\u0301la','e\u0301lan'])
})
test('scope is separate from the interface and the geometry is separate from weighting',()=>{
  const list=candidates('all','en')
  assert.ok(list.length>100&&list.every(w=>language(w)==='en'))
  assert.ok(['hiraeth','rouge','l’écoute','a fait ressortir','静けさ','携帯電話','沉默','Sehnsucht'].every(w=>!list.includes(w)))
  assert.ok(candidates('seasons','en').length>0)
  assert.ok(candidates('quiet','en-zh').includes('沉默'))
  assert.ok(!candidates('quiet','en-zh').includes('静けさ'))
  assert.ok(candidates('quiet','all').includes('静けさ'))
  const w=1440,h=810,cam={yaw:.5,pitch:.17,zoom:1}
  const n=setup(c,chord.script,w,h),base=flat(c,n,w,h)
  let prev=0
  for(const spread of [.5,.72,1]){
    const m=scene(c,n,w,h,cam,0,1,1,base,spread)
    const pts=m.anchors.map(p=>project(p,cam,w,h))
    assert.deepEqual(influences(pts,m.mid,m.mid),[.5,.5])
    assert.deepEqual(influences(pts,pts[0],m.mid),[1,0])
    assert.ok(Math.abs(pts[0].x-pts[1].x)>prev)
    prev=Math.abs(pts[0].x-pts[1].x)
  }
})
test('temporary reflow on a smaller screen preserves the original page through subsequent edits',()=>{
  for(const sans of [true,false]){
    chooseFace(sans)
    const W=1440,H=810
    const {nodes,put,m,b}=exercise(W,H)
    put('mothers',clause,m.id,[b.index])
    nodes[0].frame=[W,H,sans]
    const original=flat(c,nodes,W,H),saved=JSON.stringify(nodes)
    for(const [w,h] of [[1440,810],[1360,705],[1536,960],[1080,760],[820,1040],[390,820],[840,390],[320,640],[360,295]]){
      const page=fitPage(c,nodes,w,h)
      checkInk(flat(c,page,w,h),w,h,'fit '+w)
      assert.equal(JSON.stringify(nodes),saved)
      const old=flat(c,page,w,h)
      assert.ok(writeAt(c,page,w,h,{x:w*.68,y:h*.16},'New text',true))
      assert.deepEqual(flat(c,page.slice(0,-1),w,h),old)
      page[0].frame=[w,h,sans]
      const copy=JSON.parse(JSON.stringify(page))
      assert.ok(validBoard(copy))
      const back=fitPage(c,copy,W,H)
      assert.deepEqual(flat(c,back.slice(0,nodes.length),W,H),original)
      checkInk(flat(c,back,W,H),W,H,'returned '+w)
    }
  }
  chooseFace(true)
})
