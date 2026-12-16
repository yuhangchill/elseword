import {clamp,lerp,parsePhrase,mid} from './logic.ts'
import type {XY,Phrase} from './logic.ts'
import {face,measure,glyph,han,pointSize} from './ink.ts'
import type {Ctx,Glyph,Layout} from './ink.ts'

export type Placed=XY & {id:string,text:string,slot:number,index:number,parent?:string}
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
    const space=line&&!han(line.slice(-2))&&!han(t.slice(0,2))&&!/^[.,!?:]/.test(t)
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
  return node
}
export function setup(c:Ctx,script:string,W:number,H:number,auto=false){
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
  const width=(a:Placed[])=>Math.max(...a.map(n=>measure(c,n.text,face(sz,n.slot>=0&&!han(n.text)))))
  const widths=cols.map(width),total=widths.reduce((a,b)=>a+b,0)
  const side=cols.length===1?0:clamp((W*.536-total)/(cols.length-1),sz*1.9,W*.148)
  const vertical=total+side*(cols.length-1)>W*.855||H>W*1.04
  const loose=auto?0:1
  if(vertical){
    const rows=cols.flat().length
    const sep=Math.min(H*.62/Math.max(1,rows-1),Math.max(H*.099,sz*2.5))
    let row=0
    cols.forEach((col,ci)=>col.forEach((node,i)=>{
      const offset=col.length>1?Math.sin(4.39*i+4.06)*.112:(ci===0?-.217:.218)
      node.x=clamp(.5+offset*loose, .06+Math.min(width(col)/W*.5,.41),.94-Math.min(width(col)/W*.5,.41))
      node.y=.472+(row++-(rows-1)/2)*sep/H+loose*Math.sin(row*2.37)*.014
    }))
  }else{
    let left=(W-total-side*(cols.length-1))/2
    cols.forEach((col,ci)=>{
      const cy=H*(.487+loose*(col.length>1?.006:ci===0?.027:-.016))
      const gap=Math.min(H*.50/Math.max(1,col.length-1),sz*(auto?2.08:4.32))
      col.forEach((node,i)=>{
        const dx=col.length>1?Math.sin(3.96*i-1.28+ci*.21)*Math.min(side*.28||W*.057,W*.053):0
        const dy=col.length>1?Math.cos(i*4.22+ci)*gap*.098:0
        node.x=(left+widths[ci]/2+loose*dx)/W
        node.y=(cy+(i-(col.length-1)/2)*gap+loose*dy)/H
      })
      left+=widths[ci]+side
    })
  }
  return nodes
}
export function flat(c:Ctx,nodes:Placed[],W:number,H:number,size=pointSize(W,H)):Layout{
  const out=visible(nodes).map(n=>{
    const g=glyph(c,n.text,n.x*W,n.y*H,size,n.id,n.slot,n.index,W*.88)
    g.x=clamp(g.x,g.w/2+6,W-g.w/2-6)
    g.y=clamp(g.y,g.h/2+5,H-g.h/2-5)
    return g
  })
  return {glyphs:out}
}
export function layered(c:Ctx,nodes:Placed[],W:number,H:number,focus:number[],pressure:number):Layout{
  nodes=visible(nodes)
  const loose=flat(c,nodes,W,H)
  const cols=nodes.filter(n=>n.index<=0).map(n=>n.slot<0?[n]:group(nodes,n.slot))
  const chosen=cols.map(col=>col[focus[col[0].slot]??0]??col[0])
  const word=(n:Placed)=>loose.glyphs.find(g=>g.id===n.id)!
  const span=chosen.reduce((s,g)=>s+word(g).w,0)
  const pad=pointSize(W,H)*(nodes.some(n=>han(n.text))?.35:.44)
  const stacked=span+pad*cols.length>W*.91
  let x=(W-span-pad*(cols.length-1))/2
  cols.forEach((col,j)=>{
    const target=chosen[j]
    const gx=stacked?W*.5:x+word(target).w/2,gy=H*.486+(stacked?(j-(cols.length-1)/2)*pad*7:0)
    col.forEach(n=>{
      const g=word(n),d=n.index-target.index
      g.x=lerp(g.x,gx+d*2,pressure);g.y=lerp(g.y,gy+d*2,pressure)
      g.alpha=d?1-pressure*.88:1
      g.blur=d?pressure*2.2:0
    })
    x+=word(target).w+pad
  })
  loose.glyphs.sort((a,b)=>a.alpha-b.alpha)
  return loose
}
