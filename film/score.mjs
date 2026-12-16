// Every frame uses the same unwrapped word advances, occurrence matching and
// projection as the canvas. No wall clock, particle paths or captured screen.
import {gsap} from 'gsap'
import {readFileSync} from 'node:fs'
import {fonts} from './fonts.mjs'
import {combine,closest,equal,clamp,lerp,reading} from '../src/logic.ts'
import {chooseFace,face,glyph,drawGlyph,motion,morph,measure,color,pointSize,lineLayout} from '../src/ink.ts'
import {scene,projection,lexemes,vectorTag,influences,exclusions,mixReadout,textLabel,project} from '../src/space.ts'
import {asPhrase,setup,flat,copy} from '../src/plane.ts'
import {attachWord} from '../src/selection.ts'
import {indexEmbeddings} from '../src/embeddings.ts'
import {pieces} from '../src/pieces.ts'
import {shelves} from '../src/words.ts'

fonts()
const bank=new Map(),buffer=readFileSync('public/lexicon.f32')
indexEmbeddings(new Float32Array(buffer.buffer,buffer.byteOffset,buffer.byteLength/4),bank)
export const W=1920,H=1080,fps=60,duration=60
const fs=pointSize(W,H)
const smooth=gsap.parseEase('power2.inOut'),sine=gsap.parseEase('sine.inOut')
const at=(t,a,b,e=smooth)=>e(clamp((t-a)/(b-a)))
const reveal=(t,a,b)=>at(t,a,b,n=>.62*n+.38*sine(n))
const layout=glyphs=>({glyphs})
const left=g=>g.x-g.w/2
const all=(c,l)=>{for(const g of l.glyphs)drawGlyph(c,g)}
const credits=[
  [0,'那段录音   ·   叠言原创，虚构口述','The recording   /   Fictional transcript, Elseword'],
  [5.8,'他停下来以后，录音里还剩什么？','What did the recording keep after he stopped speaking?'],
  [11.55,'林登·约翰逊   ·   记者会答问，1965 年 3 月 13 日','Lyndon B. Johnson   /   News conference, 13 March 1965'],
  [16.22,'他只多说了一个词。','He added a single word.'],
  [18.72,'试写   ·   点在 why 上，后半句给新写法让出位置。','A variation   /   Click “why” and the words after it make room.'],
  [21.6,'欧阳修   ·   《醉翁亭记》','Ouyang Xiu   /   The Pavilion of the Old Drunkard'],
  [26.58,'四季的景象在这里读成同一句。','Four seasons share an ending.'],
  [29.24,'念家   ·   叠言原创，虚构口述','Homesick   /   Fictional transcript, Elseword'],
  [33.6,'转动时，沿着字读下去。','Follow the words as the sentence turns.'],
  [37.85,'在三维聚焦一个分叉，查看词向量。','Focus on a fork in 3D to inspect a word vector.'],
  [41.44,'三个词之间，还能读到什么？','What other words lie between these three?'],
  [44.07,'向一个词靠近，就给它更大的分量。','Move closer to give a word more weight.'],
  [51.94,'把另一种说法带回原句。','Bring a new reading back to the sentence.']
]
function note(c,t){
  const [start,zh,en]=credits.findLast(([time])=>time<=t)
  const u=at(t,start,start+.38,gsap.parseEase('power2.out'))
  c.save();c.textAlign='left';c.textBaseline='alphabetic'
  c.beginPath();c.rect(74,H-111,875*u,70);c.clip()
  c.fillStyle=color(.85);c.font=face(17);c.fillText(zh,80,H-83)
  c.fillStyle=color(.54);c.font=face(14.5);c.fillText(en,80,H-57)
  c.restore()
}
function caret(c,x,y){
  c.fillStyle=color(1)
  c.beginPath();c.roundRect(x,y-fs*.41,2.2,fs*.82,1);c.fill()
}
function phrase(c,id){
  const piece=pieces.find(p=>p.id===id)
  const nodes=setup(c,piece.script,W,H)
  const plane=flat(c,nodes,W,H)
  const start=left(plane.glyphs[0])
  const text=s=>lineLayout(c,asPhrase(nodes),s,W,H,start)
  return {piece,nodes,plane,text}
}
function take(c,g,t,start,end){
  const q=reveal(t,start,end)
  if(q>0)drawGlyph(c,{...g,reveal:q})
}
function forkWord(c,stage,word,value){
  const parent=stage.nodes.find(n=>n.text.startsWith(word))
  const nodes=copy(stage.nodes)
  const branch=attachWord(c,nodes,W,H,{id:parent.id,start:0,end:word.length},value)
  const result=flat(c,nodes,W,H)
  const ink=result.glyphs.find(g=>g.id===branch.id)
  const move=motion(stage.plane,layout(result.glyphs.filter(g=>g!==ink)))
  return {move,ink}
}
export function film(c){
  chooseFace(true)
  const voice=phrase(c,'voice'),scope=phrase(c,'scope'),seasons=phrase(c,'seasons'),home=phrase(c,'home')
  const first=reading(voice.piece.script,[0]).replace(/。$/,'')
  const spoken=voice.text(first.replace('是他的声音','呃，呃，是他的声音'))
  const clean=voice.text(first)
  const trim=motion(spoken,clean)
  const spread=motion(clean,layout(voice.plane.glyphs.slice(0,2)))
  const restart=scope.text(scope.piece.line)
  const repair=motion(restart,scope.plane)
  const writing=forkWord(c,scope,'why','for which')
  const words=asPhrase(home.nodes).slots[0]
  const vectors=words.map(w=>bank.get(w))
  const search=weights=>{
    const v=combine(vectors,weights)
    return {v,list:closest(v,bank,shelves.feeling,words)}
  }
  const base=search(equal(3))
  const cloud=projection(vectors,base.list,bank)
  const fixed={yaw:.63,pitch:.15,zoom:1}
  const projectHome=(cam,focus,explore)=>scene(c,home.nodes,W,H,cam,0,focus,explore,home.plane)
  const spatial=layout(projectHome(fixed,0,0).labels)
  const focused=layout(projectHome(fixed,1,0).labels)
  const nearby=projectHome(fixed,1,1)
  const openFocus=motion(spatial,focused)
  const openSpace=motion(focused,layout(nearby.labels))
  const pts=nearby.anchors.map(a=>project(a,fixed,W,H))
  const nodes=setup(c,home.piece.script.replace('sorrow]','sorrow|'+base.list[0].word+']'),W,H)
  const back=flat(c,nodes,W,H)
  const wordId=back.glyphs.find(g=>g.text===base.list[0].word).id
  const point=nearby.mid
  const result=word=>glyph(c,word,point.x,point.y-102,fs,wordId,-2,-2)
  const seed=result(base.list[0].word)
  const settle=motion(layout([...nearby.labels,seed]),back)
  const avoid=exclusions(nearby.labels,{...seed,w:247,h:seed.h+53,y:seed.y+25},point,0)
  const near=lexemes(c,cloud,base.list,nearby.anchors,fixed,W,H,0,avoid,1,true)
  const accepted=home.text(reading(home.piece.script.replace('sorrow]','sorrow|'+seed.text+']'),[3]))
  const select=motion(back,accepted)
  const title=glyph(c,'Elseword    叠言',W/2,H*.48,fs,'title')
  return time=>{
    const t=Math.max(0,time)
    c.save();c.fillStyle='#000';c.fillRect(0,0,W,H)
    if(t<11.55){
      if(t<3.92){
        const g=spoken.glyphs[0],stop=g.text.indexOf('呃')
        const end=g.text.indexOf('是他的声音')
        const advances=g.runs.map(r=>r.start<stop?0:r.start<end?1:2)
        const lengths=[0,0,0]
        g.runs.forEach((r,i)=>lengths[advances[i]]+=r.w)
        const d=lengths[0]*reveal(t,0,2.85)+lengths[1]*reveal(t,2.94,3.36)+lengths[2]*reveal(t,3.39,3.9)
        drawGlyph(c,{...g,reveal:d/lengths.reduce((a,b)=>a+b)})
        if(t<.16)caret(c,left(g)+d+1,g.y)
      }else if(t<5.65)all(c,trim(at(t,3.92,4.94)))
      else{
        all(c,spread(at(t,5.65,6.57)))
        take(c,voice.plane.glyphs[2],t,6.54,7.83)
        take(c,voice.plane.glyphs[3],t,8.03,9.76)
        take(c,voice.plane.glyphs[4],t,9.76,9.86)
      }
    }else if(t<21.6){
      if(t<16.12)take(c,restart.glyphs[0],t,11.08,15.66)
      else if(t<18.72)all(c,repair(at(t,16.12,17.49)))
      else{
        const g=writing.ink
        const n=clamp(Math.floor((t-19.05)*11),0,g.text.length)
        const word=g.text.slice(0,n)
        const width=measure(c,word,face(fs))
        const fraction=clamp((t-19.05)*11/g.text.length)
        const shift=clamp((fraction*g.w-measure(c,'why',face(fs)))/(g.w-measure(c,'why',face(fs))))
        all(c,writing.move(sine(shift)))
        if(word)drawGlyph(c,glyph(c,word,left(g)+width/2,g.y,fs,g.id,0,1))
        if(t<20.15)caret(c,left(g)+width+2,g.y)
      }
    }else if(t<29.24){
      if(t<26.65){
        const beats=[[21.28,23.17],[23.23,23.68],[23.76,24.13],[24.21,24.59],[24.72,25.14],[25.17,26.59]]
        seasons.plane.glyphs.forEach((g,i)=>take(c,g,t,...beats[i]))
      }else{
        const camera={yaw:lerp(-.75,1.9,at(t,26.65,29.24,sine)),pitch:.16,zoom:1}
        const form=scene(c,seasons.nodes,W,H,camera,0,0,0,seasons.plane)
        all(c,morph(seasons.plane,layout(form.labels),at(t,26.65,27.58)))
      }
    }else if(t<33.16){
      const beats=[[29.01,30.66],[30.71,31.06],[31.29,31.67],[31.85,32.17],[32.26,33.13]]
      home.plane.glyphs.forEach((g,i)=>take(c,g,t,...beats[i]))
    }else if(t<37.85){
      const cam={yaw:lerp(-1.36,fixed.yaw,at(t,33.16,37.85,sine)),pitch:fixed.pitch,zoom:1}
      const tilted=layout(projectHome(cam,0,0).labels)
      all(c,morph(home.plane,tilted,at(t,33.16,34.34)))
    }else if(t<40.62){
      all(c,openFocus(at(t,37.85,38.94)))
      if(t>=39.04&&t<40.59){
        const g=focused.glyphs[0]
        vectorTag(c,g,vectors[0],W,H,1,undefined,focused.glyphs)
      }
    }else if(t<51.94){
      const anchor=openSpace(at(t,40.62,41.83))
      const move=at(t,43.52,45.45)-at(t,45.9,47.58)
      const pull=at(t,47.38,48.84)-at(t,49.32,50.99)
      const p={x:point.x+(pts[2].x-point.x)*move*.47+(pts[0].x-point.x)*pull*.52,
        y:point.y+(pts[2].y-point.y)*move*.47+(pts[0].y-point.y)*pull*.52}
      const weights=influences(pts,p,point)
      const {v,list}=search(weights)
      const q=result(list[0].word)
      const open=at(t,41.34,42.5)
      for(const [i,g] of near.entries()){
        if(g.text===q.text)continue
        const travel=at(t,41.28+i*.029,42.47+i*.029)-at(t,50.99+i*.012,51.87+i*.003)
        if(travel<=0)continue
        const x=lerp(point.x,g.x,.65+.35*travel),y=lerp(point.y,g.y,.65+.35*travel)
        drawGlyph(c,{...g,x,y,reveal:travel})
      }
      if(open>0){
        if(t<51.84)mixReadout(c,q,p,v,list[0].score,1,1.22)
        else drawGlyph(c,q)
      }
      all(c,anchor)
      if(t>=41.76&&t<51.84)for(const g of nearby.labels){
        textLabel(c,Math.round(weights[g.index]*100)+'%',g.x,g.y+g.h*.5+13,.67,12,'center')
      }
    }else if(t<56.89){
      if(t<54.46)all(c,settle(at(t,51.94,53.69)))
      else all(c,select(at(t,54.46,55.53)))
    }else{
      take(c,title,t,56.66,57.75)
    }
    if(t<56.89)note(c,t)
    c.restore()
  }
}
