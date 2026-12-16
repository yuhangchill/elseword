// The same glyph, projection, and similarity routines drive the interactive work and the film.
import {gsap} from 'gsap'
import {readFileSync} from 'node:fs'
import {fonts} from './fonts.mjs'
import {combine,closest,equal,clamp,lerp} from '../src/logic.ts'
import {chooseFace,face,glyph,drawGlyph,morph,measure,label,color,coord,pointSize} from '../src/ink.ts'
import {scene,fork,projection,lexemes,vectorTag,influences,exclusions,mixReadout,textLabel,project} from '../src/space.ts'
import {asPhrase,setup,flat} from '../src/plane.ts'
import {indexEmbeddings} from '../src/embeddings.ts'
import {pieces} from '../src/pieces.ts'
import {shelves} from '../src/words.ts'

fonts()
const bank=new Map()
indexEmbeddings(new Float32Array(readFileSync('public/lexicon.f32').buffer),bank)
export const W=1920,H=1080,fps=60,duration=60
const fs=pointSize(W,H)
const io=gsap.parseEase('power3.inOut'),out=gsap.parseEase('power3.out'),soft=gsap.parseEase('sine.inOut')
const at=(t,a,b,e=io)=>e(clamp((t-a)/(b-a)))
const held=(t,a,b,d=.54)=>at(t,a,a+d,soft)*(1-at(t,b-d,b,soft))
const layout=glyphs=>({glyphs})
const get=(l,id)=>l.glyphs.find(g=>g.id===id)
const place=(q,x,y)=>({...q,x,y})
const all=(c,l)=>{for(const g of l.glyphs)drawGlyph(c,g)}
function compose(c,parts,space=' ',y=H*.49){
  const glyphs=parts.map(([id,s,slot=-1,i=-1])=>glyph(c,s,0,y,fs,id,slot,i))
  const gap=measure(c,space,face(fs))
  let left=(W-glyphs.reduce((sum,g)=>sum+g.w,0)-gap*(glyphs.length-1))*.5
  for(const item of glyphs){item.x=left+item.w/2;left+=item.w+gap}
  return layout(glyphs)
}
function filmLayout(c,p,coords){
  const nodes=setup(c,p.script,W,H)
  if(coords)nodes.forEach((n,i)=>{[n.x,n.y]=coords[i]})
  return {nodes,...flat(c,nodes,W,H)}
}
function caption(c,t,start,end,cn,en){
  const alpha=held(t,start,end,.57)
  if(alpha<.001)return
  c.save()
  c.globalAlpha*=alpha
  c.textAlign='left';c.textBaseline='alphabetic'
  c.fillStyle='#e5e5e5';c.font=face(23);c.fillText(cn,83,H-93+(1-alpha)*8)
  c.fillStyle='#949494';c.font=face(18.5);c.fillText(en,83,H-60+(1-alpha)*7)
  c.restore()
}
function arrow(c,p,a,press=0){
  if(a<=0)return
  c.save()
  c.translate(p.x,p.y);c.scale(1.09-.17*press,1.09-.17*press)
  c.globalAlpha*=a
  c.fillStyle='#ebebeb';c.strokeStyle='#000';c.lineWidth=1.35
  c.beginPath();c.moveTo(0,0);c.lineTo(1,21);c.lineTo(6,16);c.lineTo(10,25)
  c.lineTo(14,23);c.lineTo(10,14);c.lineTo(18,14);c.closePath()
  c.fill();c.stroke();c.restore()
}
function caret(c,x,y,a){
  c.fillStyle=color(a)
  c.fillRect(x,y-fs*.52,1.65,fs*1.06)
}
function fadeIn(g,p){
  return {...g,alpha:g.alpha*p,blur:2.5*(1-p),y:g.y+7*(1-p)}
}
function transfer(a,b,p){
  const g=p<.5?a:b
  return {...g,...coord(a,b,p),size:lerp(a.size,b.size,p),alpha:lerp(a.alpha,b.alpha,p)}
}
// Every beat is seekable. There is no wall-clock animation or frame capture.
function cameraScore(){
  const v={clean:0,unfold:0,pull:0,press:0,turn:0,yaw:-.08,pitch:.016,zoom:1,focus:0,show:0,move:0,join:0}
  const tl=gsap.timeline({paused:true})
  const to=(time,duration,values,ease='power3.inOut')=>tl.to(v,{...values,duration,ease},time)
  to(3.94,1.23,{clean:1})
  to(5.6,1.98,{unfold:1},'expo.inOut')
  to(8.43,1.54,{pull:1},'power2.inOut')
  to(17.34,2.12,{press:1},'power4.inOut')
  to(33.16,1.17,{turn:1})
  to(33.07,4.15,{yaw:1.14,pitch:.31},'power2.inOut')
  to(36.87,3.41,{yaw:.63,pitch:.14,zoom:1.15},'power2.inOut')
  to(37.7,1.96,{focus:1})
  to(40.59,1.44,{show:1})
  to(43.22,1.42,{move:-.48},'power2.inOut')
  to(46.21,2.24,{move:.46},'power2.inOut')
  to(49.45,1.6,{move:0},'power2.inOut')
  to(51.93,1.97,{join:1},'expo.inOut')
  return t=>{tl.time(Math.max(0,t),true);return v}
}
const source=[['s0','I felt,'],['f1','um,'],['f2','um,'],['w0-0','warmth,',0,0],['w0-1','longing,',0,1],['w0-2','sorrow',0,2],['s2','for home.']]
export function film(c){
  chooseFace(true)
  const score=cameraScore()
  const raw=compose(c,source),clean=compose(c,[['s0','I felt'],...source.slice(3)])
  const home=filmLayout(c,pieces[0],[[.234,.506],[.398,.339],[.511,.515],[.578,.661],[.76,.48]])
  const rearranged=layout(home.glyphs.map(g=>g.id==='w0-1'?place(g,882,515):g))
  const spring=filmLayout(c,pieces[1],[[.30,.482],[.440,.258],[.526,.364],[.489,.501],[.558,.613],[.461,.717],[.706,.490]])
  const printed=compose(c,[['s0','春风又'],['w0-4','绿',0,4],['s2','江南岸。']],'')
  const springCenter=get(printed,'w0-4')
  const keynote=filmLayout(c,pieces[2],[[.401,.328],[.474,.477],[.383,.642],[.701,.478]])
  const single=glyph(c,'iPhone',960,H*.49,fs,'s1')
  const words=asPhrase(home.nodes).slots[0]
  const vectors=words.map(w=>bank.get(w))
  const search=weights=>{
    const v=combine(vectors,weights)
    return {v,list:closest(v,bank,shelves.feeling,words)}
  }
  const base=search(equal(3))
  const cloud=projection(vectors,base.list,bank)
  const readings=layout([...home.glyphs,glyph(c,base.list[0].word,1188,403,fs,'found',0,3)])
  const memory=new Map()
  return time=>{
    const t=Math.max(0,time),v=score(t)
    c.save();c.globalAlpha=1;c.fillStyle='#000';c.fillRect(0,0,W,H)
    // One breath is removable. The three attempts stay.
    if(t<11.59){
      c.save();c.globalAlpha=1-at(t,10.74,11.59,soft)
      const reveal=[.18,.92,1.16,1.58,2.12,2.74,3.19]
      const input=layout(raw.glyphs.map((g,i)=>{
        const q=at(t,reveal[i],reveal[i]+.48,out)
        const filler=i===1||i===2
        const vanish=filler?at(t,3.87+i*.07,4.47+i*.07,soft):0
        return {...fadeIn(g,q),alpha:q*(filler?.48:1)*(1-vanish),blur:2*(1-q)+3*vanish}
      }))
      const line=morph(input,clean,v.clean)
      const loose=morph(line,rearranged,v.unfold)
      const view=morph(loose,home,v.pull)
      all(c,view)
      const w=get(view,'w0-1')
      if(w){
        const p=coord({x:746,y:655},{x:w.x+23,y:w.y+6},at(t,7.37,8.21,out))
        const a=held(t,7.34,10.52,.42)
        arrow(c,p,a,held(t,8.23,10.04,.14))
      }
      c.restore()
      caption(c,t,.85,5.42,'说到一半，我停了一下。','I paused in the middle of a sentence.')
      caption(c,t,5.56,11.03,'三个词，我都想留下。','I meant all three words.')
    }
    // Five recorded choices for the same character. The four earlier readings press into the last.
    if(t>=11.3&&t<21.57){
      c.save();c.globalAlpha=held(t,11.3,21.57,.75)
      const prefix=get(spring,'s0'),suffix=get(spring,'s2')
      const open=at(t,11.96,13.63,io)
      const spread=open*(1-v.press)
      for(const block of [prefix,suffix]){
        const q=get(printed,block.id)
        all(c,layout([place(block,lerp(q.x,block.x,spread),lerp(q.y,block.y,spread))]))
      }
      const verbs=spring.glyphs.filter(g=>g.slot===0)
      for(const [i,verb] of verbs.entries()){
        const cue=[11.61,12.9,13.84,14.74,15.73][i]
        const enter=at(t,cue,cue+.82,out)
        const back=at(t,17.23+i*.096,19.20+i*.08)
        const s=at(t,cue+.13,cue+1.38,io)*(1-back)
        const slot=place(verb,springCenter.x+(i-4)*1.05*back,springCenter.y+(i-4)*1.46*back)
        const g=transfer(slot,verb,s)
        g.alpha=enter*(i===4?1:1-back*.9)*(i===4?1:1-at(t,19.25,20.15))
        g.blur=(1-enter)*2.7+(i!==4?back*2.8:0)
        drawGlyph(c,g)
      }
      c.restore()
      caption(c,t,11.43,16.97,'王安石《泊船瓜洲》　·　洪迈笔记中提到的五个字','Five recorded choices for one verb in a poem by Wang Anshi.')
      caption(c,t,17.13,21.45,'最后落在一个「绿」字上。','He settled on 绿. The wind turns the riverbank green.')
    }
    // The list from Macworld collapses to the one device it describes.
    if(t>=21.39&&t<29.24){
      c.save();c.globalAlpha=held(t,21.39,29.24,.8)
      const times=[21.55,22.47,23.51]
      const collapse=at(t,26.19,27.83,io)
      for(const [i,g] of keynote.glyphs.slice(0,3).entries()){
        const a=at(t,times[i],times[i]+.83,out)
        const m=at(t,26.04+.087*i,27.62+.06*i)
        const end=place(g,single.x,single.y+2*(i-1))
        const shown=transfer(g,end,m)
        const vanish=at(t,26.75+.08*i,27.53+.08*i,soft)
        drawGlyph(c,{...fadeIn(shown,a),alpha:a*(1-vanish),blur:(1-a)*3+vanish*3.3})
      }
      const target=transfer(keynote.glyphs[3],single,collapse)
      const a=at(t,24.89,25.77,soft)
      drawGlyph(c,{...target,alpha:a})
      c.restore()
      caption(c,t,21.73,25.53,'史蒂夫·乔布斯　·　2007 年 Macworld 发布会','Steve Jobs   /   Macworld, San Francisco   /   2007')
      caption(c,t,25.53,29.13,'三种说法，指向同一件东西。','Three descriptions. One device.')
    }
    // Re-enter the same hand-placed words. No guides, field lines, or simulated canvas texture.
    if(t>=29.08&&t<56.75){
      c.save();c.globalAlpha=held(t,29.08,56.75,.83)
      const cam={yaw:v.yaw,pitch:v.pitch,zoom:v.zoom}
      const view=scene(c,home.nodes,W,H,cam,0,v.focus,v.show)
      const oriented=morph(home,layout(view.labels),v.turn)
      let current=oriented
      if(t<33.08){
        const times=[29.27,29.85,30.57,31.26,31.75]
        current=layout(home.glyphs.map((g,i)=>{
          const start=times[i],len=g.text.length
          const n=Math.min(len,Math.max(0,Math.floor((t-start)*21)))
          const s=g.text.slice(0,n),left=g.x-g.w/2
          const newWidth=measure(c,s,face(fs))
          if(t>start-.08&&t<start+len/21+.17)caret(c,left+newWidth+1.5,g.y,.89)
          return {...g,x:left+newWidth/2,text:s,lines:[s],alpha:+!!n}
        }))
      }
      const pivot=view.markers[0]
      if(t>=33&&v.show<1)fork(c,oriented.glyphs,pivot,v.turn*(1-v.show),v.focus>.5)
      let word
      if(v.show>0){
        const pts=view.anchors.map(a=>project(a,cam,W,H))
        const p=coord(view.mid,pts[v.move<0?0:2],Math.abs(v.move))
        const weights=influences(pts,p,view.mid)
        const {v:mix,list}=search(weights)
        const q=glyph(c,list[0].word,p.x+162,p.y-45,fs,'found',-2,-2)
        word=q
        const avoid=exclusions(view.labels,{...q,w:211,h:q.h+40,y:q.y+16},p,0)
        const near=lexemes(c,cloud,list,view.anchors,cam,W,H,t,avoid,1)
        const alive=new Set(near.map(g=>g.text))
        for(const [key,g] of memory){
          if(!alive.has(key)){
            g.alpha*=.78
            if(g.alpha<.004||key===q.text)memory.delete(key)
          }
        }
        near.forEach(g=>{
          const old=memory.get(g.text)
          const fade=at(t,40.73+g.index*.028,41.82+g.index*.031,out)
          g.alpha=lerp(old?.alpha??0,g.alpha*fade,.113)
          memory.set(g.text,g)
        })
        const strength=v.show*(1-at(t,51.88,52.91))
        for(const g of memory.values())drawGlyph(c,{...g,alpha:g.alpha*strength})
        for(const g of view.labels.filter(g=>g.slot===0)){
          textLabel(c,Math.round(weights[g.index]*100)+'%',g.x,g.y+g.h*.56+16,.71*strength,14,'center')
        }
        if(strength>.001){
          mixReadout(c,q,p,mix,list[0].score,strength,1.35)
          const gloss=q.text==='tristeza'?'PT / ES    悲伤':q.text==='温暖'?'ZH    warmth':'EN    渴望'
          label(c,gloss,q.x,q.y+q.h+56,17,.6*strength)
        }
        if(v.join>0)current=morph(layout([...oriented.glyphs,{...q,alpha:1-strength}]),readings,v.join)
      }
      all(c,current)
      const heldWord=get(current,'w0-0')
      if(heldWord)vectorTag(c,heldWord,bank.get('warmth'),W,H,held(t,32.06,34.18,.45))
      const pos=coord({x:444,y:737},{x:pivot.x+1,y:pivot.y+2},at(t,36.77,37.86,out))
      arrow(c,pos,held(t,36.77,38.45,.38),held(t,37.78,38.14,.13))
      if(t>38.5&&t<41.5){
        const q=held(t,38.67,41.39,.56)
        const dst={x:pivot.x-13,y:pivot.y-38}
        label(c,'附近的词',pivot.x,pivot.y-39,19,q*.94)
        const pointer=coord({x:pivot.x+133,y:pivot.y+61},dst,at(t,39.70,40.60,out))
        arrow(c,pointer,held(t,39.48,41.11,.3),held(t,40.50,40.84,.095))
      }
      if(word){
        const end={x:word.x+18,y:word.y+4}
        arrow(c,coord({x:1347,y:701},end,at(t,50.96,51.98,out)),held(t,50.94,52.53,.38),held(t,51.88,52.25,.15))
      }
      c.restore()
      caption(c,t,29.25,33.82,'在空白处落笔。','Place a word anywhere.')
      caption(c,t,34.05,38.45,'转过来看，它们长在同一处分叉上。','Turn the page in space. The words share a fork.')
      caption(c,t,38.58,42.84,'选中这一处，再看看附近的词。','Focus here to reveal nearby words.')
      caption(c,t,43.01,49.84,'靠近哪个词，它的分量就更重。','Move closer to a word to give it more weight.')
      caption(c,t,50.11,56.26,'再带一个词，回到原来的句子里。','Bring another word back to the sentence.')
    }
    if(t>=56.58){
      const a=held(t,56.58,59.93,.79)
      label(c,'Elseword',W*.478,H*.492+4*(1-a),32,a)
      label(c,'叠言',W*.548,H*.492+4*(1-a),22,a*.75)
    }
    c.restore()
  }
}

