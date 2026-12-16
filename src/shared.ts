// Compress a common frame only if all readings still have a non-empty, meaningful
// core. Compare whole words in alphabetic scripts. Keep Chinese measure words intact.
const chinese=/\p{Script=Han}/u
function boundaries(text:string){
  return Array.from(text.matchAll(/[\p{Script=Han}]|[\p{L}\p{M}\p{N}’'-]+|\s+|./gu),m=>m[0])
}
export function sharedFrame(values:string[]){
  const parts=values.map(boundaries)
  const min=Math.min(...parts.map(p=>p.length))
  const same=(i:number)=>parts.every(p=>p.at(i)===parts[0].at(i))
  let head=0,tail=0
  while(head<min&&same(head))head++
  while(tail<min&&same(-tail-1))tail++
  const words=parts[0]
  const joined=(from:number,to:number)=>words.slice(from,to).join('')
  if(head&&chinese.test(joined(0,head))){
    if(/[我你他她它]$/.test(joined(0,head))&&parts.some(p=>p[head]==='的'))head--
    if(/[一两二三四几]$/.test(joined(0,head)))head--
    if(head===1&&!/^[是很或要想如在让有把从被向等去给比更再也又]$/.test(words[0]))head=0
  }
  if(tail&&chinese.test(joined(-tail,words.length))){
    // A shared final character may belong to two unrelated compound words.
    if(tail===1&&!/^[了的着过吗呢吧呀]$/.test(words.at(-1)!))tail=0
  }
  const core=(start:number,end:number)=>parts.map(p=>p.slice(start,p.length-end).join(''))
  const valid=(s:string[])=>s.every(x=>x.trim()&&/[\p{L}\p{N}]/u.test(x)&&!/^[的得地]$/.test(x.trim()))
  if(head&&tail&&!valid(core(head,tail))&&/^(the|a|an)$/i.test(joined(0,head).trim()))return {prefix:'',suffix:'',choices:values}
  if(!valid(core(head,tail))){
    if(valid(core(head,0)))tail=0
    else if(valid(core(0,tail)))head=0
    else {head=0;tail=0}
  }
  // A restart with a single inserted modifier needs the original noun on
  // both rows. Never leave an empty row or a lone article in its place.
  const body=core(head,tail)
  if(body.some(s=>/^(the|a|an)$/i.test(s.trim())))return {prefix:'',suffix:'',choices:values}
  let prefix=joined(0,head),suffix=joined(words.length-tail,words.length)
  if(prefix&&body.every(v=>v.startsWith(' ')))prefix+=' '
  if(suffix&&body.every(v=>v.endsWith(' ')))suffix=' '+suffix
  return {prefix,suffix,choices:body.map(v=>v.trim())}
}
export function compactScript(script:string){
  return script.replace(/\[([^\[\]]+)\]/gu,(match,options:string)=>{
    const values=options.split(/[|｜]/).map(w=>w.trim())
    if(values.length<2||values.some(v=>!v))return match
    const {prefix,suffix,choices}=sharedFrame(values)
    return prefix+'['+choices.join('|')+']'+suffix
  })
}
