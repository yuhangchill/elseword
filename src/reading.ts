import type {Layout} from './ink.ts'
import {ease,han} from './ink.ts'
import {clamp,lerp} from './logic.ts'

export type Beat={id:string,begin:number,end:number,settle:number}
export function scoreReading(layout:Layout){
  let t=0
  const beats=layout.glyphs.map((g,i)=>{
    const units=han(g.text)?[...g.text].length:g.text.trim().split(/\s+/).length*2.35
    const punctuation=g.text.match(/[.?!。！？：，,]/g)?.length??0
    const duration=clamp(.24+units*.074+punctuation*.079,.38,2.86)
    const beat:Beat={id:g.id,begin:t,end:t+duration,settle:t+duration}
    t+=duration+(g.slot>=0?.26:.18)
    if(g.slot>=0&&i<layout.glyphs.length-1)beat.settle=t+.34
    return beat
  })
  return {beats,duration:Math.max(.4,t+.12)}
}

// The sentence gets as far as a specific constituent. Its first reading then makes room
// for a second one. All motion is bounded by the final glyph positions.
export function readIn(layout:Layout,score:ReturnType<typeof scoreReading>,elapsed:number):Layout{
  if(elapsed>=score.duration)return layout
  const glyphs=layout.glyphs.map((g,i)=>{
    const beat=score.beats[i]
    if(!beat||beat.id!==g.id)return g
    const arrival=clamp((elapsed-beat.begin)/(beat.end-beat.begin))
    const family=layout.glyphs.filter(x=>x.slot===g.slot)
    const first=g.slot>=0&&g.index===0&&family.length>1
    const center=(family[0].y+(family[1]?.y??family[0].y))/2
    const release=first?ease((elapsed-beat.end+.03)/Math.max(.01,beat.settle-beat.end+.03)):1
    const y=first?lerp(center,g.y,release):g.y+(1-ease(arrival))*Math.min(12,g.size*.5)
    const short=g.text.length<5
    return {...g,y,alpha:g.alpha*ease(arrival*(short?1:3.5)),reveal:short?1:arrival,blur:(1-ease(arrival*2.33))*1.16}
  })
  return {glyphs}
}
