import {clamp,parsePhrase} from './logic.ts'
import type {XY,Phrase} from './logic.ts'
import {face,measure,glyph,han,pointSize,leading,motion} from './ink.ts'
import type {Ctx,Glyph,Layout} from './ink.ts'

type Frame=[number,number,boolean]
export type Placed=XY & {
  order?:number,sway?:number,home?:XY&{span?:number,frame:Frame},
  id:string,text:string,slot:number,index:number,parent?:string,span?:number,utterance?:string,
  join?:string,within?:[number,number],along?:string[],gaps?:[number,number][],flow?:boolean,turn?:number,frame?:Frame,manual?:boolean,roman?:boolean,live?:boolean
}
export const nextOrder=(nodes:Placed[])=>nodes.reduce((order,n)=>Math.max(order,(n.order??-1)+1),nodes.length)
export const groupCount=(nodes:Placed[])=>Math.max(-1,...nodes.map(n=>n.slot))+1
export const group=(nodes:Placed[],slot:number)=>nodes.filter(n=>n.slot===slot).sort((a,b)=>a.index-b.index)
export const terminal=(n:Placed)=>n.slot<0&&/^[.。!?！？,，;；…」”]+$/.test(n.text)
export const visible=(nodes:Placed[])=>nodes
export const copy=(nodes:Placed[])=>nodes.map(node=>({...node}))
export function normalize(nodes:Placed[]){
  const ids=[...new Set(nodes.map(n=>n.slot).filter(i=>i>=0))]
  const seen=ids.map(()=>0)
  for(const node of nodes){
    if(node.slot!==-1){node.slot=ids.indexOf(node.slot);node.index=seen[node.slot]++}
    if(!nodes.some(n=>n.id===node.parent)){delete node.parent;delete node.within}
  }
  return nodes
}
export const columns=(nodes:Placed[])=>nodes.filter(n=>n.index<=0).map(n=>n.slot<0?[n]:group(nodes,n.slot))
// Children point to a span of the exact line that was clicked. Resolve only
// that path and the non-conflicting sibling choices retained by this reading.
// A branch never needs to store another copy of the surrounding words.
export function route(nodes:Placed[],selected:Placed){
  const byId=new Map(nodes.map(n=>[n.id,n]))
  const spans=new Map<string,Map<number,Placed>>()
  const visit=(leaf:Placed)=>{
    const seen=new Set<string>()
    let n=leaf
    while(n.within&&n.parent&&!seen.has(n.id)){
      const parent=byId.get(n.parent)
      if(!parent||parent.slot!==leaf.slot)break
      seen.add(n.id)
      const choices=spans.get(parent.id)??new Map<number,Placed>()
      choices.set(n.within[0],n)
      spans.set(parent.id,choices)
      n=parent
    }
    return n
  }
  for(const id of selected.along??[]){
    const prior=byId.get(id)
    if(prior)visit(prior)
  }
  const root=visit(selected),applied:Placed[]=[]
  const fragments:{id:string,start:number,from:number,to:number}[]=[]
  let position=0
  const segment=(n:Placed,a=0,b=n.text.length)=>{
    if(b>a)fragments.push({id:n.id,start:a,from:position,to:position+b-a})
    position+=b-a
    return n.text.slice(a,b)
  }
  const expand=(n:Placed,depth:number):string=>{
    const choices=spans.get(n.id)
    if(!choices||depth>100)return segment(n)
    let line='',cursor=0
    for(const [start,child] of [...choices].sort((a,b)=>a[0]-b[0])){
      if(start<cursor||applied.includes(child))continue
      applied.push(child)
      line+=segment(n,cursor,start)+expand(child,depth+1)
      cursor=child.within![1]
    }
    return line+segment(n,cursor)
  }
  const text=expand(root,0)
  return {root,text,applied,fragments}
}
export function expression(nodes:Placed[],n:Placed){
  return n.within?route(nodes,n).text:n.text
}
export function asPhrase(nodes:Placed[]):Phrase{
  const chunks:Phrase['chunks']=[]
  const slots=Array.from({length:groupCount(nodes)},(_,i)=>group(nodes,i).map(n=>expression(nodes,n)))
  for(const n of nodes){
    if(n.slot<0)chunks.push({text:n.text})
    else if(n.index===0)chunks.push({slot:n.slot})
  }
  return {chunks,slots}
}
export function joiner(left:string,right:string){
  return left&&!han(left.slice(-1))&&!han(right.slice(0,1))&&!/^[.,!?:;，。？！：；、…）)”’]/.test(right)&&!/[“‘(（'’]$/.test(left)?' ':''
}
export function serialize(nodes:Placed[],selection?:number[]){
  let line=''
  for(const col of columns(nodes)){
    const root=col[0],all=col.map(n=>expression(nodes,n))
    let text=selection?all[selection[root.slot]??0]??all[0]:all.length===1?all[0]:'['+all.join('|')+']'
    const interval=col[1]?.within
    if(!selection&&interval&&col.slice(1).every(n=>n.parent===root.id&&n.within?.[0]===interval[0]&&n.within[1]===interval[1])){
      const [a,b]=interval
      text=root.text.slice(0,a)+'['+[root.text.slice(a,b),...col.slice(1).map(n=>n.text)].join('|')+']'+root.text.slice(b)
    }
    line+=(line?(root.join??joiner(line,all[0])):'')+text
  }
  return line
}
// Several independent drops may already be complete sentences. Keep
// their own stops, and never follow a full stop with a second separator.
export function appendUtterance(line:string,raw:string){
  if(!line||!raw)return line||raw
  const complete=/[,.!?，。！？：、;；…][”’」』"']?$/u.test(line)
  if(complete)return line+(han(line.slice(-1))&&han(raw.slice(0,1))?'':' ')+raw
  return line+(han(raw)?'、':', ')+raw
}
export function nearest(nodes:Placed[],p:XY,W:number,H:number){
  let match:Placed|undefined,dist=Infinity
  for(const n of nodes){
    const d=(n.x*W-p.x)**2+(n.y*H-p.y)**2
    if(d<dist){dist=d;match=n}
  }
  return match
}
export function uniqueId(nodes:Placed[],prefix='p'){
  let i=nodes.length
  while(nodes.some(n=>n.id===prefix+i))i++
  return prefix+i
}
// Free drops retain exact coordinates. A word hit has a separate path in selection.ts.
export function addAt(nodes:Placed[],text:string,p:XY,W:number,H:number,newGroup=false,chosen?:number){
  const hit=nearest(nodes.filter(n=>!terminal(n)&&(chosen===undefined||n.slot===chosen)),p,W,H)
  let slot=groupCount(nodes)
  if(hit&&!newGroup){
    if(hit.slot<0){hit.slot=slot;hit.index=0;hit.roman=true}
    slot=hit.slot
  }
  const node:Placed={text,id:uniqueId(nodes),order:nextOrder(nodes),x:p.x/W,y:p.y/H,slot,index:group(nodes,slot).length}
  if(hit&&!newGroup)node.parent=hit.id
  nodes.push(node)
  if(hit&&!newGroup&&hit.index===0&&node.index===1)normalize(nodes)
  return node
}
export function setup(c:Ctx,script:string,W:number,H:number,_auto=false):Placed[]{
  if(!/[\[\]]/.test(script))return script.trim()?arrange(c,[{id:'w0-0',slot:0,index:0,x:.5,y:.48,text:script.trim()}],W,H):[]
  const {chunks,slots}=parsePhrase(script)
  const nodes:Placed[]=[]
  let pos=0
  chunks.forEach((ch,k)=>{
    const start=ch.slot===undefined?script.indexOf(ch.text,pos):script.indexOf('[',pos)
    const join=script.slice(pos,start)
    if(ch.slot===undefined){
      nodes.push({text:ch.text,id:'s'+k,slot:-1,index:-1,x:0,y:0,join})
      pos=start+ch.text.length
    }else{
      slots[ch.slot].forEach((text,i)=>nodes.push({text,id:`w${ch.slot}-${i}`,slot:ch.slot!,index:i,x:0,y:0,join}))
      pos=script.indexOf(']',start)+1
    }
  })
  return arrange(c,nodes,W,H)
}
// Reuse only shaping. Positions, identities and local white space are fresh
// for each proposal, and loading a typeface invalidates its measurements.
const shapes=new WeakMap<Ctx,Map<string,Glyph>>()
export function clearMeasurements(c:Ctx){shapes.delete(c)}
export function typeset(c:Ctx,n:Placed,W:number,H:number,sz=pointSize(W,H)){
  const max=n.span?W*n.span:W*.91
  let cache=shapes.get(c)
  if(!cache){cache=new Map();shapes.set(c,cache)}
  const key=[face(sz),sz,n.slot>=0&&!n.roman,!!n.live,n.turn,max,n.text].join('/')
  let shape=cache.get(key)
  if(!shape){
    shape=glyph(c,n.text,0,0,sz,n.id,n.slot,n.index,max,n.turn,n.roman,n.live)
    if(cache.size>=256)cache.delete(cache.keys().next().value!)
    cache.set(key,shape)
  }
  const g={...shape,id:n.id,x:n.x*W,y:n.y*H,slot:n.slot,index:n.index,runs:shape.runs.map(r=>({...r}))}
  if(!n.gaps?.length)return g
  // Make room on the clicked baseline without changing an earlier line break.
  for(const [end,em] of n.gaps){
    const pivot=g.runs.find(run=>run.end===end)
    if(!pivot)continue
    const row=g.runs.filter(run=>run.y===pivot.y&&run.start>=end)
    const last=row.at(-1)
    if(!last)continue
    const advance=Math.min(em*sz,Math.max(0,max-(g.w/2+last.x+last.w/2)))
    for(const run of row)run.x+=advance
  }
  const delta=Math.max(0,...g.runs.map(r=>r.x+r.w/2-g.w/2))
  for(const run of g.runs)run.x-=delta/2
  g.w+=delta
  return g
}
type Column={nodes:Placed[],runs:Glyph[],offsets:number[],w:number,h:number,space:number,baseline:number}
// Typeset once at the reading size. The camera never makes a line-break decision.
export function arrange(c:Ctx,input:Placed[],W:number,H:number,_auto=true){
  const nodes=copy(input),sz=pointSize(W,H),step=leading*sz
  if(!nodes.length)return nodes
  const width=W*(W<700?.902:.89)
  const cols:Column[]=[]
  let previous=''
  const groups=columns(nodes)
  for(const [k,family] of groups.entries()){
    const n=family[0],separator=n.join??joiner(previous,n.text)
    const space=separator?measure(c,' ',face(sz)):sz*.021
    const runs=family.map(node=>{
      node.flow=true;delete node.turn
      node.span=width/W
      return typeset(c,node,W,H)
    })
    const next=groups[k+1]?.[0]
    const suffix=next&&terminal(next)?measure(c,next.text,face(sz))+sz*.021:0
    const offsets:number[]=[]
    for(const [i,g] of runs.entries()){
      const child=family[i],pi=runs.findIndex(a=>a.id===child.parent)
      const parent=runs[pi],r=child.within&&parent?.runs.find(a=>a.start===child.within![0])
      offsets.push(r?clamp((offsets[pi]??0)+parent.w/2+r.x-r.w/2,0,Math.max(0,width-g.w-suffix)):0)
    }
    const w=Math.max(...runs.map((g,i)=>g.w+offsets[i]))
    const h=runs.reduce((a,g)=>a+g.lines.length*step,0)
    const baseline=family.length===1?step/2:h/2
    cols.push({nodes:family,runs,offsets,w,h,space,baseline})
    previous=n.text
  }
  const lastMeasure=(g:Glyph)=>{
    const r=g.runs.at(-1)
    return r?g.w/2+r.x+r.w/2:g.w
  }
  function reshape(col:Column){
    const g=typeset(c,col.nodes[0],W,H)
    col.runs=[g];col.w=g.w;col.h=step*g.lines.length
  }
  // If the stem and its fork cannot fit, turn the preceding sentence at a
  // clause boundary. Keep its final constituent on the fork's first baseline.
  const first=cols[0],fork=cols[1]
  if(first.nodes[0].slot<0&&fork&&fork.runs.length>1){
    const stem=first.nodes[0]
    const remainder=cols.slice(1).reduce((a,b)=>a+b.w+b.space,0)
    const reserve=cols[2]&&terminal(cols[2].nodes[0])?cols[2].w:0
    const min=fork.space+fork.w+reserve
    const lines=first.runs[0].lines
    const initial=lastMeasure(first.runs[0])
    const need=initial+remainder>width&&remainder<width-sz*2.5?remainder:min
    if(initial+need>width+.01&&need<width-sz*.92){
      const marks=[...stem.text.matchAll(/[。！？：，；,.:;!?—]\s*/gu)]
      const makeRoom=(at:number,space:number)=>{
        const suffix=stem.text.slice(at).trim()
        const prefix=stem.text.slice(0,at).trim()
        return suffix&&prefix&&measure(c,suffix,face(sz))+space<=width+.01
      }
      const cuts=marks.map(m=>m.index!+m[0].length)
      const cut=cuts.find(i=>makeRoom(i,need))??cuts.find(i=>makeRoom(i,min))
      if(cut!==undefined){
        stem.turn=cut;reshape(first)
      }else if(lines.length===1&&stem.text.includes(' ')&&initial>width*.66){
        const i=[...stem.text.matchAll(/\s+/gu)].map(m=>m.index!+m[0].length)
          .find(i=>makeRoom(i,min)&&measure(c,stem.text.slice(0,i),face(sz))>width*.45)
        if(i&&stem.text.slice(i).trim().split(/\s+/).length>=3){stem.turn=i;reshape(first)}
      }
    }
  }
  type Row={width:number,cursor:number,top:number,bottom:number,items:{col:Column,left:number}[]}
  const row=():Row=>({width:0,cursor:0,top:0,bottom:0,items:[]})
  const rows:Row[]=[row()]
  for(const [i,col] of cols.entries()){
    const n=col.nodes[0],stop=terminal(n)
    const stem=col.runs.length===1&&n.slot<0&&i+1<cols.length
    let current=rows.at(-1)!
    const reserve=cols[i+1]&&terminal(cols[i+1].nodes[0])?cols[i+1].w:0
    const leftOver=width-current.cursor-col.space
    const canWrapEnd=!stem&&i===cols.length-1&&n.slot<0&&!stop&&
      leftOver>sz*5.5&&(/^[，。；：、,.—]/u.test(n.text)||col.w>width*.94)
    if(current.items.length&&!stop&&col.w+reserve>leftOver+.05){
      if(canWrapEnd){
        n.span=leftOver/W;reshape(col)
        const prev=current.items.at(-1)!.col
        col.baseline=prev.baseline
      }else{
        current=row();rows.push(current)
      }
    }
    let left=current.cursor+(current.items.length?col.space:0)
    const last=current.items.at(-1)
    if(stem&&col.h>step)col.baseline=col.h-step/2
    if(last&&current.items.some(({col})=>col.h>step&&col.runs.length===1))col.baseline=step/2
    if(stop&&last&&i===cols.length-1){
      // A period belongs to the last word of the last row, even when an
      // earlier row is wider or the final option wraps.
      const prev=last.col
      let index=prev.runs.length-1
      const final=prev.nodes[index]
      if(final.within&&final.within[1]!==prev.nodes.find(n=>n.id===final.parent)?.text.length){
        const complete=prev.nodes.findLastIndex(n=>!n.within)
        if(complete!==-1)index=complete
      }
      col.baseline=prev.baseline+step-prev.runs.slice(0,index+1).reduce((sum,g)=>sum+g.lines.length*step,0)
      left=last.left+prev.offsets[index]+lastMeasure(prev.runs[index])+col.space
    }
    current.items.push({col,left})
    current.cursor=left+(stem&&col.h>step?lastMeasure(col.runs[0]):col.w)
    current.width=Math.max(current.width,left+col.w)
    current.top=Math.max(current.top,col.baseline)
    current.bottom=Math.max(current.bottom,col.h-col.baseline)
  }
  const left=(W-Math.max(...rows.map(r=>r.width)))*.5
  const height=rows.reduce((v,r)=>v+r.top+r.bottom,0)
  let y=H*(W<711?.465:.48)-height/2
  for(const r of rows){
    const base=y+r.top
    for(const {col,left:x} of r.items){
      let top=base-col.baseline
      col.nodes.forEach((n,i)=>{
        const g=col.runs[i],h=g.lines.length*step
        n.x=(left+x+col.offsets[i]+g.w/2)/W
        n.y=(top+h/2)/H
        top+=h
      })
    }
    y+=r.top+r.bottom
  }
  return nodes
}
// Earlier drafts left final punctuation hidden at (0, 0). Repair only that
// unmapped mark. Positions that belonged to the writer remain as they were.
export function restoreStops(c:Ctx,nodes:Placed[],W:number,H:number){
  for(const [i,n] of nodes.entries()){
    if(!i||!terminal(n)||n.x!==0||n.y!==0||n.manual)continue
    const prev=nodes[i-1]
    const g=flat(c,[prev],W,H).glyphs[0],last=g.runs.at(-1)
    if(!last)continue
    const width=measure(c,n.text,face(g.size))
    n.x=clamp((g.x+last.x+(last.w+width)/2)/W)
    n.y=clamp((g.y+last.y)/H)
  }
  return nodes
}
export function flat(c:Ctx,nodes:Placed[],W:number,H:number,size=pointSize(W,H)):Layout{
  const glyphs=nodes.map(n=>{
    const g=typeset(c,n,W,H,size)
    g.x=clamp(g.x,g.w/2+5,W-g.w/2-5)
    g.y=clamp(g.y,g.h/2+5,H-g.h/2-5)
    return g
  })
  return {glyphs}
}
// A reading is continuous prose. Keep the individual source runs (and their
// font styles) while breaking lines across group boundaries. A long option
// should never force its short lead onto a line of its own.
function readingPage(c:Ctx,nodes:Placed[],chosen:Placed[],W:number,H:number,base:Layout):Layout{
  const size=pointSize(W,H),step=size*leading,width=W*.89
  const glyphs=chosen.map(n=>{
    const path=route(nodes,n)
    const g=glyph(c,path.text,0,0,size,n.id,n.slot,n.index,width,undefined,n.roman)
    if(n.within)for(const r of g.runs){
      const part=path.fragments.find(s=>s.from<=r.start&&r.start<s.to)
      if(part)r.origin=part.id+'@'+(part.start+r.start-part.from)
    }
    return g
  })
  const full=glyphs.flatMap((g,i)=>g.runs.map((r,j)=>{
    const previous=g.runs[j-1]
    const gap=j?g.text.slice(previous.end,r.start):i?
      chosen[i].join??joiner(glyphs[i-1].text,g.text):''
    const space=j&&previous.y===r.y?r.x-previous.x-(previous.w+r.w)/2:
      gap?measure(c,gap,face(size,g.italic)):0
    return {r,g,space}
  }))
  let x=0,row=0,w=0
  for(const [i,{r,space}] of full.entries()){
    const next=full[i+1]
    const mark=next&&/^[.,!?;:，。！？、：；」”）]/u.test(next.r.text)?next.r.w:0
    if(x>0&&x+space+r.w+mark>width+.05){row++;x=0}
    if(x)x+=space
    r.x=x+r.w/2;r.y=row*step
    x+=r.w;w=Math.max(x,w)
  }
  const lead=base.glyphs[0],preferred=lead?lead.x-lead.w/2:(W-w)/2
  const left=clamp(preferred,6,W-w-6),top=H*(W<711?.465:.48)-row*step/2
  for(const g of glyphs){
    if(!g.runs.length)continue
    const start=g.runs[0],end=g.runs.at(-1)!
    const a=Math.min(...g.runs.map(r=>r.x-r.w/2)),b=Math.max(...g.runs.map(r=>r.x+r.w/2))
    const mid=(a+b)/2,center=(start.y+end.y)/2
    g.x=mid+left;g.y=top+center;g.w=b-a;g.h=end.y-start.y+size*1.055
    const lines=new Map<number,[number,number]>()
    for(const r of g.runs){
      lines.set(r.y,[lines.get(r.y)?.[0]??r.start,r.end])
      r.x-=mid;r.y-=center
    }
    g.lines=[...lines.values()].map(([a,b])=>g.text.slice(a,b))
  }
  return {glyphs}
}
export function pressureScore(c:Ctx,nodes:Placed[],W:number,H:number,focus:number[]){
  const base=flat(c,nodes,W,H)
  const chosen=columns(nodes).map(col=>col[focus[col[0].slot]??0]??col[0])
  const end=readingPage(c,nodes,chosen,W,H,base)
  const scrub=motion(base,end,true)
  return scrub
}
export function layered(c:Ctx,nodes:Placed[],W:number,H:number,focus:number[],pressure:number):Layout{
  return pressureScore(c,nodes,W,H,focus)(pressure)
}