import {clamp} from './logic.ts'
import type {XY} from './logic.ts'
import {measure,face,han,pointSize} from './ink.ts'
import type {Ctx} from './ink.ts'
import {flat,groupCount,group,normalize} from './plane.ts'
import type {Placed} from './plane.ts'

export type Span={id:string,start:number,end:number}
export function canSplit(nodes:Placed[],node:Placed){
  return node.slot<0||group(nodes,node.slot).length===1
}
export function splitNode(c:Ctx,nodes:Placed[],W:number,H:number,range:Span,word:string,p:XY){
  const i=nodes.findIndex(g=>g.id===range.id)
  const n=nodes[i]
  if(!n||!canSplit(nodes,n)||!word.trim())return
  const t=n.text,selected=t.slice(range.start,range.end).trim()
  if(!selected||selected===word)return
  const start=t.indexOf(selected,range.start),end=start+selected.length
  const box=flat(c,[n],W,H).glyphs[0]
  if(!box)return
  const fs=pointSize(W,H)
  const font=face(fs,n.slot>=0&&!han(t))
  const slot=n.slot<0?groupCount(nodes):n.slot
  const prefix=t.slice(0,start),tail=t.slice(end)
  const width=(s:string)=>measure(c,s,font)
  const origin=box.x-box.w/2
  const idFor=(key:string)=>{
    let id=key
    while(nodes.some(k=>k.id===id))id+='_'
    return id
  }
  const span=(text:string,off:number,id:string):Placed=>{
    const blank=text.length-text.trimStart().length
    const x=origin+width(t.slice(0,off+blank))+width(text.trim())/2
    return {id:idFor(id),slot:-1,index:-1,text:text.trim(),x:clamp(x/W),y:n.y}
  }
  const parts:Placed[]=[]
  if(prefix.trim())parts.push(span(prefix,0,n.id+'_a'))
  const main={...span(selected,start,n.id),slot,index:0,id:n.id}
  const alternate={...main,id:idFor(n.id+'_v'),index:1,text:word,x:p.x/W,y:p.y/H,parent:n.id}
  parts.push(main,alternate)
  if(tail.trim())parts.push(span(tail,end,n.id+'_b'))
  if(box.lines.length>1){
    // A wrapped selection can straddle a line. Keep the source block local to its old center.
    const originals=parts.filter(a=>a!==alternate)
    originals.forEach((a,j)=>{
      a.x=n.x
      a.y=clamp(n.y+(j-(originals.length-1)/2)*fs*2.85/H,.087,.91)
      a.span=n.span
    })
  }
  nodes.splice(i,1,...parts)
  normalize(nodes)
  return alternate
}
