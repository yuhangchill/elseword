import {cleanBreaths} from './breaths.ts'
import {suggestRepair} from './revision.ts'
import type {Span} from './selection.ts'
import type {Placed} from './plane.ts'
import {parsePhrase,reading} from './logic.ts'
import {compactScript} from './shared.ts'
export type Plan={script:string,first:string,choices:string[],start:number}
export function unpackPlan(script:string):Plan|undefined{
  try{
    const {slots}=parsePhrase(script)
    const start=script.indexOf('[')
    if(slots.length!==1||start<=0||!script.slice(0,start).trim())return
    return {script,first:reading(script,[0]),choices:slots[0],start}
  }catch{return}
}
const english=/\b(?:or (?:rather|more precisely|more accurately)|more precisely)\b/i
const chinese=/(?:或者[说說]|更(?:准[确確]|準確|恰[当當]|具[体體]|[确確]切)(?:地|的)?(?:来|來)?[说說]|[换換]句[话話][说說]|不[对對][，,]?\s*(?:[应應][该該][说說])?)/
const bracket=/[「『“‘"[\]|]/
export function relevant(raw:string){
  return english.test(raw)||chinese.test(raw)||/[,，。.!?！？]\s*(?:我|她|他|I |We |He |She |They |You )/iu.test(raw)
}
// This fast path is independent of inference, so a late worker can never
// rewrite an earlier mark. Ambiguous suggestions remain in the Text copy.
export function automatic(raw:string,trim=true):Plan|undefined{
  if(raw.length>900||!relevant(raw))return
  const text=trim?cleanBreaths(raw):raw.trim()
  if(bracket.test(text))return
  const p=suggestRepair(text,false)
  if(!p)return
  if(p.kind==='parallel'){
    if(p.choices.length<3)return
  }else if(!(english.test(p.cue)||chinese.test(p.cue)))return
  if(p.choices.some(v=>!/[\p{L}\p{N}]/u.test(v)))return
  const plan=unpackPlan(compactScript(p.script))
  if(!plan)return
  const prefix=plan.script.slice(0,plan.start).trim()
  if(/^(?:I|You|We|He|She|It|They|我|他|她|你)$/iu.test(prefix))return
  return plan
}
export type Query={key:string,parts:{id:string,text:string}[],target:Span}
export function queries(nodes:Placed[]){
  const requests:Query[]=[]
  const seen=new Set<string>()
  for(const [i,n] of nodes.entries()){
    if(n.slot<0)continue
    if(n.within&&n.parent){
      const parent=nodes.find(p=>p.id===n.parent)
      const key=n.parent+'@'+n.within[0]
      if(!parent||seen.has(key))continue
      const part={id:parent.id,text:parent.text}
      requests.push({key,parts:[part],target:{id:parent.id,start:n.within[0],end:n.within[1]}})
      seen.add(key)
    }else if(n.index===0&&nodes.some(v=>v!==n&&!v.within&&v.slot===n.slot)){
      const before=nodes[i-1]
      const after=nodes.slice(i+1).find(a=>a.slot!==n.slot)
      const parts=[before?.slot===-1?before:null,n,after?.slot===-1?after:null]
        .flatMap(p=>p?[{id:p.id,text:p.text}]:[])
      requests.push({key:'slot/'+n.slot,parts,target:{id:n.id,start:0,end:n.text.length}})
    }
  }
  return requests
}
