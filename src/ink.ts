import {clamp,lerp} from './logic.ts'
import type {Phrase, XY, Vec} from './logic.ts'
import {tokenize} from './model.ts'
export type Ctx=CanvasRenderingContext2D
export type Glyph=XY & {
  id:string, text:string, w:number, h:number, size:number, alpha:number, italic:boolean,
  slot:number, index:number, lines:string[], blur?:number, color?:string
}
export type Layout={glyphs:Glyph[]}
export const pointSize=(W:number,H:number)=>clamp(Math.min(W*.01475,H*.027),16,29)
export const color=(alpha:number)=>`rgba(248,248,246,${clamp(alpha)})`
export const PI=Math.PI
export const ease=(t:number)=>{t=clamp(t);return t*t*(3-2*t)}
export function coord(a:XY,b:XY,t:number){return {x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t)}}
export const han=(s:string)=>/[\u3400-\u9fff\u3000-\u303f]/u.test(s)
let sans=true
export const isSans=()=>sans
export const chooseFace=(value:boolean)=>{sans=value}
export function face(size:number,italic=false){
  if(sans)return `400 ${size.toFixed(2)}px "Helvetica Neue",Helvetica,Arial,"PingFang SC","Noto Sans SC",sans-serif`
  return `400 ${size.toFixed(2)}px "${italic?'EW Italic':'EW Roman'}","Noto Serif SC","Songti SC",serif`
}
export function mono(size:number){return `400 ${size}px "IBM Plex Mono",monospace`}
export function measure(c:Ctx,t:string,font:string){
  c.font=font
  return c.measureText(t).width
}
export function label(c:Ctx,s:string,x:number,y:number,size:number,alpha=1,italic=false){
  c.font=face(size,italic&&!han(s));c.textAlign='center';c.textBaseline='alphabetic'
  c.fillStyle=color(alpha);c.fillText(s,x,y+size*(han(s)?.34:sans?.292:.306))
}
export function dot(c:Ctx,x:number,y:number,r:number,a=1){
  c.beginPath();c.arc(x,y,Math.max(.01,r),0,2*PI);c.fillStyle=color(a);c.fill()
}
export function wrap(c:Ctx,t:string,max:number,font:string){
  c.font=font
  if(c.measureText(t).width<=max)return [t]
  const out:string[]=[]
  let line=''
  for(const token of t.match(/[\u3400-\u9fff]\p{P}*|[^\s\u3400-\u9fff]+|\s+/gu)||[]){
    if(line&&c.measureText(line+token).width>max){out.push(line.trim());line=''}
    if(c.measureText(token).width>max){
      for(const char of token){
        if(line&&c.measureText(line+char).width>max){out.push(line);line=''}
        line+=char
      }
    }else line+=(line?token:token.trimStart())
  }
  if(line.trim())out.push(line.trim())
  return out.filter(Boolean)
}
export function glyph(c:Ctx,t:string,x:number,y:number,sz:number,id:string,slot=-1,index=-1,max=Infinity):Glyph{
  const italic=slot>=0&&!han(t)
  const font=face(sz,italic),lines=wrap(c,t,max,font)
  return {text:t,id,slot,index,x,y,w:Math.max(...lines.map(l=>measure(c,l,font)),1),h:sz*lines.length*1.08,
    alpha:1,size:sz,italic,lines}
}
export function lineLayout(c:Ctx,phrase:Phrase,line:string,W:number,H:number):Layout{
  const glyphs:Glyph[]=[],used=new Set<string>()
  let fs=pointSize(W,H)
  let lines:string[]=[]
  for(let i=0;i<30;i++){
    lines=wrap(c,line,W*.845,face(fs))
    if(lines.length*fs*1.28<H*.8)break
    fs*=.91
  }
  const candidates=phrase.slots.flatMap((opts,s)=>opts.map((text,i)=>({text,id:`w${s}-${i}`,s,i})))
  phrase.chunks.forEach((ch,j)=>{if(ch.text)candidates.push({text:ch.text.replace(/[。,.，]$/,''),id:`s${j}`,s:-1,i:-1})})
  candidates.sort((a,b)=>b.text.length-a.text.length)
  for(let r=0;r<lines.length;r++){
    const parts=[]
    let str=lines[r],j=0
    while(str){
      const match=candidates.find(m=>m.text&&str.toLowerCase().startsWith(m.text.toLowerCase())&&!used.has(m.id)&&
          (!/^[a-z]+$/i.test(m.text)||!/^[a-z]/i.test(str.slice(m.text.length))))
      const t=match?str.slice(0,match.text.length):str.match(/^(?:[A-Za-zÀ-ž'’-]+|\s+|呃+|然后(?:然后)+|.)/u)?.[0]||str[0]
      const g=glyph(c,t,0,H/2+(r-(lines.length-1)/2)*fs*1.32,fs,match?.id??`l${r}-${j}-${t}`,match?.s,match?.i)
      if(/^(?:um|uh|erm|呃+|然后(?:然后)+)$/i.test(t))g.alpha=.36
      parts.push(g);used.add(g.id)
      str=str.slice(t.length);j++
    }
    let x=(W-parts.reduce((sum,g)=>sum+g.w,0))*.5
    for(const g of parts){g.x=x+g.w*.5;x+=g.w;if(g.text.trim())glyphs.push(g)}
  }
  return {glyphs}
}
export function drawGlyph(c:Ctx,g:Glyph,strength=0,scale=1){
  const opacity=clamp(g.alpha+(strength>0?strength*.22:strength*g.alpha*.66))
  if(opacity<.001)return
  c.save()
  c.translate(g.x,g.y)
  if(scale!==1)c.scale(scale,scale)
  if(g.blur&&g.blur>.12)c.filter=`blur(${g.blur.toFixed(2)}px)`
  g.lines.forEach((l,i)=>label(c,l,0,(i-(g.lines.length-1)*.5)*g.size*1.08,g.size,opacity,g.italic))
  c.restore()
}
export function morph(from:Layout,to:Layout,t:number):Layout{
  if(t<=0)return from
  if(t>=1)return to
  const prev=new Map(from.glyphs.map(g=>[g.id,g])),next=new Map(to.glyphs.map(g=>[g.id,g]))
  const glyphs:Glyph[]=[]
  for(const id of new Set([...prev.keys(),...next.keys()])){
    const a=prev.get(id),b=next.get(id)
    if(a&&b){
      const g=t<.5?a:b
      glyphs.push({...g,...coord(a,b,t),alpha:lerp(a.alpha,b.alpha,t),w:lerp(a.w,b.w,t),h:lerp(a.h,b.h,t),size:lerp(a.size,b.size,t),blur:lerp(a.blur||0,b.blur||0,t)})
    }else if(a)glyphs.push({...a,y:a.y-15*t,alpha:a.alpha*(1-ease(t*2)),blur:t*5})
    else if(b)glyphs.push({...b,y:b.y+20*(1-t),alpha:b.alpha*ease(t*2-.85),blur:(1-t)*4})
  }
  return {glyphs}
}
export function fingerprint(c:Ctx,v:Vec,x:number,y:number,w:number,h:number,alpha=1){
  const bw=w/v.length
  c.fillStyle=color(alpha*.11);c.fillRect(x,y,w,1)
  for(let i=0;i<v.length;i++){
    const value=v[i]
    c.fillStyle=color(alpha*(.49+Math.abs(value)*4))
    c.fillRect(x+i*bw,y,Math.max(.62,bw*.62),-value*h*2.65)
  }
}
export function hits(c:Ctx,g:Glyph){
  if(g.slot>=0||tokenize(g.text).length<2)return [g]
  const font=face(g.size,g.italic),base=g.x-g.w/2
  let start=0
  return tokenize(g.text).map((word,i)=>{
    const offset=g.text.indexOf(word,start);start=offset+word.length
    const a=measure(c,g.text.slice(0,offset),font),b=measure(c,g.text.slice(0,start),font)
    return {...g,text:word,x:base+(a+b)/2,w:b-a,id:`${g.id}:${i}`}
  })
}
