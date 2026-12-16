import {clamp} from './logic.ts'
import type {XY} from './logic.ts'
import {face,measure,leading,han,pointSize,hitWord} from './ink.ts'
import type {Ctx,Glyph} from './ink.ts'
import {flat,groupCount,group,normalize,uniqueId,arrange,typeset,columns,terminal,expression} from './plane.ts'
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
function split(c:Ctx,nodes:Placed[],W:number,H:number,range:Span,word:string,p:XY,attached:boolean){
  const i=nodes.findIndex(g=>g.id===range.id),n=nodes[i]
  if(!n||!word)return
  const t=n.text,selected=t.slice(range.start,range.end).trim()
  if(!selected||selected===word)return
  const start=t.indexOf(selected,range.start),end=start+selected.length
  const box=flat(c,[n],W,H).glyphs[0],fs=pointSize(W,H)
  const run=box.runs.find(r=>r.start===start)
  const source=face(fs,n.slot>=0&&!han(t))
  const x0=run?box.x+run.x-run.w/2:box.x-box.w/2+measure(c,t.slice(0,start),source)
  const y0=box.y+(run?.y??0)
  const fm=face(fs,!han(selected))
  const mainWidth=measure(c,selected,fm),newWidth=measure(c,word,face(fs,!han(word)))
  const left=attached?x0:p.x-newWidth/2
  const nextWidth=Math.max(0,newWidth-mainWidth)
  const inGroup=n.slot>=0&&group(nodes,n.slot).length>1
  let alternate:Placed
  let reflow=box.lines.length>1||left+newWidth>W-8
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
    // A word inside an existing reading is local to that reading. Store its
    // range so export can recover the complete alternative without redrawing it.
    const ancestor=n.within?nodes.find(a=>a.id===n.parent):n
    if(!ancestor)return
    const span=n.within??[start,end]
    const value=n.within?t.slice(0,start)+word+t.slice(end):word
    const reading=ancestor.text.slice(0,span[0])+value+ancestor.text.slice(span[1])
    if(group(nodes,n.slot).some(a=>expression(nodes,a)===reading))return
    const parent=typeset(c,ancestor,W,H)
    const anchor=parent.runs.find(r=>r.start===span[0])
    const existing=(ancestor.gaps??[]).find(([at])=>at===span[1])?.[1]??0
    const baseWidth=measure(c,ancestor.text.slice(...span),face(fs,!han(ancestor.text)))
    const actual=measure(c,value,face(fs,!han(value)))
    const dx=Math.max(0,actual-baseWidth-existing*fs)
    const from=anchor?parent.x+anchor.x-anchor.w/2:left
    alternate={id:uniqueId(nodes),slot:n.slot,index:group(nodes,n.slot).length,text:value,
      parent:ancestor.id,within:span,x:(from+actual/2)/W,y:p.y/H,join:ancestor.join}
    if(span[1]<ancestor.text.length&&dx>0){
      ancestor.gaps=[...(ancestor.gaps??[]).filter(([at])=>at!==span[1]),[span[1],existing+dx/fs]]
      ancestor.x+=dx/(2*W)
      if(parent.x+parent.w/2+dx>W-8)reflow=true
      pushTail(parent.x+parent.w/2+dx,dx)
    }else if(span[0]===0&&span[1]===ancestor.text.length){
      const follow=nodes.find(a=>a.slot<0&&a.parent===ancestor.id)
      if(follow)pushTail(from+actual,dx)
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
    const main:Placed={id:n.id,text:selected,slot,index:0,x:(x0+mainWidth/2)/W,y:y0/H,
      join:before?prefix.slice(before.length):n.join}
    alternate={...main,id:uniqueId(nodes),index:1,text:word,x:attached?(x0+newWidth/2)/W:p.x/W,y:p.y/H,parent:n.id}
    parts.push(main,alternate)
    if(after){
      const join=tail.slice(0,tail.length-after.length)
      const tailW=measure(c,after,face(fs))
      const dx=attached?nextWidth:0
      const tailX=x0+mainWidth+measure(c,join,source)+dx
      parts.push({id:uniqueId(nodes,'tail'),slot:-1,index:-1,parent:n.id,text:after,x:(tailX+tailW/2)/W,y:y0/H,join})
      if(tailX+tailW>W-8)reflow=true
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
    const overlap=(a:Glyph,b:Glyph)=>Math.abs(a.x-b.x)<(a.w+b.w)/2-.1&&Math.abs(a.y-b.y)<(a.h+b.h)/2-.1
    const others=all.filter(g=>g!==alt)
    for(let i=0;i<others.length+2;i++){
      const touched=others.find(g=>overlap(g,alt))
      if(!touched)break
      alt.y=touched.y+dir*((touched.h+alt.h)/2+fs*(leading-1.055))
    }
    alternate.y=alt.y/H
    if(alt.y<fs*2||alt.y>H*.83||others.some((a,i)=>others.slice(i+1).some(b=>overlap(a,b))))reflow=true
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
export function attachWord(c:Ctx,nodes:Placed[],W:number,H:number,range:Span,word:string){
  const at=anchorFor(c,nodes,W,H,range)
  if(!at)return
  return split(c,nodes,W,H,range,word,at,true)
}
export function splitNode(c:Ctx,nodes:Placed[],W:number,H:number,range:Span,word:string,p:XY){
  return split(c,nodes,W,H,range,word,p,false)
}
