import {clamp} from './logic.ts'
import type {XY} from './logic.ts'
import {face,measure,leading,han,pointSize,hitWord} from './ink.ts'
import type {Ctx,Glyph} from './ink.ts'
import {flat,groupCount,group,normalize,addAt,uniqueId,arrange,typeset,columns,terminal,route,copy} from './plane.ts'
import type {Placed} from './plane.ts'

export type Span={id:string,start:number,end:number}
export function wordAt(g:Glyph,p:XY,pad=4):Span|undefined{
  const r=hitWord(g,p,pad)
  return r?{id:g.id,start:r.start,end:r.end}:undefined
}
export function anchorFor(c:Ctx,nodes:Placed[],W:number,H:number,range:Span){
  const fs=pointSize(W,H),step=leading*fs
  const labels=flat(c,nodes,W,H).glyphs
  const g=labels.find(g=>g.id===range.id)
  if(!g)return
  const r=g.runs.find(r=>r.start===range.start)
  if(!r)return
  const x=g.x+r.x-r.w/2,y=g.y+r.y
  const dir=y+step>H*.79?-1:1
  let row=y+step*dir
  // Find the next clear baseline at THIS word, never at the block centre.
  const obstacles=labels.flatMap(b=>b.runs.map(run=>({x:b.x+run.x,y:b.y+run.y,w:run.w})))
  const span=Math.max(r.w,fs*2.6)
  for(let i=0;i<labels.length+4;i++){
    const obstacle=obstacles.find(b=>x+span>b.x-b.w/2+.1&&x<b.x+b.w/2-.1&&Math.abs(row-b.y)<fs*1.04)
    if(!obstacle)break
    row=obstacle.y+step*dir
  }
  return {x,y:row,originY:y,w:r.w}
}
// Placement is specified by the first character, never by the midpoint
// of the growing string. Leave at least a short word near the right edge.
export function writeAt(c:Ctx,nodes:Placed[],W:number,H:number,p:XY,text:string,independent=false){
  const fs=pointSize(W,H),right=W-10
  const x=clamp(p.x,6,right-Math.min(9*fs,W*.35))
  const n=addAt(nodes,text,{x,y:p.y},W,H,independent)
  n.manual=true;n.live=true;n.roman=true;n.span=Math.min(.91,(right-x)/W)
  const g=typeset(c,n,W,H)
  n.x=(x+g.w/2)/W
  n.y=clamp(p.y+fs*leading*(g.lines.length-1)/2,g.h/2+6,Math.max(g.h/2+6,H-g.h/2-6))/H
  n.y=clamp(n.y)
  return n
}
function split(c:Ctx,nodes:Placed[],W:number,H:number,range:Span,word:string,p:XY,attached:boolean,pick?:number,reserve=true){
  const i=nodes.findIndex(g=>g.id===range.id),n=nodes[i]
  if(!n||!word)return
  const t=n.text,selected=t.slice(range.start,range.end).trim()
  if(!selected||selected===word)return
  const start=t.indexOf(selected,range.start),end=start+selected.length
  const box=flat(c,[n],W,H).glyphs[0],fs=pointSize(W,H)
  const run=box.runs.find(r=>r.start===start)
  const source=face(fs,!n.roman&&n.slot>=0&&!han(t))
  const x0=run?box.x+run.x-run.w/2:box.x-box.w/2+measure(c,t.slice(0,start),source)
  const y0=box.y+(run?.y??0)
  const fm=face(fs,!n.roman&&!han(selected))
  const mainWidth=measure(c,selected,fm),newWidth=measure(c,word,face(fs,!han(word)))
  const left=attached?x0:p.x-newWidth/2
  // Past about one short phrase, a wider gap makes the original path look
  // broken. Let the new reading continue on its own baseline instead.
  const allowance=fs*5.5
  const nextWidth=Math.min(allowance,Math.max(0,newWidth-mainWidth))
  const inside=attached&&box.lines.length>1
  const inGroup=inside||n.slot>=0&&group(nodes,n.slot).length>1
  const minLane=Math.min(W*.6,Math.max(6*fs,Math.min(newWidth,13*fs)))
  const available=W-Math.max(10,fs*1.35)
  const startAt=attached&&left+newWidth>available?Math.min(left,available-minLane):left
  const maxWidth=attached?Math.min(fs*42,W*.91,available-startAt):W*.91
  const beforeLayout=attached?flat(c,nodes,W,H).glyphs:[]
  let alternate:Placed
  let reflow=false
  const anchorChild=(child:Placed)=>{
    if(!attached)return
    child.span=maxWidth/W;child.live=true
    const g=typeset(c,child,W,H)
    child.x=(startAt+g.w/2)/W
    child.y=(p.y+fs*leading*(g.lines.length-1)/2)/H
  }
  // Carry a displacement through touching columns on the same reading. Empty
  // space absorbs it. A full stop travels with the final word, even on a
  // lower baseline. Independent drops and the next line stay put.
  function pushTail(edge:number,room:number){
    if(!attached||room<.01)return
    const cols=columns(nodes)
    let lane=[y0]
    for(const col of cols.slice(cols.findIndex(col=>col.includes(n))+1)){
      if(col.some(k=>k.manual))break
      const runs=col.map(a=>typeset(c,a,W,H))
      const stop=terminal(col[0])
      if(!stop&&!runs.some(g=>lane.some(y=>Math.abs(g.y-y)<fs*1.1)))break
      const from=Math.min(...runs.map(g=>g.x-g.w/2))
      const gap=col[0].join?measure(c,' ',face(fs)):fs*.021
      const amount=stop?room:Math.min(room,Math.max(0,edge-from+gap))
      if(amount<.01)break
      col.forEach(k=>k.x+=amount/W)
      edge=Math.max(...runs.map(g=>g.x+g.w/2))+amount
      lane=runs.map(g=>g.y)
      room=amount
      if(edge>W-8)reflow=true
    }
  }
  if(inGroup){
    // A local child owns exactly the text typed at the selected occurrence.
    // Its context is a path of stable ids, never a flattened string.
    const fresh=n.slot<0
    const family=fresh?[n]:group(nodes,n.slot)
    if(family.some(a=>a.parent===n.id&&a.within?.[0]===start&&a.within?.[1]===end&&a.text===word))return
    if(start===0&&end===t.length&&family.some(a=>!a.within&&a.text===word))return
    if(fresh){n.slot=groupCount(nodes);n.index=0;n.roman=true}
    const span:[number,number]=[start,end]
    const previous=family[pick??family.length-1]
    const context=previous&&route(nodes,previous)
    const carry=context?.root.id===route(nodes,n).root.id?context.applied.map(p=>p.id):[]
    alternate={id:uniqueId(nodes),slot:n.slot,index:family.length,text:word,
      parent:n.id,within:span,along:carry,x:(left+newWidth/2)/W,y:p.y/H,join:n.join}
    anchorChild(alternate)
    const existing=(n.gaps??[]).find(([at])=>at===end)?.[1]??0
    const desired=Math.max(0,Math.min(allowance,newWidth-(run?.w??mainWidth))-existing*fs)
    const room=Math.max(0,available-box.x-box.w/2)
    const dx=reserve?Math.min(desired,room):0
    if(end<t.length&&dx>.01){
      n.gaps=[...(n.gaps??[]).filter(([at])=>at!==end),[end,existing+dx/fs]]
      const updated=typeset(c,n,W,H)
      n.x+=(updated.w-box.w)/(2*W)
      // Move a dependent reading only if its own anchor moved.
      const visited=new Set<string>()
      const moveChildren=(parent:Placed,by:number)=>{
        if(visited.has(parent.id))return
        visited.add(parent.id)
        for(const a of nodes)if(a.parent===parent.id&&a.within&&!a.manual){
          if(parent===n&&(a.within[0]<end||box.runs.find(r=>r.start===a.within![0])?.y!==run?.y))continue
          a.x+=by/W
          if(a.x*W+typeset(c,a,W,H).w/2>available)reflow=true
          moveChildren(a,by)
        }
      }
      const follower=box.runs.findIndex(r=>r.y===run?.y&&r.start>=end)
      const distance=follower<0?0:updated.runs[follower].x-box.runs[follower].x+(updated.w-box.w)/2
      if(distance>.01){
        moveChildren(n,distance)
        if(!inside)pushTail(box.x+box.w/2+distance,distance)
      }
    }else if(start===0&&end===t.length&&nodes.some(a=>a.slot<0&&a.parent===n.id)){
      pushTail(left+Math.min(mainWidth+allowance,newWidth),dx)
    }
    const last=nodes.findLastIndex(k=>k.slot===n.slot)
    nodes.splice(last+1,0,alternate)
  }else{
    const slot=n.slot<0?groupCount(nodes):n.slot
    const prefix=t.slice(0,start),tail=t.slice(end)
    const before=prefix.trim(),after=tail.trim()
    const parts:Placed[]=[]
    if(before){
      const width=measure(c,before,face(fs))
      parts.push({id:uniqueId(nodes,'lead'),slot:-1,index:-1,text:before,x:(box.x-box.w/2+width/2)/W,y:n.y,join:n.join})
    }
    const main:Placed={id:n.id,text:selected,slot,roman:n.roman,index:0,x:(x0+mainWidth/2)/W,y:y0/H,
      join:before?prefix.slice(before.length):n.join}
    alternate={...main,id:uniqueId(nodes),index:1,text:word,roman:false,x:attached?(x0+newWidth/2)/W:p.x/W,y:p.y/H,parent:n.id}
    anchorChild(alternate)
    parts.push(main,alternate)
    if(after){
      const join=tail.slice(0,tail.length-after.length)
      const tailW=measure(c,after,face(fs))
      const dx=attached&&reserve?Math.min(nextWidth,Math.max(0,available-x0-mainWidth-measure(c,join,source)-tailW)):0
      const tailX=x0+mainWidth+measure(c,join,source)+dx
      parts.push({id:uniqueId(nodes,'tail'),slot:-1,index:-1,parent:n.id,text:after,x:(tailX+tailW/2)/W,y:y0/H,join})
      if(tailX+tailW>W-4)reflow=true
      // Displace only text that continues on this baseline. A final 'not'
      // without a following word in its span cannot push an unrelated 'why'.
      pushTail(tailX+tailW,dx)
    }
    nodes.splice(i,1,...parts)
  }
  normalize(nodes)
  if(attached){
    const all=flat(c,nodes,W,H).glyphs
    const alt=all.find(g=>g.id===alternate.id)!
    const dir=p.y>y0?1:-1
    const overlap=(a:Glyph,b:Glyph)=>Math.abs(a.x-b.x)<(a.w+b.w)/2-.1&&Math.abs(a.y-b.y)<(a.h+b.h)/2-.1&&
      a.runs.some(r=>b.runs.some(s=>Math.abs(a.x+r.x-b.x-s.x)<(r.w+s.w)/2-.1&&Math.abs(a.y+r.y-b.y-s.y)<fs*1.04))
    const others=all.filter(g=>g!==alt)
    for(let i=0;i<others.length+2;i++){
      const touched=others.find(g=>overlap(g,alt))
      if(!touched)break
      alt.y=touched.y+dir*((touched.h+alt.h)/2+fs*(leading-1.055))
    }
    alternate.y=alt.y/H
    if(alt.y-alt.h/2<fs*2||alt.y+alt.h/2>H*.84||others.some((a,i)=>others.slice(i+1).some(b=>{
      if(!overlap(a,b))return false
      const oldA=beforeLayout.find(g=>g.id===a.id),oldB=beforeLayout.find(g=>g.id===b.id)
      return !oldA||!oldB||!overlap(oldA,oldB)
    })))reflow=true
    if(reflow&&reserve)return null
    if(reflow){
      const arranged=arrange(c,nodes,W,H)
      const anchor=arranged.find(a=>a.id===n.id)!
      const shape=typeset(c,anchor,W,H)
      const clicked=inGroup?shape.runs.find(r=>r.start===start):undefined
      const offset=x0-(shape.x+(clicked?clicked.x-clicked.w/2:-shape.w/2))
      const available=Math.min(...arranged.map(a=>W-8-a.x*W-typeset(c,a,W,H).w/2))
      const spare=Math.min(...arranged.map(a=>a.x*W-8-typeset(c,a,W,H).w/2))
      const shift=clamp(offset,-spare,available)
      const dy=clamp(y0-shape.y-(clicked?.y??0),fs*3-Math.min(...arranged.map(a=>a.y*H)),H*.8-Math.max(...arranged.map(a=>a.y*H)))
      nodes.forEach((a,i)=>{
        delete a.turn
        Object.assign(a,arranged[i],{x:arranged[i].x+shift/W,y:arranged[i].y+dy/H,flow:false})
      })
    }
  }
  return alternate
}
export function attachWord(c:Ctx,nodes:Placed[],W:number,H:number,range:Span,word:string,selection?:number[]){
  const at=anchorFor(c,nodes,W,H,range)
  if(!at)return
  const prior=selection?.[nodes.find(n=>n.id===range.id)?.slot??-1]
  // Treat the proposed shift as a transaction. If it would disturb an
  // unrelated line, use the closest free baseline without moving the text.
  for(const reserve of [true,false]){
    const draft=copy(nodes)
    const alt=split(c,draft,W,H,range,word,at,true,prior,reserve)
    if(alt===null)continue
    if(!alt)return
    nodes.splice(0,nodes.length,...draft)
    return alt
  }
}
export function splitNode(c:Ctx,nodes:Placed[],W:number,H:number,range:Span,word:string,p:XY){
  return split(c,nodes,W,H,range,word,p,false)
}
