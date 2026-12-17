import {clamp} from './logic.ts'
import {leading,pointSize,isSans} from './ink.ts'
import type {Ctx,Glyph} from './ink.ts'
import {flat,typeset,arrange,restoreStops,copy} from './plane.ts'
import type {Placed} from './plane.ts'

// Write once. A short sequence of candidates is sampled from a triangular
// density near the anchor. Nearby earlier offsets depress the score locally.
// The exclusion is soft and finite. No global equal spacing or relaxation.
export function drift(seed:string,prior:number[]){
  let state=2166136261
  for(const ch of seed)state=Math.imul(state^ch.charCodeAt(0),16777619)
  const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
  const recent=prior.slice(-5).reverse()
  let best=Infinity,x=0
  for(let j=0;j<11;j++){
    const v=(random()+random()-1)*1.26
    let score=.22*v*v+random()*.65
    for(const [i,p] of [0,...recent].entries()){
      const d=(v-p)/(i?.235:.26)
      score+=(i===0?.26:.68/Math.sqrt(i))*Math.exp(-d*d/2)
    }
    if(recent.length){
      const echo=(v+recent[0])/.13
      score+=.18*Math.exp(-echo*echo/2)
    }
    if(score<best){best=score;x=v}
  }
  return {x,dy:(random()-.5)*.105}
}
type Box={left:number,right:number,y:number}
function boxes(labels:Glyph[]){
  return labels.flatMap(g=>g.runs.map(r=>({left:g.x+r.x-r.w/2,right:g.x+r.x+r.w/2,y:g.y+r.y})))
}
type Landing={x:number,y:number,originY?:number,automatic?:boolean,dy?:number,preferredY?:number}
// Only a new mark searches. Test occupied runs rather than the empty parts
// of a paragraph's bounding box. Keep one shared baseline whenever it fits.
export function land(c:Ctx,n:Placed,labels:Glyph[],p:Landing,W:number,H:number){
  const fs=pointSize(W,H),step=leading*fs
  const attached=p.originY!==undefined
  const right=W-7
  // Near the right margin, a short word can often start exactly at its
  // anchor. Reserve a wider measure only once a growing phrase needs it.
  const pad=attached?Math.min(8*fs,W*.31):Math.min(9*fs,W*.35)
  const fits=p.x>right-pad&&p.x+typeset(c,n,W,H).w<=W-5
  const left=clamp(p.x,6,fits?W-5:right-pad)
  const max=attached?Math.min(.91*W,42*fs):.91*W
  const obstacles=boxes(labels)
  const bottom=attached?H*.856:H-5,top=attached?H*.072:5
  const sign=p.originY!==undefined&&p.y<p.originY?-1:1
  const first=p.y+(p.dy??0)*fs
  const room=fs*.18
  n.live=true
  function tryAt(x:number,width:number,low:number,high:number){
    n.span=Math.min(width,(fits?W-5:right)-x)/W
    const g=typeset(c,n,W,H)
    const d=(g.lines.length-1)*step
    if(g.h>high-low+.1)return false
    const left=clamp(x,6,W-6-g.w)
    const rows:Box[]=[]
    for(const r of g.runs){
      const y=r.y+d/2
      const a=left+g.w/2+r.x-r.w/2,b=a+r.w
      const last=rows.at(-1)
      if(last?.y===y)last.right=b
      else rows.push({left:a,right:b,y})
    }
    const free=(y:number)=>y>=low+fs*.53-.01&&y+d<=high-fs*.53+.01&&
      !rows.some(r=>obstacles.some(o=>r.left<o.right+room&&r.right+room>o.left&&Math.abs(y+r.y-o.y)<fs*1.067))
    const place=(y:number)=>{
      if(!free(y))return false
      n.x=(left+g.w/2)/W;n.y=(y+d/2)/H
      return true
    }
    if(p.preferredY!==undefined&&place(p.preferredY))return true
    // Prefer to extend a small stack before starting a new one above.
    if(!attached&&place(clamp(first,low+fs*.53,high-d-fs*.53)))return true
    const other=(p.originY??first)-sign*step-d
    const start=first-(sign<0?d:0)
    const steps=Math.ceil(H/step)+1
    for(let i=0;i<steps+2;i++){
      if(i<steps&&place(start+i*step*sign))return true
      if(i>=2&&place(other-(i-2)*step*sign))return true
    }
    for(const box of obstacles)if(place(box.y+step)||place(box.y-d-step))return true
    return false
  }
  if(tryAt(left,max,top,bottom))return n
  const wide=Math.min(.905*W,right-6)
  for(const x of [Math.max(6,Math.min(left,right-wide)),6]){
    if(tryAt(x,wide,top,bottom)||tryAt(x,wide,5,H-5))return n
  }
  // Very dense pages may have a narrow unoccupied column.
  for(const fraction of [.66,.45,.32])for(const x of [6,right-W*fraction]){
    if(tryAt(x,W*fraction,5,H-5))return n
  }
  return undefined
}

// Resize from the saved coordinates, never from the last temporary fit.
// Chronology is independent of reading order when a later addition joins
// a much earlier group. A new note on a phone must not move its older
// neighbors when the same draft reopens on the original desktop.
export function fitPage(c:Ctx,board:Placed[],W:number,H:number){
  const nodes=copy(board)
  const frame=nodes[0]?.frame
  const same=([w,h,sans]:NonNullable<Placed['frame']>)=>W===w&&H===h&&sans===isSans()
  if(!frame)return restoreStops(c,nodes,W,H)
  if(same(frame))return nodes
  if(!nodes.some(n=>n.manual||n.live)&&nodes.some(n=>n.flow||n.parent))return arrange(c,nodes,W,H)
  const fs=pointSize(W,H)
  const labels:Glyph[]=[],occupied:Box[]=[]
  const ordered=nodes.map((n,i)=>({n,order:n.order??i})).sort((a,b)=>a.order-b.order)
  for(const {n} of ordered){
    const home=n.home??={frame,x:n.x,y:n.y,span:n.span}
    n.x=home.x;n.y=home.y;n.span=home.span
    let g=flat(c,[n],W,H).glyphs[0]
    const crowded=boxes([g]).some(a=>occupied.some(b=>
      a.left<b.right-.05&&a.right>b.left+.05&&Math.abs(a.y-b.y)<fs*1.02))
    if(crowded){
      const parent=n.within&&!n.manual?labels.find(l=>l.id===n.parent):undefined
      const at=parent?.runs.find(r=>r.start<=n.within![0]&&r.end>n.within![0])
      const p=parent&&at?
        {x:parent.x+at.x-at.w/2+(n.sway??0)*fs,y:parent.y+at.y+fs*leading,originY:parent.y+at.y}:
        {x:g.x-g.w/2,y:g.y-(g.lines.length-1)*fs*leading/2}
      const candidate={...n}
      if(!land(c,candidate,labels,p,W,H))return arrange(c,nodes,W,H)
      Object.assign(n,candidate)
      g=flat(c,[n],W,H).glyphs[0]
    }
    labels.push(g)
    occupied.push(...boxes([g]))
  }
  return nodes
}
