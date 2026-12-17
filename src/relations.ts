import type {XY} from './logic.ts'
import type {Placed} from './plane.ts'
import type {Ctx,Run,Glyph,Layout} from './ink.ts'
import {color,hitWord} from './ink.ts'
import type {Span} from './selection.ts'

export type Fork={key:string,slot:number,ids:string[],anchor?:Span,support?:Span|null}
const same=(a:Span,b:Span)=>a.id===b.id&&a.start===b.start&&a.end===b.end
const parentSpan=(n:Placed):Span|undefined=>n.within&&n.parent?{id:n.parent,start:n.within[0],end:n.within[1]}:undefined

// A word may be both an alternative and the start of a smaller fork.
// The smaller occurrence wins, so “melodies” and “old” can open different
// families even when they live in the same phrase.
export function forkOf(nodes:Placed[],id:string,start?:number):Fork|undefined{
  const n=nodes.find(a=>a.id===id)
  if(!n||n.slot<0)return
  const family=nodes.filter(a=>a.slot===n.slot)
  const child=family.find(a=>a.parent===id&&a.within&&start!==undefined&&a.within[0]<=start&&a.within[1]>start)
  const anchor=parentSpan(child??n)
  if(anchor){
    const peers=family.filter(a=>{const r=parentSpan(a);return r&&same(r,anchor)})
    return {key:anchor.id+'@'+anchor.start,slot:n.slot,ids:[anchor.id,...peers.map(a=>a.id)],anchor}
  }
  const ids=family.filter(a=>!a.within).map(a=>a.id)
  if(ids.length>1)return {key:'slot/'+n.slot,slot:n.slot,ids}
}
export function forkAt(nodes:Placed[],labels:Glyph[],p:XY,pad=5){
  for(const d of [0,pad]){
    for(const g of labels){
      const r=hitWord(g,p,d)
      if(r)return forkOf(nodes,g.id,r.start)
    }
  }
  // Accept the small strip of whitespace *between* two plausible targets.
  // Avoid a bounding rectangle over a full paragraph or a remote free drop.
  const above=new Map<string,{fork:Fork,y:number}>(),below=new Map<string,number>()
  for(const g of labels)for(const r of g.runs){
    if(g.slot<0||Math.abs(g.x+r.x-p.x)>r.w*(r.k??1)/2+pad)continue
    const dy=g.y+r.y-p.y
    if(Math.abs(dy)>g.size*2.7)continue
    const fork=forkOf(nodes,g.id,r.start)
    if(!fork)continue
    if(dy<0)above.set(fork.key,{fork,y:dy})
    if(dy>0)below.set(fork.key,dy)
  }
  for(const [key,val] of above)if(below.has(key))return val.fork
}
export function forkPage(base:Layout,f:Fork):Layout{
  const glyphs:Glyph[]=[]
  for(const [i,id] of f.ids.entries()){
    const g=base.glyphs.find(g=>g.id===id)
    if(!g)continue
    if(!i&&f.anchor){
      const {start,end}=f.anchor
      const runs=g.runs.filter(r=>r.start<end&&r.end>start)
      if(!runs.length)continue
      const left=Math.min(...runs.map(r=>r.x-r.w/2)),right=Math.max(...runs.map(r=>r.x+r.w/2))
      const top=runs[0].y,bottom=runs.at(-1)!.y
      const x=(left+right)/2,y=(top+bottom)/2
      const text=g.text.slice(start,end)
      glyphs.push({...g,x:g.x+x,y:g.y+y,w:right-left,h:bottom-top+g.size*1.055,index:i,
        text,lines:[text],runs:runs.map(r=>({...r,start:r.start-start,end:r.end-start,x:r.x-x,y:r.y-y}))})
    }else glyphs.push({...g,index:i})
  }
  return {glyphs}
}
const lexical=(r:Run)=>/[\p{L}\p{N}]/u.test(r.text)
type Target={g:Glyph,r:Run}
export function relation(labels:Glyph[],f:Fork,relations?:string[][]){
  const members=labels.filter(g=>f.ids.includes(g.id))
  const ink=new Set<Run>()
  const anchors:Target[]=[]
  const keep=(g:Glyph,r:Run)=>{ink.add(r);anchors.push({g,r})}
  for(const g of members)for(const r of g.runs){
    if(g.id===f.anchor?.id){
      if(r.start<f.anchor.end&&r.end>f.anchor.start)keep(g,r)
    }else ink.add(r)
  }
  if(f.support){
    const h=f.support
    const g=labels.find(l=>l.id===h.id)
    if(g)for(const r of g.runs)if(r.start<h.end&&r.end>h.start)keep(g,r)
  }
  if(!f.anchor&&members.length){
    const first=labels.indexOf(members[0]),last=labels.indexOf(members.at(-1)!)
    const before=labels.slice(0,first).findLast(g=>g.slot<0)
    const after=labels.slice(last+1).find(g=>g.slot<0)
    for(const word of relations?.[f.slot]??[]){
      for(const g of [before,after]){
        if(!g)continue
        const at=g===before?g.text.lastIndexOf(word):g.text.indexOf(word)
        if(at<0)continue
        for(const r of g.runs)if(r.end>at&&r.start<at+word.length)keep(g,r)
        break
      }
    }
    // A null result is an explicit abstention for a personal page.
    if(!anchors.length&&f.support!==null){
      const l=before?.runs.findLast(lexical),r=after?.runs.find(lexical)
      if(before&&l)keep(before,l)
      if(after&&r)keep(after,r)
    }
  }
  return {ink,anchors,members}
}
export function highlight(labels:Glyph[],f:Fork,relations?:string[][]){
  const {ink}=relation(labels,f,relations)
  if(!ink.size)return labels
  return labels.map(g=>({...g,runs:g.runs.map(r=>ink.has(r)?r:{...r,shade:.27})}))
}

export type Port=XY&{w:number,h:number}
const port=({g,r}:Target):Port=>({x:g.x+r.x,y:g.y+r.y,w:r.w*(r.k??1),h:g.size*(r.k??1)})
// Draw only the visible interval between two pieces of type. Tracking marks
// terminate just outside the ink, at the same projected position used to pick it.
export function link(c:Ctx,a:Port,b:Port,alpha=.46,scale=1){
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
  if(len<1)return
  const x=dx/len,y=dy/len
  const clearance=(p:Port)=>Math.min((p.w/2+3*scale)/Math.max(.0001,Math.abs(x)),(p.h/2+2*scale)/Math.max(.0001,Math.abs(y)))
  const start=clearance(a),end=len-clearance(b)
  if(end-start<7*scale)return
  c.save();c.strokeStyle=color(alpha);c.lineWidth=.65*scale
  c.beginPath();c.moveTo(a.x+start*x,a.y+start*y);c.lineTo(a.x+end*x,a.y+end*y);c.stroke()
  c.fillStyle=color(Math.min(1,alpha*1.7))
  for(const t of [start,end])c.fillRect(a.x+t*x-scale,a.y+t*y-scale,scale*2,scale*2)
  c.restore()
}
export function traceFork(c:Ctx,labels:Glyph[],f:Fork,relations?:string[][],scale=1){
  const {anchors,members}=relation(labels,f,relations)
  if(!anchors.length)return
  const family=members.filter(g=>g.id!==f.anchor?.id)
  const ends=family.length>1?[family[0],family.at(-1)!]:family
  // Two outer readings are enough to show the extent of a fork. Dock at
  // the ascender / descender edges and clear any intervening type.
  for(const [i,g] of ends.entries()){
    const r=g.runs.find(lexical)
    if(!r)continue
    const a=port(anchors[Math.min(i,anchors.length-1)]),b=port({g,r})
    const sign=ends.length===1?(a.y>b.y?-1:1):i?1:-1
    a.x+=Math.sign(b.x-a.x)*a.w*.21
    b.x+=Math.sign(a.x-b.x)*b.w*.21
    a.y+=sign*(a.h*.61+4*scale)
    b.y+=sign*(b.h*.61+4*scale)
    const span=b.x-a.x
    if(Math.abs(span)<12*scale)continue
    let rise=0
    for(const label of labels)for(const run of label.runs){
      const t=(label.x+run.x-a.x)/span
      const half=run.w*(run.k??1)/2/Math.abs(span)
      if(t+half<0||t-half>1)continue
      const nearest=sign*(b.y-a.y)>0?Math.max(0,t-half):Math.min(1,t+half)
      const y=a.y+(b.y-a.y)*nearest
      const room=sign*(label.y+run.y-y)
      if(room>g.size*1.45)continue
      rise=Math.max(rise,room+label.size*.54*(run.k??1)+4*scale)
    }
    a.y+=sign*rise;b.y+=sign*rise
    link(c,{...a,w:0,h:0},{...b,w:0,h:0},.53,scale)
  }
}
export function traceBlend(c:Ctx,labels:Glyph[],p:XY,weights:number[],scale=1){
  const strongest=labels.filter(g=>g.index>=0).sort((a,b)=>weights[b.index]-weights[a.index]).slice(0,2)
  for(const g of strongest){
    const w=weights[g.index]
    if(w>.025)link(c,{...p,w:4*scale,h:4*scale},{...g,y:g.y+7*scale,w:Math.max(g.w,28*scale),h:g.h+16*scale},.26+w*.44,scale)
  }
}
