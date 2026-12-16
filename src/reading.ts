import type {Layout} from './ink.ts'
import {clamp} from './logic.ts'

export type Beat={id:string,begin:number,end:number}
export function scoreReading(layout:Layout){
  let t=0
  const beats=layout.glyphs.map(g=>{
    const punctuation=/^[.。，！？；:!?,]+$/.test(g.text)
    const duration=punctuation?.06:clamp(.12+g.runs.reduce((n,r)=>n+r.w/g.size,0)*.042,.16,2.7)
    const beat:Beat={id:g.id,begin:t,end:t+duration}
    t+=duration+(punctuation?0:g.slot>=0?.075:.035)
    return beat
  })
  return {beats,duration:Math.max(.12,t)}
}
// The reveal follows the ink's measured advance. Neither an already written
// baseline nor the contrast of a letter changes when the next reading arrives.
export function readIn(layout:Layout,score:ReturnType<typeof scoreReading>,elapsed:number):Layout{
  if(elapsed>=score.duration)return layout
  return {glyphs:layout.glyphs.flatMap((g,i)=>{
    const beat=score.beats[i]
    if(!beat||beat.id!==g.id||elapsed>=beat.end)return [g]
    if(elapsed<=beat.begin)return []
    const t=(elapsed-beat.begin)/(beat.end-beat.begin)
    return [{...g,reveal:t*t*(3-2*t)*.34+t*.66}]
  })}
}
