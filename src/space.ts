import type {XY,Vec} from './logic.ts'
import {clamp,lerp,dot as cosine,equal,unit} from './logic.ts'
import type {Placed} from './plane.ts'
import {flat} from './plane.ts'
import {color,pointSize,glyph,mono,matrix,drawGlyph} from './ink.ts'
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
// A sentence winds around a shallow cylinder along its reading axis. Depth and
// height rotate together, but advances are measured on the unrolled page. Near
// a joint the displacement converges to zero so the letters carry the contour.
export function scene(c:Ctx,nodes:Placed[],W:number,H:number,cam:Camera,slot:number,focus:number,explore:number,base=flat(c,nodes,W,H),spread=1){
  const active=base.glyphs.filter(g=>g.slot===slot)
  const fs=pointSize(W,H)
  const chosen=base.glyphs.filter(g=>g.slot===slot)
  const centerX=chosen.length?(Math.min(...chosen.map(g=>g.x-g.w/2))+Math.max(...chosen.map(g=>g.x+g.w/2)))/2:W/2
  const centerY=chosen.length?(Math.min(...chosen.map(g=>g.y-g.h/2))+Math.max(...chosen.map(g=>g.y+g.h/2)))/2:H*.48
  const extent=Math.max(fs,...chosen.map(g=>Math.abs(g.x-centerX)+g.w/2))
  const zoom=cam.zoom*lerp(1,Math.min(1.38,W*.42/extent),focus)
  const midX=lerp(W/2,centerX,focus),midY=lerp(H*.48,centerY,focus)
  const labels:Glyph[]=[]
  const anchors:XYZ[]=[]
  const parents=new Map<number,Glyph[]>()
  for(const g of base.glyphs)if(g.slot>=0){
    const family=parents.get(g.slot)??[]
    family.push(g);parents.set(g.slot,family)
  }
  const wrapped=base.glyphs.some((g,i,list)=>g.lines.length>1||list.slice(i+1).some(b=>
    Math.abs(g.x-b.x)<(g.w+b.w)/2-.1&&g.slot!==b.slot))
  const aperture=Math.min(fs*2.12,H*.061,W*(wrapped?.011:.039))
  const angle=cam.yaw+cam.pitch*.52
  const curve=(x:number)=>{
    const phi=(x-W/2)/W*4.3+angle
    const y=aperture*(1.12*Math.sin(phi)+Math.sin(2*phi)*.19)
    const z=aperture*(.9*Math.cos(phi)+Math.cos(2*phi)*.16)
    return {y,z}
  }
  const pivot=curve(midX)
  const radius=clamp(Math.min(.255,H*.33/W),.062,.255)*spread
  for(const g of base.glyphs){
    if(focus&&g.slot!==slot)continue
    const family=parents.get(g.slot)
    const level=family?g.index-(family.length-1)/2:0
    const crowded=wrapped&&!focus
    const arc=family&&family.length>1&&!crowded&&g.lines.length===1?
      Math.min(g.w*.112,fs*(focus?2.32:1.03),H*.043)*level:0
    let cx=W*.5+(g.x-midX)*zoom
    let cy=H*.48+(g.y-midY)*zoom
    let k=zoom
    if(focus)cy+=level*fs*1.62
    if(explore&&g.slot===slot){
      // The mixture is navigated in 3D. Unproject the displayed, readable targets
      // so picking, inverse-distance weights and the projected centre agree.
      const count=active.length
      const phase=2*Math.PI*g.index/Math.max(2,count)+cam.yaw
      const height=Math.min(H*.53,Math.max(fs*5.1,(count-1)*fs*3.45,Math.max(fs*6.7,(count-1)*fs*5)*spread))
      const span=H>W?.74:1
      k=Math.min(cam.zoom*(1+.05*Math.cos(phase)),W*.68/g.w,H*.46/Math.max(1,count)/g.h)
      const travel=Math.max(0,Math.min(radius*W*span,(W-g.w*k)*.5-14))
      const depth=radius*Math.sin(phase)*Math.cos(cam.pitch*.58)
      cx=W*.5+travel*Math.cos(phase)*Math.min(cam.zoom,1.28)
      cy=H*.48+level*height/Math.max(1,count-1)+Math.sin(cam.pitch)*Math.cos(phase)*H*.024*spread
      cx=clamp(cx,g.w*k/2+9,W-g.w*k/2-9)
      const xy=(2.25-depth)/(2.25*cam.zoom)
      const a=(cx/W-.5)*xy,b=(cy-H*.49)/W*xy
      const y=b*Math.cos(cam.pitch)+depth*Math.sin(cam.pitch)
      const z=-b*Math.sin(cam.pitch)+depth*Math.cos(cam.pitch)
      anchors[g.index]={x:a*Math.cos(cam.yaw)-z*Math.sin(cam.yaw),y,z:a*Math.sin(cam.yaw)+z*Math.cos(cam.yaw)}
    }
    function surface(dx:number){
      if(explore)return {x:dx*k,y:0,z:0}
      const a=curve(g.x+dx)
      const u=clamp(dx/g.w+.5)
      const envelope=Math.sin(u*Math.PI)
      const turn=angle+g.slot*1.18
      const y=(a.y-pivot.y)*(focus?.45:1)+arc*envelope*(.86+.64*Math.cos(turn))
      const z=(a.z-pivot.z)*.85+arc*envelope*Math.sin(turn)
      return {x:dx*k,y:y*k,z}
    }
    const runs=g.runs.map(r=>{
      const a=surface(r.x),b=surface(r.x+1)
      const twist=Math.atan2(b.y-a.y,Math.max(.02,b.x-a.x))
      const size=k*clamp(.987+a.z/W*.34,.93,1)
      return {...r,x:a.x,y:r.y*k+a.y,angle:twist,k:size}
    })
    const low=Math.min(0,...runs.map(r=>r.y)),high=Math.max(0,...runs.map(r=>r.y))
    const dy=(low+high)/2
    for(const r of runs)r.y-=dy
    labels.push({...g,x:cx,y:cy+dy,w:g.w*k,h:g.size*1.06*k+high-low,runs})
  }
  const centre=anchors.length?weighted(anchors,equal(anchors.length)):origin
  return {labels,anchors,mid:project(centre,cam,W,H)}
}
export function textLabel(c:Ctx,text:string,x:number,y:number,a=.7,size=10,align:CanvasTextAlign='left'){
  c.font=mono(size);c.fillStyle=color(a);c.textAlign=align;c.textBaseline='middle';c.fillText(text,x,y)
}
export function tick(c:Ctx,p:XY,r:number,alpha:number){
  c.strokeStyle=color(alpha);c.lineWidth=.9
  c.beginPath();c.moveTo(p.x-r,p.y);c.lineTo(p.x+r,p.y);c.moveTo(p.x,p.y-r);c.lineTo(p.x,p.y+r);c.stroke()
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
  if(top)avoid.push({...top,y:top.y+17,w:Math.max(top.w+20,205),h:top.h+55})
  if(labels.length)avoid.push({...labels[0],...p,w:20,h:20})
  return avoid
}
function overlaps(g:Glyph,b:Glyph,margin:number){
  return Math.abs(g.x-b.x)<(g.w+b.w)/2+margin&&Math.abs(g.y-b.y)<(g.h+b.h)/2+margin*.79
}
export function lexemes(c:Ctx,cloud:Projection[],list:Neighbor[],anchors:XYZ[],cam:Camera,W:number,H:number,t:number,
  avoid:Glyph[],intensity:number,steady=false,spread=1){
  if(intensity<.001||!anchors.length)return []
  const occupied=avoid.slice(),out:Glyph[]=[]
  const scores=new Map(list.slice(0,60).map(({word,score},i)=>[word,{score,i}]))
  const compact=H>W,fs=pointSize(W,H)
  const show=compact?14:24
  const marginX=W*(1-spread)*.38,marginY=H*(1-spread)*.29
  for(const [i,item] of cloud.entries()){
    const score=scores.get(item.word)
    if(!score||score.i>show+9||score.i===0||item.weights.length!==anchors.length)continue
    const a=weighted(anchors,item.weights)
    const axes=item.axes
    const q=project({x:a.x+(axes[1]*1.06+axes[0]*.35)*spread,y:a.y+(axes[2]*1.04+axes[0]*.32)*H/W*spread,z:a.z+axes[0]*.53*spread},cam,W,H)
    if(q.x<12+marginX||q.x>W-12-marginX||q.y<H*.099+marginY||q.y>H*.855-marginY)continue
    const ratio=clamp(q.k*(1+.75*q.z),.65,1.42)
    const size=clamp(fs*.72*ratio,compact?12:13,fs*.95)
    const g=glyph(c,item.word,q.x,q.y,size,'near-'+i,-2,i,W*.3)
    if(g.x<g.w/2+10||g.x>W-g.w/2-10||occupied.some(b=>overlaps(g,b,compact?10:18)))continue
    const depth=clamp(.66+q.z*.86,.42,.94)
    g.alpha=intensity*depth*(score.i<5?1:.73)
    out.push(g);occupied.push(g)
    if(out.length>=show)break
  }
  return out
}
export function vectorTag(c:Ctx,g:Glyph,v:Vec,W:number,H:number,_alpha=1,score?:number,labels:Glyph[]=[]){
  const k=clamp(W/1500,.93,1.16)
  const w=191*k,h=43*k,left=clamp(g.x-g.w/2,10,W-w-10)
  const candidates=[g.y+g.h/2+6,g.y-g.h/2-6-h]
  const top=candidates.find(y=>y>12&&y+h<H*.87&&!labels.some(b=>
    b.id!==g.id&&left<b.x+b.w/2+4&&left+w>b.x-b.w/2-4&&y<b.y+b.h/2+3&&y+h>b.y-b.h/2-3))
    ??clamp(candidates[1],10,H-h-10)
  c.save()
  c.fillStyle='#000';c.fillRect(left-2,top-2,w+4,h+4)
  matrix(c,v,left,top,k)
  textLabel(c,'000–011 / '+v.length,left,top+37*k,.54,8.5*k)
  if(score!==undefined)textLabel(c,'cos '+score.toFixed(4),left+w,top+37*k,.74,8.5*k,'right')
  c.restore()
}
export function mixLabel(c:Ctx,p:XY,list:Neighbor[],vec:Vec|undefined,W:number,H:number,avoid:Glyph[]){
  if(!list.length||!vec)return
  const fs=pointSize(W,H)
  const g=glyph(c,list[0].word,p.x,p.y,fs,'suggested',-2,-2,W*.49)
  const w=Math.max(198,g.w+16)
  const h=g.h+53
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
    if(cost<best){best=cost;g.x=x;g.y=y-23}
  }
  return g
}
export function mixReadout(c:Ctx,g:Glyph,p:XY,vec:Vec,score:number,_amount=1,scale=1){
  c.save()
  const w=191*scale,base=g.y+g.h/2+6,left=g.x-w/2
  c.fillStyle='#000';c.fillRect(left-3,g.y-g.h/2-3,w+6,g.h+50*scale)
  drawGlyph(c,g)
  matrix(c,vec,left,base,scale)
  textLabel(c,'000–011 / '+vec.length,left,base+37*scale,.53,8.5*scale)
  textLabel(c,'cos '+score.toFixed(4),left+w,base+37*scale,.82,8.5*scale,'right')
  tick(c,p,3.25*scale,1)
  c.restore()
}
