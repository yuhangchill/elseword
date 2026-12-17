export type Span={start:number,end:number}
export type Erasure=Span&{born:number,characters:string[]}
const patterns=[
  /(^|[\s，。！？、,!?；：…]|(?<=\p{Script=Han}))(?:然[后後][\s，、,。…]*){2,}/gu,
  /()(?:[呃嗯][\s，、,…]*){2,}/gu,
  /(^|[\s，、,；。！？：…])(?:额[\s，、,…]*){2,}(?=$|[\s，、,…]|(?<=[\s，、,…]))/gu,
  /(^|[\s，、,；。！？：…])呃(?:[\s，、,…]+|$)/gu,
  /(^|\s|(?=,\s*))(?:,\s*)?(?:(?:u+h+|u+m+|e+rm+|u+hm+)(?=$|[\s,….!?])[\s,…]*)+/giu,
  /(^|\s)(?:and\s+then(?:[,\s]+|$)){2,}/giu,
  /((?:^|\s)(the|an|and|of|to)\b)(?:[ \t]+\2\b)+/gu
]
const quoted=/`[^`]*(?:`|$)|「[^」]*(?:」|$)|『[^』]*(?:』|$)|“[^”]*(?:”|$)|‘[^’]*(?:’|$)|"[^"]*(?:"|$)|(?<!\p{L})'[^']*(?:'|$)/gu
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('en',{granularity:'grapheme'}):null
// Offsets always refer to the original input. A partly typed quote remains
// protected. A final 'um' might still become 'umbrella' on the next key.
export function breathSpans(input:string,final=true):Span[]{
  const masked=input.replace(quoted,v=>'·'.repeat(v.length))
  const list:Span[]=[]
  for(const pattern of patterns){
    for(const m of masked.matchAll(pattern)){
      const start=m.index!+m[1].length
      const end=m.index!+m[0].length
      if(!final&&end===input.length&&/[a-z]$/iu.test(m[0]))continue
      const chunk=masked.slice(start,end)
      // Leave acknowledgements, acronyms and mentions of the words themselves.
      if(/^[嗯]+[，、…\s]*$/u.test(chunk)&&!/[^\s。，、.!！？?]/u.test(masked.slice(0,start)+masked.slice(end)))continue
      if(/(?:^|[,\s])(?:UM|UH|ERM|UHM)(?=$|[,\s…])/u.test(chunk))continue
      if(/(?:^|\s)(?:word|syllable|spell|spelled|spelling|called|sound of)\s*$/iu.test(masked.slice(0,start)))continue
      if(/^(?:[呃嗯额]|然[后後])/u.test(chunk)&&(
        /(?:发出|發出|一声|一聲|学着|學著|模仿|写下|寫下|听见|聽見|把|那个词|那個詞)$/u.test(masked.slice(0,start))||
        /^(?:这个词|這個詞|两个字|兩個字|写了|寫了|怎么写|怎麼寫)/u.test(masked.slice(end))))continue
      if(/^[呃嗯]/u.test(chunk)){
        if(/^[的地了着著声聲叫道应應答]/u.test(masked.slice(end)))continue
        if(/^嗯+$/u.test(chunk)&&start&&/\p{Script=Han}/u.test(masked[start-1]))continue
      }
      if(!final&&end===input.length&&/^(?:[呃嗯]|然[后後])/u.test(chunk)&&/\p{L}$/u.test(chunk)&&start&&/\p{Script=Han}/u.test(masked[start-1]))continue
      list.push({start,end})
    }
  }
  const result:Span[]=[]
  for(const item of list.sort((a,b)=>a.start-b.start||b.end-a.end)){
    const prev=result.at(-1)
    if(prev&&item.start<=prev.end)prev.end=Math.max(prev.end,item.end)
    else result.push(item)
  }
  return result
}
function join(a:string,b:string){
  return a&&/[\p{Script=Latin}\p{N},]$/u.test(a)&&/^[\p{Script=Latin}\p{N}]/u.test(b)?' ':''
}
function normalize(input:string){
  return input.replace(/[ \t]{2,}/g,' ').replace(/\s+([，、。！？.,!?])/g,'$1').trim()
}
export function cleanBreaths(input:string){
  let text='',prev=0
  for(const {start,end} of breathSpans(input)){
    text+=input.slice(prev,start)
    text+=join(text,input.slice(end))
    prev=end
  }
  const kept=normalize(text+input.slice(prev))
  return prev&&/^[。…，、.,!?！？\s]*$/u.test(kept)?'':kept
}
export function erasures(raw:string,old:Erasure[],now:number){
  const result:Erasure[]=[]
  const prior=new Map(old.map(e=>[e.start,e]))
  for(const span of breathSpans(raw,false)){
    const {end}=span
    let {start}=span
    // A second pause may extend a match long after the first one vanished.
    // Keep the first clock. Only newly appended characters can be revealed.
    while(start<end){
      const prev=prior.get(start)
      const unchanged=prev&&prev.end<=end&&raw.slice(start,prev.end).trimEnd()===prev.characters.join('')
      if(unchanged&&(prev.end===end||now-prev.born>=260)){
        result.push(prev)
        start=prev.end
        continue
      }
      const text=raw.slice(start,end).trimEnd()
      const characters=segmenter?Array.from(segmenter.segment(text),x=>x.segment):Array.from(text)
      result.push({start,end,characters,born:unchanged?prev.born:now})
      break
    }
  }
  return result
}
export type Proof={text:string,dim:Span[],next:number}
// Only complete graphemes disappear, right to left. An idle field needs
// one wake-up per disappearing character, no permanent animation loop.
export function proofAt(raw:string,queue:Erasure[],now:number):Proof{
  let text='',prev=0,next=Infinity
  const dim:Span[]=[]
  for(const [index,e] of queue.entries()){
    text+=raw.slice(prev,e.start)
    const count=e.characters.length
    const step=Math.min(92,390/Math.max(1,count))
    const gone=Math.min(count,Math.max(0,Math.floor((now-e.born-260)/step+1e-8)))
    if(gone<count){
      const visible=gone?e.characters.slice(0,count-gone).join(''):raw.slice(e.start,e.end)
      if(index&&queue[index-1].end===e.start)text+=join(text,visible)
      const start=text.length
      text+=visible
      dim.push({start,end:text.length})
      next=Math.min(next,e.born+260+(gone+1)*step)
    }
    if(e.end!==queue[index+1]?.start)text+=join(text,raw.slice(e.end))
    prev=e.end
  }
  return {text:text+raw.slice(prev),dim,next}
}
