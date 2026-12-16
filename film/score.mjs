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
  const v={clean:0,turn:0,yaw:-.08,pitch:.016,zoom:1,focus:0,show:0,move:0,join:0}
  const tl=gsap.timeline({paused:true})
  const to=(time,duration,values,ease='power3.inOut')=>tl.to(v,{...values,duration,ease},time)
  to(3.94,1.23,{clean:1})
  to(33.16,1.17,{turn:1})
  to(33.07,4.15,{yaw:1.14,pitch:.31},'power2.inOut')
  to(36.87,3.41,{yaw:.63,pitch:.14,zoom:1.055},'power2.inOut')
  to(37.7,1.96,{focus:1})
  to(40.59,1.44,{show:1})
  to(43.22,1.42,{move:-.48},'power2.inOut')
  to(46.21,2.24,{move:.46},'power2.inOut')
  to(49.45,1.6,{move:0},'power2.inOut')
  to(51.93,1.97,{join:1},'expo.inOut')
  return t=>{tl.time(Math.max(0,t),true);return v}
}
const piece=id=>pieces.find(p=>p.id===id)
const linear=n=>n
function say(g,t,start,end){
  const amount=at(t,start,end,linear)
  return {...fadeIn(g,at(t,start,start+Math.min(.45,end-start),out)),reveal:amount}
}
function type(c,g,t,start){
  const n=clamp(Math.floor((t-start)*19),0,g.text.length)
  const text=g.text.slice(0,n),x=g.x-g.w*.5
  const w=measure(c,text,face(fs))
  if(t>start-.065&&t<start+g.text.length/19+.16)caret(c,x+w+1,g.y,.79)
  return {...g,x:x+w/2,text,lines:[text],alpha:+!!text}
}
export function film(c){
  chooseFace(true)
  const score=cameraScore()
  const voice=filmLayout(c,piece('voice'))
  const [lead,answer]=voice.glyphs
  const raw=compose(c,[['s0',lead.text],['f1','呃，'],['f2','呃，'],['w0-0',answer.text,0,0]],'')
  const clean=compose(c,[['s0',lead.text],['w0-0',answer.text,0,0]],'')
  const scope=filmLayout(c,piece('scope'))
  const restart=compose(c,[['s0','That is not '],['w0-0','the reason',0,0],['cue',', though, or rather, that is not '],
    ['w0-1','the sole reason',0,1],['s2',' why I should be interested in what they are doing.']],'')
  const printed=compose(c,[['s0','That is not'],['w0-1','the sole reason',0,1],['s2','why I should be interested in what they are doing.']])
  const flute=filmLayout(c,piece('flute'))
  const poem=compose(c,[['s0',get(flute,'s0').text],['w0-0','如怨',0,0],['w0-1','如慕',0,1],['etc','、'],['w0-2','如泣',0,2],['w0-3','如诉',0,3],['s2',get(flute,'s2').text]],'')
  const home=filmLayout(c,piece('home'),[[.225,.494],[.437,.347],[.509,.518],[.564,.686],[.772,.467]])
  const wordsAt=[29.22,30.71,31.29,31.85,32.33]
  const words=asPhrase(home.nodes).slots[0]
  const vectors=words.map(w=>bank.get(w))
  const search=weights=>{
    const v=combine(vectors,weights)
    return {v,list:closest(v,bank,shelves.feeling,words)}
  }
  const base=search(equal(3))
  const cloud=projection(vectors,base.list,bank)
  const readings=compose(c,[['s0',get(home,'s0').text],['found',base.list[0].word,0,3],['s2',get(home,'s2').text]])
  // Both long halves are unwrapped in the closing shot.
  const returnTo=layout(home.glyphs.concat(glyph(c,base.list[0].word,1132,399,fs,'found',0,3)))
  const memory=new Map()
  return time=>{
    const t=Math.max(0,time),v=score(t)
    c.save();c.globalAlpha=1;c.fillStyle='#000';c.fillRect(0,0,W,H)
    // The listener is already partway through a sentence when the hesitation occurs.
    if(t<11.59){
      c.save();c.globalAlpha=1-at(t,10.92,11.59,soft)
      const timing=[[.12,2.96],[3.02,3.36],[3.43,3.79],[4.24,5.05]]
      const spoken=layout(raw.glyphs.map((g,i)=>{
        const item=say(g,t,...timing[i])
        if(i===1||i===2)item.alpha*=.48*(1-at(t,3.88+i*.07,4.39+i*.075,soft))
        return item
      }))
      const trimmed=layout(clean.glyphs.map((g,i)=>i?say(g,t,...timing[3]):g))
      const sentence=morph(spoken,trimmed,v.clean)
      const open=at(t,5.32,6.9)
      for(const g of voice.glyphs){
        if(g.index<1){
          const start=get(sentence,g.id)
          const moved=transfer(start,g,open)
          drawGlyph(c,{...moved,reveal:start.reveal,blur:start.blur})
        }else if(g.index===1)drawGlyph(c,say(g,t,6.39,7.66))
        else drawGlyph(c,say(g,t,8.02,9.87))
      }
      for(const g of sentence.glyphs.filter(x=>x.id.startsWith('f')))drawGlyph(c,g)
      c.restore()
      caption(c,t,.7,5.31,'那段录音　　·　　口述示例','The recording    /    A spoken draft')
      caption(c,t,5.46,11.25,'我舍不得删掉的，究竟是哪一段？','Which part was I trying to keep?')
    }
    // A recorded repair. The cue fades, leaving a shared subject and a shared relative clause.
    if(t>=11.3&&t<21.57){
      c.save();c.globalAlpha=held(t,11.3,21.57,.67)
      const timing=[[11.42,11.99],[12.04,12.58],[12.71,13.78],[13.86,14.52],[14.64,15.92]]
      const open=at(t,16.13,17.40)
      const start=layout(restart.glyphs.map((g,i)=>{
        const a=say(g,t,...timing[i])
        if(i===2)a.alpha*=.71*(1-at(t,15.95,16.38,soft))
        return a
      }))
      const branched=morph(start,scope,open)
      const press=at(t,18.52,19.88)
      for(const g of branched.glyphs){
        const dst=get(printed,g.id)
        if(dst)drawGlyph(c,{...transfer(g,dst,press),reveal:g.reveal})
        else if(g.id==='w0-0'){
          const r=at(t,18.13,19.59)
          const point=get(printed,'w0-1')
          const y=lerp(g.y,point.y-4,r)
          drawGlyph(c,{...place(g,lerp(g.x,point.x,r),y),alpha:g.alpha*(1-at(t,18.25,19.22,soft)),blur:r*4.2})
        }else drawGlyph(c,g)
      }
      c.restore()
      caption(c,t,11.42,15.97,'林登·约翰逊　　·　　记者会答问，1965 年 3 月 13 日','Lyndon B. Johnson    /    News conference    /    13 March 1965')
      caption(c,t,16.03,21.34,'他说到一半，把「原因」改成了「唯一的原因」。','A single word changes the claim.')
    }
    // All four similes coexist in the poem. They return together to the line.
    if(t>=21.39&&t<29.24){
      c.save();c.globalAlpha=held(t,21.39,29.24,.72)
      const timings=[[21.44,23.12],[23.23,23.72],[23.78,24.15],[24.24,24.67],[24.76,25.26],[25.39,26.61]]
      const incoming=layout(flute.glyphs.map((g,i)=>{
        const m=say(g,t,...timings[i])
        if(i===1)m.y=lerp(H*.48,g.y,at(t,23.39,23.99,soft))
        return m
      }))
      const turn=at(t,26.58,27.82)
      all(c,morph(incoming,poem,turn))
      c.restore()
      caption(c,t,21.66,25.44,'苏轼　　·　　《前赤壁赋》','Su Shi    /    First Rhapsody on the Red Cliffs')
      caption(c,t,25.52,29.12,'四个比喻，说的都是同一声箫。','Four similes for the sound of one flute.')
    }
    // A second spoken draft. The whole thought leads into a spatial exploration.
    if(t>=29.08&&t<56.75){
      c.save();c.globalAlpha=held(t,29.08,56.75,.83)
      const cam={yaw:v.yaw,pitch:v.pitch,zoom:v.zoom}
      const view=scene(c,home.nodes,W,H,cam,0,v.focus,v.show)
      const oriented=morph(home,layout(view.labels),v.turn)
      let current=oriented
      if(t<33.16){
        current=layout(home.glyphs.map((g,i)=>g.slot<0?say(g,t,wordsAt[i],i===0?30.63:33.11):type(c,g,t,wordsAt[i])))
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
          const gloss={tristeza:'PT / ES    悲伤',温暖:'ZH    warmth',yearning:'EN    渴望',sadness:'EN    悲伤',tenderness:'EN    温柔'}[q.text]
          if(gloss)label(c,gloss,q.x,q.y+q.h+56,17,.6*strength)
        }
        if(v.join>0){
          current=morph(layout([...oriented.glyphs,{...q,alpha:1-strength}]),returnTo,v.join)
          if(t>=53.47){
            current=layout(current.glyphs.map(g=>({...g})))
            const k=at(t,53.47,54.66)
            for(const g of current.glyphs){
              const dst=get(readings,g.id)
              if(!dst){g.alpha*=1-at(t,53.43,54.09,soft);continue}
              if(g.id==='s0'){
                // Reflow the two lines as separate, continuous runs. Each ends
                // on the same baseline at its exact offset in the full sentence.
                let before=''
                for(const [i,line] of g.lines.entries()){
                  const w=measure(c,line,face(fs))
                  const x=dst.x-dst.w/2+measure(c,before,face(fs))+w/2
                  const y=g.y+(i-(g.lines.length-1)/2)*fs*1.42
                  const across=at(t,53.55,54.34,soft)
                  const down=at(t,54.07,54.68,soft)
                  label(c,line,lerp(g.x,x,across),lerp(y,dst.y,down),fs,g.alpha)
                  before+=line+' '
                }
                g.alpha=0
              }else Object.assign(g,transfer(g,dst,k))
            }
          }
        }
      }
      all(c,current)
      const heldWord=get(current,'w0-0')
      if(heldWord)vectorTag(c,heldWord,bank.get('warmth'),W,H,held(t,32.06,34.18,.45))
      const pos=coord({x:444,y:737},{x:pivot.x+1,y:pivot.y+2},at(t,36.77,37.86,out))
      arrow(c,pos,held(t,36.77,38.45,.38),held(t,37.78,38.14,.13))
      if(t>38.5&&t<41.5){
        const q=held(t,38.67,41.39,.56)
        const dst={x:pivot.x+80,y:pivot.y-3}
        label(c,'附近的词',pivot.x+84,pivot.y-5,19,q*.94)
        const pointer=coord({x:pivot.x+133,y:pivot.y+61},dst,at(t,39.70,40.60,out))
        arrow(c,pointer,held(t,39.48,41.11,.3),held(t,40.50,40.84,.095))
      }
      if(word){
        const end={x:word.x+18,y:word.y+4}
        arrow(c,coord({x:1347,y:701},end,at(t,50.96,51.98,out)),held(t,50.94,52.53,.38),held(t,51.88,52.25,.15))
      }
      c.restore()
      caption(c,t,29.25,33.82,'在空白处，把没说完的话接下去。','Continue the sentence anywhere on the page.')
      caption(c,t,34.05,38.45,'转过来，看看这句话从哪里分叉。','Rotate the sentence to see where it branches.')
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

