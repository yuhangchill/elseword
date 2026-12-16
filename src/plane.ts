import {clamp,lerp,parsePhrase} from './logic.ts'
import type {XY,Phrase} from './logic.ts'
import {face,measure,glyph,han,pointSize,ease,lineLayout,morph} from './ink.ts'
import type {Ctx,Glyph,Layout} from './ink.ts'

export type Placed=XY & {id:string,text:string,slot:number,index:number,parent?:string,span?:number}
export const groupCount=(nodes:Placed[])=>Math.max(-1,...nodes.map(n=>n.slot))+1
export const group=(nodes:Placed[],slot:number)=>nodes.filter(n=>n.slot===slot).sort((a,b)=>a.index-b.index)
// Sentence-final punctuation remains part of the full line and exported text.
export const terminal=(n:Placed)=>n.slot<0&&/^[.。!?！？,，;；]+$/.test(n.text)
export const visible=(nodes:Placed[])=>nodes.filter(n=>!terminal(n))
export const copy=(nodes:Placed[])=>nodes.map(node=>({...node}))
export function normalize(nodes:Placed[]){
  const ids=[...new Set(nodes.map(n=>n.slot).filter(i=>i>=0))]
  const seen=ids.map(()=>0)
  for(const node of nodes){
    if(node.slot!==-1){node.slot=ids.indexOf(node.slot);node.index=seen[node.slot]++}
    if(!nodes.some(n=>n.id===node.parent))delete node.parent
  }
  return nodes
}
export function asPhrase(nodes:Placed[]):Phrase{
  const chunks:Phrase['chunks']=[]
  const slots=Array.from({length:groupCount(nodes)},(_,i)=>group(nodes,i).map(n=>n.text))
  for(const n of nodes){
    if(n.slot<0)chunks.push({text:n.text})
    else if(n.index===0)chunks.push({slot:n.slot})
  }
  return {chunks,slots}
}
export function serialize(nodes:Placed[],selection?:number[]){
  const {chunks,slots}=asPhrase(nodes)
  let line=''
  for(const chunk of chunks){
    const options=chunk.slot===undefined?null:slots[chunk.slot]
    const t=options?(selection?options[selection[chunk.slot!]??0]??options[0]:options.length===1?options[0]:'['+options.join('|')+']'):chunk.text!
    const space=line&&!han(line.slice(-2))&&!han(t.slice(0,2))&&!/^[.,!?:;，。？！：；、…）)”’]/.test(t)&&!/[“‘(（]$/.test(line)
    line+=(space?' ':'')+t
  }
  return line
}
export function nearest(nodes:Placed[],p:XY,W:number,H:number){
  let match:Placed|undefined,dist=Infinity
  for(const n of nodes){
    const d=(n.x*W-p.x)**2+(n.y*H-p.y)**2
    if(d<dist){dist=d;match=n}
  }
  return match
}
// The hit determines only what the new expression is related to. Never quantize x or y.
export function addAt(nodes:Placed[],text:string,p:XY,W:number,H:number,newGroup=false,chosen?:number){
  const hit=nearest(visible(nodes).filter(n=>chosen===undefined||n.slot===chosen),p,W,H)
  let slot=groupCount(nodes)
  if(hit&&!newGroup){
    if(hit.slot<0){hit.slot=slot;hit.index=0}
    slot=hit.slot
  }
  let i=nodes.length
  while(nodes.some(n=>n.id==='p'+i))i++
  const node:Placed={text,id:'p'+i,x:p.x/W,y:p.y/H,slot,index:group(nodes,slot).length}
  if(hit&&!newGroup)node.parent=hit.id
  nodes.push(node)
  if(hit&&!newGroup&&hit.index===0&&node.index===1)normalize(nodes)
  return node
}
export function setup(c:Ctx,script:string,W:number,H:number,auto=false):Placed[]{
  if(!/[\[\]]/.test(script))return script.trim()?[{id:'w0-0',slot:0,index:0,x:.5,y:.49,text:script.trim()}]:[] as Placed[]
  const {chunks,slots}=parsePhrase(script)
  const nodes:Placed[]=[]
  chunks.forEach((ch,k)=>{
    if(ch.slot===undefined)nodes.push({text:ch.text,id:'s'+k,slot:-1,index:-1,x:0,y:0})
    else slots[ch.slot].forEach((text,i)=>nodes.push({text,id:`w${ch.slot}-${i}`,slot:ch.slot!,index:i,x:0,y:0}))
  })
  return arrange(c,nodes,W,H,auto)
}
export function arrange(c:Ctx,input:Placed[],W:number,H:number,auto=true){
  const nodes=copy(input),sz=pointSize(W,H)
  const cols=nodes.filter(n=>n.index<=0&&!terminal(n)).map(n=>n.slot<0?[n]:group(nodes,n.slot))
  if(!cols.length)return nodes
  // A page of prose gets one paragraph per syntactic span. An arrangement is always a copy.
  const font=(n:Placed)=>face(sz,n.slot>=0&&!han(n.text))
  const widths=cols.map(row=>Math.max(...row.map(n=>measure(c,n.text,font(n)))))
  const sum=(a:number[])=>a.reduce((s,v)=>s+v,0)
  const wrapAt=(n:Placed,width:number)=>{
    n.span=clamp(width/W,.11,.89)
    return glyph(c,n.text,0,0,sz,n.id,n.slot,n.index,n.span*W)
  }
  const vertical=W<745||H>W||cols.length>3
  if(vertical){
    const rows=cols.flat()
    const runs=rows.map(n=>wrapAt(n,n.slot<0?W*.814:W*.69))
    const height=sum(runs.map(g=>g.h))
    const cap=rows.length>1?(H*(W<710?.60:.66)-height)/(rows.length-1):0
    const gap=Math.max(3,Math.min(auto?sz*1.13:H*.066,cap))
    const h=height+gap*(rows.length-1)
    let y=(H*(W<710?.929:.962)-h)*.5
    rows.forEach((n,i)=>{
      const g=runs[i],loose=auto?0:Math.sin(2.3*i+1.6)
      let left=n.slot<0?(i===0?.114*W:W*.81-g.w):.29*W+loose*W*.081
      if(!auto&&n.slot>=0&&g.w<W*.28)left+=W*.142
      n.x=auto?.5:clamp((left+g.w/2)/W,g.w/W/2+.073,.924-g.w/W/2)
      n.y=clamp((y+g.h/2+loose*gap*.134)/H)
      y+=g.h+gap
    })
  }else{
    const count=cols.length
    const space=count===1?0:clamp((W*(auto?.66:.72)-sum(widths))/(count-1),W*(auto?.044:.061),W*.138)
    const available=W*.846-space*(count-1)
    // Wrap the longest clause first, leaving short words and short clauses intact.
    let cap=available/count,budget=available
    for(const [i,w] of [...widths].sort((a,b)=>a-b).entries()){
      cap=budget/(count-i)
      if(w>=cap)break
      budget-=w
    }
    const runs=cols.map(row=>row.map(n=>wrapAt(n,Math.max(sz*2,Math.min(W*.455,cap)))))
    const spans=runs.map(gg=>Math.max(...gg.map(g=>g.w)))
    let left=(W-sum(spans)-space*(count-1))/2
    cols.forEach((row,j)=>{
      const gg=runs[j],total=sum(gg.map(g=>g.h))
      const room=(H*.536-total)/Math.max(1,row.length-1)
      const gap=Math.max(3,Math.min(auto?sz*1.18:sz*4.6,room))
      const dy=row.length>1?0:j===0?-.021:.026
      let y=H*(.489+(auto?0:dy))-(total+gap*(row.length-1))/2
      row.forEach((n,i)=>{
        const g=gg[i],loose=auto||row.length<=1?0:1
        const offset=Math.sin(i*4.39-.81+j*.22)*Math.min(space*.32||W*.054,W*.044)
        const x=spans[j]>W*.155?g.w/2:spans[j]/2
        n.x=clamp((left+(auto?spans[j]/2:x)+offset*loose)/W,g.w/(2*W)+.03,.97-g.w/(2*W))
        n.y=clamp((y+g.h/2+loose*Math.cos(i*3.7+j)*gap*.135)/H)
        y+=g.h+gap
      })
      left+=spans[j]+space
    })
  }
  return nodes
}
export function flat(c:Ctx,nodes:Placed[],W:number,H:number,size=pointSize(W,H)):Layout{
  const out=visible(nodes).map(n=>{
    const g=glyph(c,n.text,n.x*W,n.y*H,size,n.id,n.slot,n.index,W*clamp(n.span??.88,.11,.91))
    g.x=clamp(g.x,g.w/2+6,W-g.w/2-6)
    g.y=clamp(g.y,g.h/2+5,H-g.h/2-5)
    return g
  })
  return {glyphs:out}
}
export function layered(c:Ctx,nodes:Placed[],W:number,H:number,focus:number[],pressure:number):Layout{
  const full=nodes
  if(pressure>=1)return lineLayout(c,asPhrase(full),serialize(full,focus),W,H)
  nodes=visible(nodes)
  const loose=flat(c,nodes,W,H)
  const cols=nodes.filter(n=>n.index<=0).map(n=>n.slot<0?[n]:group(nodes,n.slot))
  const chosen=cols.map(col=>col[focus[col[0].slot]??0]??col[0])
  const word=(n:Placed)=>loose.glyphs.find(g=>g.id===n.id)!
  const span=chosen.reduce((s,g)=>s+word(g).w,0)
  const pad=pointSize(W,H)*(nodes.some(n=>han(n.text))?.35:.44)
  const stacked=span+pad*cols.length>W*.91
  let x=(W-span-pad*(cols.length-1))/2
  const gap=pointSize(W,H)*1.29
  let rowY=H*.48-(chosen.reduce((a,n)=>a+word(n).h,0)+gap*(chosen.length-1))/2
  const amount=ease(Math.min(1,pressure/.91))
  cols.forEach((col,j)=>{
    const target=chosen[j]
    const gx=stacked?W*.5:x+word(target).w/2,gy=stacked?rowY+word(target).h/2:H*.486
    rowY+=word(target).h+gap
    col.forEach(n=>{
      const g=word(n),d=n.index-target.index
      g.x=lerp(g.x,gx+d*2,amount);g.y=lerp(g.y,gy+d*2,amount)
      g.alpha=d?(1-amount*.9):1
      g.blur=d?amount*2.6:0
    })
    x+=word(target).w+pad
  })
  loose.glyphs.sort((a,b)=>a.alpha-b.alpha)
  return pressure<=.88?loose:morph(loose,lineLayout(c,asPhrase(full),serialize(full,focus),W,H),ease((pressure-.88)/.12))
}
