import type {XY} from './logic.ts'
import {face,measure,leading,pointSize,hitWord} from './ink.ts'
import type {Ctx,Glyph} from './ink.ts'
import {flat,groupCount,group,normalize,addAt,uniqueId,route,nextOrder} from './plane.ts'
import type {Placed} from './plane.ts'
import {drift,land} from './placement.ts'
import {copy} from './plane.ts'
import {automatic} from './understanding.ts'

export type Span={id:string,start:number,end:number}
export function wordAt(g:Glyph,p:XY,pad=4):Span|undefined{
  const r=hitWord(g,p,pad)
  return r?{id:g.id,start:r.start,end:r.end}:undefined
}
export function anchorFor(c:Ctx,nodes:Placed[],W:number,H:number,range:Span,labels=flat(c,nodes,W,H).glyphs){
  const fs=pointSize(W,H),step=leading*fs
  const g=labels.find(g=>g.id===range.id)
  if(!g)return
  const r=g.runs.find(r=>r.start===range.start)??g.runs.find(r=>r.start<=range.start&&r.end>range.start)
  if(!r)return
  const advance=range.start>r.start?measure(c,g.text.slice(r.start,range.start),face(fs,g.italic)):0
  const x=g.x+r.x-r.w/2+advance,y=g.y+r.y
  const dir=y+step>H*.82?-1:1
  const ghost:Placed={id:'caret',x:0,y:0,text:'M',slot:0,index:0}
  const target={x,y:y+dir*step,originY:y}
  if(land(c,ghost,labels,target,W,H)){
    const caret=flat(c,[ghost],W,H).glyphs[0]
    return {...target,x:caret.x-caret.w/2,y:caret.y,w:r.w}
  }
  return {...target,w:r.w}
}
// A free click is the left edge of the first line. Later words may wrap,
// but never create a constraint on an earlier group.
export function writeAt(c:Ctx,nodes:Placed[],W:number,H:number,p:XY,text:string,independent=false,preferredY?:number){
  const labels=flat(c,nodes,W,H).glyphs
  const n:Placed={id:uniqueId(nodes),slot:0,index:0,text,manual:true,roman:true,x:0,y:0}
  if(!land(c,n,labels,{...p,preferredY},W,H))return
  const placed=addAt(nodes,text,p,W,H,independent)
  Object.assign(placed,n,{slot:placed.slot,index:placed.index})
  return placed
}
type Options={automatic?:boolean,preferredY?:number}
export function attachWord(c:Ctx,nodes:Placed[],W:number,H:number,range:Span,word:string,selection?:number[],options:Options={}){
  const parent=nodes.find(n=>n.id===range.id)
  if(!parent||!word.trim()||range.start<0||range.end>parent.text.length||range.start>=range.end)return
  const selected=parent.text.slice(range.start,range.end)
  if(!selected.trim()||selected===word)return
  const labels=flat(c,nodes,W,H).glyphs
  const at=anchorFor(c,nodes,W,H,range,labels)
  if(!at)return
  const fresh=parent.slot<0,slot=fresh?groupCount(nodes):parent.slot
  const family=fresh?[parent]:group(nodes,slot)
  const siblings=family.filter(n=>n.parent===parent.id&&n.within?.[0]===range.start&&n.within?.[1]===range.end)
  if(siblings.some(a=>a.text===word))return
  if(selected===parent.text&&family.some(a=>!a.within&&a.text===word))return
  const prior=family[selection?.[parent.slot]??family.length-1]
  const context=prior&&route(nodes,prior)
  const along=context?.root.id===route(nodes,parent).root.id?context.applied.map(n=>n.id):[]
  const child:Placed={id:uniqueId(nodes),order:nextOrder(nodes),slot,index:family.length,text:word,parent:parent.id,
    within:[range.start,range.end],along,x:0,y:0,join:parent.join}
  const fs=pointSize(W,H)
  if(options.automatic){
    const earlier=siblings.map(n=>labels.find(g=>g.id===n.id)!).map(g=>(g.x-g.w/2-at.x)/fs)
    const offset=drift([parent.id,range.start,child.index,selected].join('/'),earlier)
    child.sway=offset.x
    at.x+=offset.x*fs
    at.y+=offset.dy*fs
  }
  if(!land(c,child,labels,{...at,preferredY:options.preferredY},W,H))return
  // Preserve the entire parent string, including its shaping and line breaks.
  // Only the new node has a new coordinate. Existing draft gaps remain readable.
  if(fresh){parent.slot=slot;parent.index=0;parent.roman=true}
  nodes.splice(nodes.findLastIndex(n=>n.slot===slot)+1,0,child)
  if(fresh)normalize(nodes)
  return child
}

// An explicit split at a supplied point is still supported for flat text imports.
export function splitNode(c:Ctx,nodes:Placed[],W:number,H:number,range:Span,word:string,p:XY){
  const i=nodes.findIndex(n=>n.id===range.id)
  if(i<0)return
  const n=nodes[i],t=n.text
  const selected=t.slice(range.start,range.end).trim()
  if(!selected||!word||selected===word)return
  if(n.slot>=0&&group(nodes,n.slot).length>1){
    const child=attachWord(c,nodes,W,H,range,word)
    if(child){child.x=p.x/W;child.y=p.y/H}
    return child
  }
  const box=flat(c,[n],W,H).glyphs[0]
  const start=t.indexOf(selected,range.start),end=start+selected.length
  const prefix=t.slice(0,start),tail=t.slice(end),before=prefix.trim(),after=tail.trim()
  const font=face(pointSize(W,H)),left=box.x-box.w/2
  const width=(s:string)=>measure(c,s,font)
  const y=n.y
  const main:Placed={id:n.id,text:selected,slot:n.slot<0?groupCount(nodes):n.slot,roman:n.roman,index:0,
    x:(left+width(prefix)+width(selected)/2)/W,y,join:before?prefix.slice(before.length):n.join}
  const alt={...main,id:uniqueId(nodes),index:1,text:word,roman:false,x:p.x/W,y:p.y/H,parent:n.id}
  const parts=[main,alt]
  if(before)parts.unshift({id:uniqueId(nodes,'lead'),slot:-1,index:-1,text:before,x:(left+width(before)/2)/W,y,join:n.join})
  if(after)parts.push({id:uniqueId(nodes,'tail'),slot:-1,index:-1,parent:n.id,text:after,
    x:(left+box.w-width(after)/2)/W,y,join:tail.slice(0,tail.length-after.length)})
  nodes.splice(i,1,...parts);normalize(nodes)
  return alt
}

// One operation. If a branch cannot be seated, leave the literal input intact.
export function parallelReadings(c:Ctx,nodes:Placed[],W:number,H:number,p:XY,raw:string,independent:boolean,selection:number[],range?:Span,trim=true){
  const plan=automatic(raw,trim)
  if(!plan)return
  const draft=copy(nodes)
  const main=range?attachWord(c,draft,W,H,range,plan.first,selection):writeAt(c,draft,W,H,p,plan.first,independent)
  if(!main)return
  const span={id:main.id,start:plan.start,end:plan.start+plan.choices[0].length}
  let latest=main
  for(const text of plan.choices.slice(1)){
    const focus=selection.slice();focus[main.slot]=main.index
    const child=attachWord(c,draft,W,H,span,text,focus,{automatic:true})
    if(!child)return
    latest=child
  }
  main.utterance=raw
  return {nodes:draft,node:latest,main}
}
