import type {XY,Vec} from './logic.ts'
import {clamp,lerp,dot as cosine,equal,unit} from './logic.ts'
import type {Placed} from './plane.ts'
import {flat,group,visible} from './plane.ts'
import {color,pointSize,glyph,mono,fingerprint,drawGlyph,coord,han} from './ink.ts'
import type {Ctx,Glyph,Layout} from './ink.ts'

export type XYZ=XY&{z:number}
export type Camera={yaw:number,pitch:number,zoom:number}
export type Neighbor={word:string,score:number}
export type Projection={word:string,weights:number[],axes:number[]}
export type Junction=XYZ&{slot:number}
const distance=(a:XY,b:XY)=>(a.x-b.x)**2+(a.y-b.y)**2
export const origin:XYZ={x:0,y:0,z:0}
export function rotate(p:XYZ,cam:Camera){
  const co=Math.cos(cam.yaw),si=Math.sin(cam.yaw),ct=Math.cos(cam.pitch),st=Math.sin(cam.pitch)
  const x=p.x*co+p.z*si,z=p.z*co-p.x*si
  return {x,y:p.y*ct-z*st,z:p.y*st+z*ct}
}
export function project(p:XYZ,cam:Camera,W:number,H:number){
  const q=rotate(p,cam)
  const k=cam.zoom*2.25/(2.25-q.z)
  return {x:W*(.5+q.x*k),y:H*(.49+q.y*k*W/H),k,z:q.z}
}
export function weighted(pts:XYZ[],w:number[]):XYZ{
  return pts.reduce((p,v,i)=>({x:p.x+v.x*w[i],y:p.y+v.y*w[i],z:p.z+v.z*w[i]}),{x:0,y:0,z:0})
}
export function influences(points:XY[],p:XY,center:XY){
  if(!points.length)return []
  const exact=points.findIndex(a=>distance(p,a)<.25)
  if(exact>=0)return unit(points.length,exact)
  const w=points.map(a=>(Math.max(1,distance(a,center))/Math.max(1,distance(a,p)))**.93)
  const total=w.reduce((s,b)=>s+b,0)
  return total?w.map(v=>v/total):equal(points.length)
}
function relative(n:Placed,W:number,H:number){
  const ratio=H/W
  const z=n.slot<0?0:Math.cos(n.index*2.405+n.slot*1.97+.45)*.155*Math.min(1,ratio*1.45)
  return {x:n.x-.5,y:(n.y-.49)*ratio,z}
}
export function scene(c:Ctx,nodes:Placed[],W:number,H:number,cam:Camera,slot:number,focus:number,explore:number){
  nodes=visible(nodes)
  const xyz=nodes.map(n=>relative(n,W,H))
  const of=(n:Placed)=>xyz[nodes.indexOf(n)]
  const active=group(nodes,slot)
  const center=active.length?weighted(active.map(of),equal(active.length)):origin
  const axis='x' as const
  const radius=Math.max(.056,...active.map(n=>Math.hypot(of(n).x-center.x,of(n).y-center.y,of(n).z-center.z)))
  const scale=lerp(1,clamp(Math.min(1,H/W)*.298/radius,.22,2.17),focus)
  const transform=(q:XYZ)=>({
    x:(q.x-focus*center.x)*scale,y:(q.y-focus*center.y)*scale,z:(q.z-focus*center.z)*scale
  })
  const markers:Junction[]=[]
  const anchors=active.map(n=>transform(of(n)))
  const layout=flat(c,nodes,W,H)
  const labels=layout.glyphs.map((g,i)=>{
    const p=project(transform(xyz[i]),cam,W,H)
    const k=clamp(p.k*(1+p.z*.61),.54,1.98)
    const limit=clamp((nodes[i].span??.78)*k,.11,.79)*W
    const item=glyph(c,g.text,p.x,p.y,g.size*k,g.id,g.slot,g.index,limit)
    if(cam.zoom<=1.09){
      item.x=clamp(item.x,item.w/2+13,W-item.w/2-13)
      item.y=clamp(item.y,H*.103+item.h/2,H*.84-item.h/2)
    }
    item.alpha=clamp(.94+p.z*.79,.48,1)*(g.slot!==slot?1-focus*(.84+explore*.16):1)
    return {...item,z:p.z}
  }).sort((a,b)=>a.z-b.z)
  // Keep close projections legible while the 3D anchors themselves remain fixed.
  for(let pass=0;pass<4;pass++)for(let i=0;i<labels.length;i++){
    const a=labels[i]
    if(a.alpha<.25)continue
    for(let j=i+1;j<labels.length;j++){
      const b=labels[j]
      if(b.alpha<.25)continue
      const overlapW=(a.w+b.w)*.5+10-Math.abs(a.x-b.x)
      const overlapH=(a.h+b.h)*.5+10+explore*17-Math.abs(a.y-b.y)
      if(overlapW<=0||overlapH<=0)continue
      const s=(a.y>b.y?1:-1)*.5
      if(overlapW<overlapH*.55){
        const shiftX=(a.x>b.x?1:-1)*overlapW*.5
        a.x+=shiftX;b.x-=shiftX
      }else{
        a.y+=overlapH*s;b.y-=overlapH*s
      }
    }
  }
  if(explore>.2){
    const m=project(transform(center),cam,W,H)
    for(const g of labels.filter(g=>g.slot===slot)){
      if(Math.abs(m.x-g.x)<g.w/2+17&&Math.abs(m.y-(g.y+10))<g.h/2+26){
        const dy=m.y<g.y+10?m.y+g.h/2+17:m.y-g.h/2-33
        g.y=lerp(g.y,dy,explore)
      }
    }
  }
  const slots=[...new Set(nodes.filter(n=>n.slot>=0).map(n=>n.slot))]
  for(const s of slots){
    const members=group(nodes,s)
    if(!members.length)continue
    const pivot=weighted(members.map(of),equal(members.length))
    const low=Math.min(...members.map(n=>of(n)[axis]))
    const stem=nodes[nodes.indexOf(members[0])-1]
    const start=W>H&&stem&&stem.slot<0?of(stem)[axis]:low-(W>H?.23:.49)
    pivot[axis]=lerp(low,start,members.length===1?.36:.54)
    pivot.z-=.014
    if(s===slot&&explore>0){
      pivot.x=lerp(pivot.x,center.x,explore);pivot.y=lerp(pivot.y,center.y,explore);pivot.z=lerp(pivot.z,center.z,explore)
    }
    const dot=project(transform(pivot),cam,W,H)
    dot.x=clamp(dot.x,23,W-23)
    dot.y=clamp(dot.y,H*.105,H*.84)
    if(!explore)avoidMarker(dot,labels,W,H)
    markers.push({...dot,slot:s})
  }
  return {labels,markers,anchors,mid:project(transform(center),cam,W,H)}
}
function avoidMarker(dot:XY,labels:Glyph[],W:number,H:number){
  for(const g of labels){
    const dx=dot.x-g.x,dy=dot.y-g.y
    if(Math.abs(dx)>g.w/2+19||Math.abs(dy)>g.h/2+17)continue
    if(Math.abs(dx)>g.w*.32){
      dot.x=clamp(g.x+Math.sign(dx)*(g.w/2+20),15,W-15)
    }else{
      dot.y=clamp(g.y+(dy>0?1:-1)*(g.h/2+20),25,H-50)
    }
  }
}
export function textLabel(c:Ctx,text:string,x:number,y:number,a=.7,size=10,align:CanvasTextAlign='left'){
  c.font=mono(size);c.fillStyle=color(a);c.textAlign=align;c.textBaseline='middle';c.fillText(text,x,y)
}
export function tick(c:Ctx,p:XY,r:number,alpha:number){
  c.strokeStyle=color(alpha);c.lineWidth=.9
  c.beginPath();c.moveTo(p.x-r,p.y);c.lineTo(p.x+r,p.y);c.moveTo(p.x,p.y-r);c.lineTo(p.x,p.y+r);c.stroke()
}
// The only edges in the work are the active fork itself. They taper before each text run.
export function fork(c:Ctx,labels:Glyph[],p:Junction,alpha:number,selected:boolean){
  if(alpha<.005)return
  const leaves=labels.filter(g=>g.slot===p.slot)
  for(const leaf of leaves.length>1?leaves:[]){
    const vx=leaf.x-p.x,vy=leaf.y-p.y,length=Math.hypot(vx,vy)
    const inset=Math.min((leaf.w/2+9)/Math.max(.01,Math.abs(vx)),(leaf.h/2+8)/Math.max(.01,Math.abs(vy)))
    if(inset>.98||length<10)continue
    const tip=coord(p,leaf,1-inset)
    const grad=c.createLinearGradient(p.x,p.y,tip.x,tip.y)
    grad.addColorStop(0,color((selected?.48:.27)*alpha));grad.addColorStop(1,color(.085*alpha))
    c.beginPath();c.moveTo(p.x,p.y);c.lineTo(tip.x,tip.y);c.strokeStyle=grad;c.lineWidth=.8;c.stroke()
  }
  c.fillStyle='black';c.fillRect(p.x-5,p.y-5,10,10)
  tick(c,p,selected?5:4,alpha)
}
function subtract(v:Vec,base:Vec){return v.map((x,i)=>x-base[i])}
function remove(v:Vec,basis:Vec[]){
  for(const a of basis){
    const f=cosine(v,a)
    for(let i=0;i<v.length;i++)v[i]-=f*a[i]
  }
  return v
}
function normalize(v:Vec){
  const norm=Math.hypot(...v)
  if(norm<1e-6)return
  return v.map(x=>x/norm)
}
// Find three high-variance directions orthogonal to differences between anchor words.
// This leaves the writer's chosen positions intact while spreading related words in depth.
export function projection(vs:Vec[],list:Neighbor[],bank:Map<string,Vec>):Projection[]{
  if(!vs.length||!list.length)return []
  const n=vs[0].length
  const base=new Float32Array(n)
  for(const v of vs)for(let d=0;d<n;d++)base[d]+=v[d]/vs.length
  const basis:Vec[]=[]
  for(const v of vs.slice(1)){
    const a=normalize(remove(subtract(v,vs[0]),basis))
    if(a)basis.push(a)
  }
  const neighbors=list.slice(0,52)
  const raw=neighbors.map(r=>bank.get(r.word)!)
  const residuals=raw.map(v=>remove(subtract(v,base),basis))
  const axes:Vec[]=[]
  for(let k=0;k<3;k++){
    let axis=normalize(remove(residuals[k%residuals.length].slice(),axes))
    for(let j=0;j<12&&axis;j++){
      const next=new Float32Array(n)
      for(const row of residuals){
        const f=cosine(row,axis)
        for(let d=0;d<n;d++)next[d]+=f*row[d]
      }
      axis=normalize(remove(next,axes))
    }
    axes.push(axis||new Float32Array(n))
  }
  return neighbors.map(({word},i)=>{
    const w=vs.map(v=>1/Math.max(.00001,1-cosine(v,raw[i]))**2)
    const sum=w.reduce((a,b)=>a+b,0)
    return {word,weights:w.map(a=>a/sum),axes:axes.map(a=>cosine(a,residuals[i]))}
  })
}
export function exclusions(labels:Glyph[],top:Glyph|undefined,p:XY,slot:number){
  const avoid=labels.map(g=>g.slot===slot?{...g,w:Math.max(g.w,34),y:g.y+8,h:g.h+23}:g)
  if(top)avoid.push({...top,y:top.y+17,w:Math.max(top.w+20,160),h:top.h+55})
  if(labels.length)avoid.push({...labels[0],...p,w:20,h:20})
  return avoid
}
function overlaps(g:Glyph,b:Glyph,margin:number){
  return Math.abs(g.x-b.x)<(g.w+b.w)/2+margin&&Math.abs(g.y-b.y)<(g.h+b.h)/2+margin*.79
}
export function lexemes(c:Ctx,cloud:Projection[],list:Neighbor[],anchors:XYZ[],cam:Camera,W:number,H:number,t:number,
  avoid:Glyph[],intensity:number,steady=false){
  if(intensity<.001||!anchors.length)return []
  const occupied=avoid.slice(),out:Glyph[]=[]
  const scores=new Map(list.slice(0,60).map(({word,score},i)=>[word,{score,i}]))
  const compact=H>W,fs=pointSize(W,H)
  const show=compact?14:24
  for(const [i,item] of cloud.entries()){
    const score=scores.get(item.word)
    if(!score||score.i>show+9||score.i===0||item.weights.length!==anchors.length)continue
    const a=weighted(anchors,item.weights)
    const axes=item.axes
    const q=project({x:a.x+(axes[1]*1.06+axes[0]*.35),y:a.y+(axes[2]*1.04+axes[0]*.32)*H/W,z:a.z+axes[0]*.53},cam,W,H)
    if(q.x<12||q.x>W-12||q.y<H*.099||q.y>H*.855)continue
    const ratio=clamp(q.k*(1+.75*q.z),.65,1.42)
    const size=clamp(fs*.72*ratio,compact?12:13,fs*.95)
    const g=glyph(c,item.word,q.x,q.y,size,'near-'+i,-2,i,W*.3)
    if(g.x<g.w/2+10||g.x>W-g.w/2-10||occupied.some(b=>overlaps(g,b,compact?10:18)))continue
    const pulse=steady?1:.8+.2*Math.sin(t*.52+i*1.539)
    const depth=clamp(.66+q.z*.86,.42,.94)
    g.alpha=intensity*depth*pulse*(score.i<5?1:.73)
    out.push(g);occupied.push(g)
    if(out.length>=show)break
  }
  return out
}
export function vectorTag(c:Ctx,g:Glyph,v:Vec,W:number,H:number,alpha:number,score?:number){
  if(alpha<=.002)return
  c.save();c.globalAlpha*=alpha
  const k=clamp(W/1500,.87,1.4)
  const w=Math.min(220*k,W*.62)
  const left=clamp(g.x-w/2,10,W-w-10)
  const top=g.y+g.h/2+74*k>H*.88?g.y-g.h/2-68*k:g.y+g.h/2+10*k
  c.fillStyle='#000';c.fillRect(left-5,top-4,w+10,59*k)
  fingerprint(c,v,left,top+17*k,w,31*k,.83)
  textLabel(c,'v  '+Array.from(v.slice(0,3),x=>x.toFixed(3)).join('  '),left,top+42*k,.68,9*k)
  textLabel(c,score===undefined?'384 D':score.toFixed(3),left+w,top+42*k,.83,9*k,'right')
  c.restore()
}
export function mixLabel(c:Ctx,p:XY,list:Neighbor[],vec:Vec|undefined,W:number,H:number,avoid:Glyph[]){
  if(!list.length||!vec)return
  const fs=pointSize(W,H)
  const g=glyph(c,list[0].word,p.x,p.y,fs,'suggested',-2,-2,W*.49)
  const w=Math.max(154,g.w+16)
  const h=g.h+46
  const occupied=avoid.filter(b=>b.alpha>.18).map(b=>({...b,w:Math.max(b.w,37),h:b.h+23,y:b.y+9}))
  const choices=[[0,-h/2-13],[0,h/2+13],[w/2+17,0],[-w/2-17,0]]
  for(let i=1;i<=18;i++){
    const r=i*Math.min(W,H)/24
    for(let a=0;a<16;a++)choices.push([Math.cos(a*Math.PI/8)*r,Math.sin(a*Math.PI/8)*r])
  }
  let best=Infinity
  for(const [dx,dy] of choices){
    const x=clamp(p.x+dx,w/2+8,W-w/2-8)
    const y=clamp(p.y+dy,H*.097+h/2,H*(W<711?.795:.853)-h/2)
    const box={...g,x,y,w,h}
    if(Math.abs(x-p.x)<w/2+11&&Math.abs(y-p.y)<h/2+11)continue
    const distance=Math.hypot(x-p.x,y-p.y)
    if(distance>best)continue
    const cost=distance+occupied.filter(b=>overlaps(box,b,11)).length*H
    if(cost<best){best=cost;g.x=x;g.y=y-18}
  }
  return g
}
export function mixReadout(c:Ctx,g:Glyph,p:XY,vec:Vec,score:number,amount:number,scale=1){
  c.save();c.globalAlpha*=amount
  const w=Math.max(154*scale,g.w+16),base=g.y+g.h/2
  c.fillStyle='black';c.fillRect(g.x-w/2,g.y-g.h/2-5,w,g.h+48*scale)
  drawGlyph(c,g)
  fingerprint(c,vec,g.x-w/2,base+13*scale,w,22*scale,.88)
  textLabel(c,'384 D',g.x-w/2,base+31*scale,.63,9.5*scale)
  textLabel(c,'cos '+score.toFixed(3),g.x+w/2,base+31*scale,.76,9.5*scale,'right')
  tick(c,p,4*scale,1)
  c.restore()
}
