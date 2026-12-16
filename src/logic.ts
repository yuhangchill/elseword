export type Chunk = { text:string; slot?:never } | {slot:number; text?:never}
export type Phrase = {chunks:Chunk[], slots:string[][]}
export type Vec = Float32Array
export type XY = {x:number, y:number}
export const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
export const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
export const mid=(n:number)=>Math.floor((n-1)/2)
export const equal=(n:number)=>Array(n).fill(1/n) as number[]
export const unit=(n:number,i:number)=>Array.from({length:n},(_,k)=>+(k===i))

// Only remove narrow, recognizable patterns. The original always remains available.
export function cleanBreaths(input:string){
  const quotations:string[]=[]
  return input.replace(/「[^」]*」|“[^”]*”|‘[^’]*’|"[^"]*"/gu,s=>{
      quotations.push(s)
      return '\uE000'+(quotations.length-1)+'\uE001'
    })
    .replace(/(^|[\s，。！？、,!?；：…]|(?<=[\u3400-\u9fff]))(?:然后[\s，、,。…]*){2,}/gu, '$1')
    .replace(/(?:[呃嗯][\s，、,…]*){2,}/gu,'')
    .replace(/(^|[\s，、,；。！？：…])(?:额[\s，、,…]*){2,}(?=$|[\s，、,…]|(?<=[\s，、,…]))/gu,'$1')
    .replace(/(^|[\s，、,；。！？：…])呃(?:[\s，、,…]+|$)/gu,'$1')
    .replace(/(^|,\s*|\s)(?:(?:u+h+|u+m+|e+rm+|u+hm+)\b[\s,…]*)+/gi,(_,a:string)=>a?' ':'')
    .replace(/(^|\s)(?:and\s+then[,\s]+){2,}/gi,'$1')
    .replace(/[ \t]{2,}/g,' ').replace(/\s+([，、。！？.,!?])/g,'$1').trim()
    .replace(/\uE000(\d+)\uE001/gu,(s,i)=>quotations[Number(i)]??s)
}
export function parsePhrase(input:string):Phrase{
  if(input.length>900)throw Error('length')
  const slots:string[][]=[],chunks:Chunk[]=[]
  let end=0
  const put=(s:string)=>{
    if(/[\[\]]/.test(s))throw Error('syntax')
    if(s.trim())chunks.push({text:s.trim()})
  }
  for(const m of input.trim().matchAll(/\[([^\[\]]*)\]/gu)){
    put(input.trim().slice(end,m.index))
    const words=m[1].split(/[|｜]/).map(w=>w.trim())
    if(words.length<2||words.length>5||words.some(w=>!w||w.length>180))throw Error('options')
    if(new Set(words).size!==words.length)throw Error('duplicate')
    chunks.push({slot:slots.length});slots.push(words);end=m.index!+m[0].length
  }
  put(input.trim().slice(end))
  if(!slots.length)throw Error('missing')
  if(slots.length>3)throw Error('groups')
  return {chunks,slots}
}
export function replaceWord(script:string,slot:number,n:number,word:string){
  let i=-1
  return script.replace(/\[([^\[\]]+)\]/g,(match,body)=>{
    if(++i!==slot)return match
    const words=body.split(/[|｜]/).map((w:string)=>w.trim())
    if(words.includes(word))return match
    if(n<0&&words.length<5)words.push(word)
    else if(n>=0)words[n]=word
    return '['+words.join('|')+']'
  })
}
export function reading(script:string,focus:number[]){
  let k=0
  return script.replace(/\[([^\[\]]+)\]/g,(_,s:string)=>s.split(/[|｜]/)[focus[k++]??0]?.trim()??'')
}
export function flatten(script:string){
  return script.replace(/\[([^\[\]]+)\]/gu,(_,s:string)=>s.trim().split(/[|｜]/).map(w=>w.trim()).join(/[\u3400-\u9fff]/u.test(s)?'、':', '))
}
export function splitPhrase(s:string){
  const words=s.split(/\s*(?:[，、,；;|｜\/]|—+|或者说|或者|还是|抑或|或是|\bor\b|\band\b)\s*/i).map(w=>w.trim()).filter(Boolean)
  return words.length>1&&words.length<=5?'['+words.join('|')+']':'['+s.trim()+'|]'
}
export function combine(vs:Vec[],weights:number[]){
  const result=new Float32Array(vs[0].length)
  vs.forEach((v,k)=>{for(let d=0;d<v.length;d++)result[d]+=v[d]*weights[k]})
  const norm=Math.hypot(...result)||1
  return result.map(x=>x/norm)
}
export function dot(a:Vec,b:Vec){
  let d=0
  for(let i=0;i<a.length;i++)d+=a[i]*b[i]
  return d
}
export function closest(query:Vec,bank:Map<string,Vec>,keys:string[],skip:string[]){
  const excluded=new Set(skip.map(s=>s.toLowerCase()))
  return [...new Set(keys)].filter(k=>!excluded.has(k.toLowerCase())&&bank.has(k))
    .map(word=>({word,score:dot(query,bank.get(word)!)})).sort((a,b)=>b.score-a.score)
}
export function blendPoint(points:XY[],weights:number[]){
  return points.reduce((p,v,i)=>({x:p.x+v.x*weights[i],y:p.y+v.y*weights[i]}),{x:0,y:0})
}
