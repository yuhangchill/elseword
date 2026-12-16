import {clamp,parsePhrase} from './logic.ts'
import type {XY,Phrase} from './logic.ts'
import {face,measure,glyph,han,pointSize,leading,ease,morph} from './ink.ts'
import type {Ctx,Glyph,Layout} from './ink.ts'

export type Placed=XY & {
  id:string,text:string,slot:number,index:number,parent?:string,span?:number,
  join?:string,within?:[number,number],gaps?:[number,number][],flow?:boolean,turn?:number,frame?:[number,number,boolean],manual?:boolean
}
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
export function expression(nodes:Placed[],n:Placed){
  if(!n.within)return n.text
  const parent=nodes.find(p=>p.id===n.parent)
  if(!parent)return n.text
  return parent.text.slice(0,n.within[0])+n.text+parent.text.slice(n.within[1])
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
    const text=selection?all[selection[root.slot]??0]??all[0]:all.length===1?all[0]:'['+all.join('|')+']'
    line+=(line?(root.join??joiner(line,all[0])):'')+text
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
    if(hit.slot<0){hit.slot=slot;hit.index=0}
    slot=hit.slot
  }
  const node:Placed={text,id:uniqueId(nodes),x:p.x/W,y:p.y/H,slot,index:group(nodes,slot).length}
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
export function typeset(c:Ctx,n:Placed,W:number,H:number,sz=pointSize(W,H)){
  const max=n.span?W*n.span:W*.91
  const build=(limit:number)=>glyph(c,n.text,n.x*W,n.y*H,sz,n.id,n.slot,n.index,limit,n.turn)
  if(!n.gaps?.length)return build(max)
  // A wider reading occupies space only on its own line. If its continuation
  // wraps, that new line starts at the original left margin.
  const reserve=n.gaps.reduce((w,[,em])=>w+em*sz,0)
  const g=build(Math.max(max-reserve,Math.min(max,sz*4)))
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
    const offsets=runs.map((g,i)=>{
      const child=family[i],parent=runs.find(g=>g.id===child.parent)
      if(!parent||!child.within)return 0
      const r=parent.runs.find(r=>r.start===child.within![0])
      return r?clamp(parent.w/2+r.x-r.w/2,0,Math.max(0,width-g.w-suffix)):0
    })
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
export function layered(c:Ctx,nodes:Placed[],W:number,H:number,focus:number[],pressure:number):Layout{
  const base=flat(c,nodes,W,H)
  if(pressure<=0)return base
  const chosen=columns(nodes).map(col=>col[focus[col[0].slot]??0]??col[0])
  const single=chosen.map(n=>({...n,index:n.slot<0?-1:0,text:expression(nodes,n),gaps:undefined,within:undefined,
    join:n.slot<0?n.join:group(nodes,n.slot)[0]?.join??n.join}))
  const end=flat(c,arrange(c,single,W,H),W,H)
  for(const [i,g] of end.glyphs.entries()){
    g.slot=chosen[i].slot;g.index=chosen[i].index
  }
  const dx=base.glyphs[0]&&end.glyphs[0]?(base.glyphs[0].x-base.glyphs[0].w/2)-(end.glyphs[0].x-end.glyphs[0].w/2):0
  if(end.glyphs.every(g=>g.x+dx-g.w/2>5&&g.x+dx+g.w/2<W-5))for(const g of end.glyphs)g.x+=dx
  if(pressure>=1)return end
  const combined=morph(base,end,ease(pressure))
  // The unused readings slide under the selected baseline through an aperture,
  // retaining the same left edge, size and ink weight throughout the movement.
  combined.glyphs=combined.glyphs.filter(g=>!g.id.startsWith('out/'))
  for(const a of base.glyphs){
    if(a.slot<0||chosen.some(n=>n.id===a.id))continue
    const b=end.glyphs.find(g=>g.slot===a.slot)
    if(!b)continue
    const q=ease(pressure)
    const x=a.x+q*(b.x-b.w/2-a.x+a.w/2),y=a.y+q*(b.y-a.y)
    const reveal=1-ease((pressure-.35)/.54)
    if(reveal>0)combined.glyphs.unshift({...a,x,y,reveal})
  }
  return combined
}
