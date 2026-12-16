import {clamp,lerp} from './logic.ts'
import type {Phrase,XY,Vec} from './logic.ts'

export type Ctx=CanvasRenderingContext2D
// Offsets refer to the source string in UTF-16, the same convention as DOM selection.
export type Run=XY & {text:string,start:number,end:number,w:number,angle?:number,k?:number,cut?:number}
export type Glyph=XY & {
  id:string,text:string,w:number,h:number,size:number,alpha:number,italic:boolean,
  slot:number,index:number,lines:string[],runs:Run[],reveal?:number,start?:number,end?:number
}
export type Layout={glyphs:Glyph[]}
export const pointSize=(W:number,H:number)=>.8*clamp(Math.min(W*.01475,H*.027),16,29)
export const leading=1.32
export const color=(alpha:number)=>`rgba(248,248,246,${clamp(alpha)})`
export const PI=Math.PI
export const ease=(t:number)=>{t=clamp(t);return t*t*(3-2*t)}
export function coord(a:XY,b:XY,t:number){return {x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t)}}
export const han=(s:string)=>/[\p{Script=Han}\u3000-\u303f\uff01-\uff60]/u.test(s)
let sans=true
export const isSans=()=>sans
export const chooseFace=(value:boolean)=>{sans=value}
export function face(size:number,italic=false){
  if(sans)return `400 ${size.toFixed(2)}px "Helvetica Neue",Helvetica,Arial,"PingFang SC","Noto Sans SC",sans-serif`
  return `400 ${size.toFixed(2)}px "${italic?'EW Italic':'EW Roman'}","Noto Serif SC","Songti SC",serif`
}
export function mono(size:number){return `400 ${size}px "IBM Plex Mono",monospace`}
export function measure(c:Ctx,t:string,font:string){
  c.font=font
  return c.measureText(t).width
}
export function label(c:Ctx,s:string,x:number,y:number,size:number,alpha=1,italic=false,progress=1){
  if(progress<=0)return
  c.font=face(size,italic&&!han(s));c.textAlign='center';c.textBaseline='alphabetic'
  c.fillStyle=color(alpha)
  if(progress<1){
    const w=c.measureText(s).width
    c.save();c.beginPath();c.rect(x-w/2-size*.12,y-size,w*progress+size*.12,size*2);c.clip()
  }
  c.fillText(s,x,y+size*(han(s)?.34:sans?.292:.306))
  if(progress<1)c.restore()
}
export function dot(c:Ctx,x:number,y:number,r:number,a=1){
  c.beginPath();c.arc(x,y,Math.max(.01,r),0,2*PI);c.fillStyle=color(a);c.fill()
}
const wordSegmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'word'}):null
const characters=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'grapheme'}):null
function units(t:string){
  const words=wordSegmenter?Array.from(wordSegmenter.segment(t),p=>p.segment):
    t.match(/[\p{Script=Han}]|[\p{L}\p{M}\p{N}’'-]+|\s+|./gu)??[]
  const result:string[]=[]
  for(const w of words){
    if(result.length&&(/^[，。！、？：；」）”’》〉….,!?:;)\]]/u.test(w)||/[「“‘(（《〈]$/u.test(result.at(-1)!)))result[result.length-1]+=w
    else result.push(w)
  }
  return result
}
// A single stable measure. Prefer a complete clause near the margin, never balance
// every short clause into two half lines. Only a word wider than the page can break.
export function wrap(c:Ctx,t:string,max:number,font:string){
  c.font=font
  if(!Number.isFinite(max)||c.measureText(t).width<=max+.05)return [t]
  max=Math.max(max,1)
  const chunks=units(t).flatMap(w=>c.measureText(w).width<=max?w:
    characters?Array.from(characters.segment(w),a=>a.segment):Array.from(w))
  const lines:string[]=[]
  for(let i=0;i<chunks.length;){
    let j=i,last=-1
    let line=''
    while(j<chunks.length){
      const next=line+chunks[j]
      const width=c.measureText(next.trimEnd()).width
      if(width>max+.05&&j>i)break
      if(width>max*.52&&/[，。！、？：；」）”》.,!?:;]$/u.test(next))last=j+1
      line=next;j++
    }
    if(j<chunks.length&&last>i)j=last
    else if(j<chunks.length&&j>i+1){
      // A one-word orphan has no useful rhythm. Bring a short constituent
      // with it, without changing the number of lines.
      while(j>i+2&&c.measureText(chunks.slice(j).join('').trim()).width<max*.26&&
          c.measureText(chunks.slice(j-1).join('').trim()).width<=max)j--
    }
    const piece=chunks.slice(i,j).join('').trim()
    if(piece)lines.push(piece)
    i=j
    while(i<chunks.length&&!chunks[i].trim())i++
  }
  return lines.length?lines:[t]
}
export function glyph(c:Ctx,t:string,x:number,y:number,sz:number,id:string,slot=-1,index=-1,max=Infinity,turn?:number):Glyph{
  const italic=slot>=0&&!han(t)
  const font=face(sz,italic)
  const lines=turn&&turn<t.length?[...wrap(c,t.slice(0,turn).trim(),max,font),...wrap(c,t.slice(turn).trim(),max,font)]:wrap(c,t,max,font)
  const w=Math.max(...lines.map(l=>measure(c,l,font)),.01)
  const runs:Run[]=[]
  let offset=0
  for(const [i,line] of lines.entries()){
    const from=t.indexOf(line,offset)
    const dy=(i-(lines.length-1)/2)*sz*leading
    // Keep a Latin word together so kerning and ligatures survive the projection.
    const words=wordSegmenter?Array.from(wordSegmenter.segment(line),p=>p.segment):
      line.match(/[\p{Script=Han}]|[\p{L}\p{M}\p{N}’'-]+|\s+|./gu)??[]
    let j=0,a=0
    for(const word of words){
      const end=j+word.length
      const b=c.measureText(line.slice(0,end)).width
      if(word.trim())runs.push({text:word,x:(a+b-w)/2,y:dy,w:b-a,start:from+j,end:from+end})
      j=end;a=b
    }
    offset=from+line.length
  }
  return {text:t,id,slot,index,x,y,w,h:sz*(1.055+(lines.length-1)*leading),alpha:1,size:sz,italic,lines,runs}
}
export function lineLayout(c:Ctx,_phrase:Phrase,line:string,W:number,H:number,left?:number):Layout{
  if(!line)return {glyphs:[]}
  const size=pointSize(W,H)
  const start=left===undefined?W*.065:clamp(left,W*.04,W*.35)
  const measureTo=W-W*.044-start
  const g=glyph(c,line,0,H*.48,size,'transcript',-1,-1,measureTo)
  g.x=left===undefined?W/2:start+g.w/2
  return {glyphs:[g]}
}
export function drawGlyph(c:Ctx,g:Glyph,strength=0,scale=1){
  const progress=g.reveal??1
  if(progress<=0||g.alpha<=0)return
  c.save();c.translate(g.x,g.y)
  if(scale!==1)c.scale(scale,scale)
  c.font=face(g.size,g.italic)
  c.textAlign='center';c.textBaseline='alphabetic'
  c.fillStyle=color(g.alpha+strength*.22)
  const rise=g.size*(han(g.text)?.34:sans?.292:.306)
  const length=g.runs.reduce((sum,r)=>sum+r.w,0)
  let remaining=length*progress
  for(const r of g.runs){
    if(remaining<=0)break
    const cut=Math.min(1,r.cut??1,progress===1?1:remaining/Math.max(.01,r.w))
    remaining-=r.w
    if(cut<=0)continue
    if(!r.angle&&(!r.k||r.k===1)&&cut===1)c.fillText(r.text,r.x,r.y+rise)
    else{
      c.save();c.translate(r.x,r.y)
      if(r.angle)c.rotate(r.angle)
      if(r.k)c.scale(r.k,r.k)
      if(cut<1){
        c.beginPath();c.rect(-r.w/2-g.size*.16,-g.size,r.w*cut+g.size*.16,2*g.size);c.clip()
      }
      c.fillText(r.text,0,rise);c.restore()
    }
  }
  c.restore()
}
// An occurrence has an identity inside its source, even if a word repeats. Keep
// those pairs first. For a transcript or a newly split span, align the remaining
// words in reading order. A repeated cue cannot steal a later word's destination.
type Unit={g:Glyph,r:Run,key:string}
function indexRuns(layout:Layout):Unit[]{
  return layout.glyphs.flatMap(g=>g.runs.map(r=>({g,r,key:g.id+'@'+r.start+' '+r.text})))
}
function match(from:Layout,to:Layout){
  const old=indexRuns(from),next=indexRuns(to)
  const used=new Set<Run>(),pairs=new Map<Run,Unit>()
  const byId=new Map(old.map(a=>[a.key,a]))
  const join=(a:Unit,b:Unit)=>{pairs.set(b.r,a);used.add(a.r)}
  for(const b of next){
    const a=byId.get(b.key)
    if(a&&!used.has(a.r))join(a,b)
  }
  const a=old.filter(u=>!used.has(u.r)),b=next.filter(u=>!pairs.has(u.r))
  const m=a.length,n=b.length
  if(m*n<1_200_000&&m&&n){
    const same=(i:number,j:number)=>a[i].r.text.toLowerCase()===b[j].r.text.toLowerCase()
    const count=Array.from({length:m+1},()=>new Uint16Array(n+1))
    for(let i=m-1;i>=0;i--)for(let j=n-1;j>=0;j--)
      count[i][j]=same(i,j)?1+count[i+1][j+1]:Math.max(count[i+1][j],count[i][j+1])
    for(let i=0,j=0;i<m&&j<n;){
      if(same(i,j))join(a[i++],b[j++])
      else if(count[i+1][j]>=count[i][j+1])i++
      else j++
    }
  }
  return {used,pairs}
}
export function motion(from:Layout,to:Layout){
  const {used,pairs}=match(from,to)
  const prev=new Map(from.glyphs.map(g=>[g.id,g]))
  const rest=from.glyphs.map(g=>({...g,id:'out/'+g.id,runs:g.runs.filter(r=>!used.has(r))})).filter(g=>g.runs.length)
  const enter=new Map<Run,[number,number]>()
  for(const b of to.glyphs){
    const newRuns=b.runs.filter(r=>!pairs.has(r))
    const width=newRuns.reduce((w,r)=>w+r.w,0)
    let x=0
    for(const r of newRuns){enter.set(r,[x,width]);x+=r.w}
  }
  return (t:number):Layout=>{
    if(t<=0)return from
    if(t>=1)return to
    const glyphs=to.glyphs.map(b=>{
      const a=prev.get(b.id)??b
      const x=lerp(a.x,b.x,t),y=lerp(a.y,b.y,t)
      const size=lerp(a.size,b.size,t)
      const runs=b.runs.map(r=>{
        const pair=pairs.get(r)
        if(!pair){
          const [x,width]=enter.get(r)!
          const revealed=clamp((t-.33)/.65)*width
          return {...r,cut:clamp((revealed-x)/Math.max(.001,r.w))*(r.cut??1)}
        }
        const {g,r:u}=pair
        return {...r,x:lerp(g.x+u.x,b.x+r.x,t)-x,y:lerp(g.y+u.y,b.y+r.y,t)-y,
          k:lerp((u.k??1)*g.size,(r.k??1)*b.size,t)/size,angle:lerp(u.angle??0,r.angle??0,t),
          cut:lerp(u.cut??1,r.cut??1,t)}
      })
      return {...b,x,y,size,runs,w:lerp(a.w,b.w,t),h:lerp(a.h,b.h,t)}
    })
    if(t<.34)for(const g of rest)glyphs.push({...g,reveal:(g.reveal??1)*clamp(1-t/.34),runs:g.runs.map(r=>({...r,k:r.k??1,angle:r.angle??0,cut:r.cut??1}))})
    return {glyphs}
  }
}
export function morph(from:Layout,to:Layout,t:number):Layout{
  if(t<=0)return from
  if(t>=1)return to
  return motion(from,to)(t)
}
export function hits(_c:Ctx,g:Glyph){
  if(g.slot===-2)return [g]
  return g.runs.map((r,i)=>({...g,id:`${g.id}:${i}`,text:r.text,lines:[r.text],x:g.x+r.x,y:g.y+r.y,
    w:r.w*(r.k??1),h:g.size*1.055*(r.k??1),start:r.start,end:r.end,runs:[{...r,x:0,y:0}]}))
}
export function hitWord(g:Glyph,p:XY,pad=4){
  let at:Run|undefined,best=Infinity
  for(const r of g.runs){
    const dx=p.x-g.x-r.x,dy=p.y-g.y-r.y
    const a=r.angle??0,k=r.k??1
    const x=Math.abs(dx*Math.cos(a)+dy*Math.sin(a)),y=Math.abs(dy*Math.cos(a)-dx*Math.sin(a))
    const dist=Math.max(0,x-r.w*k*.5)**2+y*y
    if(dist<best&&x<=r.w*k*.5+pad&&y<=g.size*k*.53+pad){best=dist;at=r}
  }
  return at
}
// Ordered samples from the actual embedding. The row number is the first dimension.
export function matrix(c:Ctx,v:Vec,x:number,y:number,scale=1,rows=3,cols=4){
  c.font=mono(8.5*scale);c.textAlign='left';c.textBaseline='top'
  for(let r=0;r<rows;r++){
    const base=r*cols
    if(base>=v.length)break
    c.fillStyle=color(.47);c.fillText(String(base).padStart(3,'0'),x,y+r*10.5*scale)
    for(let j=0;j<cols&&base+j<v.length;j++){
      const n=v[base+j]
      c.fillStyle=color(.69+Math.min(.31,Math.abs(n)*2.5))
      c.fillText((n<0?'−':'+')+Math.abs(n).toFixed(4),x+(22+j*43)*scale,y+r*10.5*scale)
    }
  }
}
