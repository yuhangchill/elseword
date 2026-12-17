import models from './syntax-model.json' with {type:'json'}
import {context,unpack} from './syntax.ts'
import {attachment,wordsOf} from './boundary.ts'
import type {Span} from './selection.ts'
import type {Query} from './understanding.ts'
const tables={en:unpack(models.en),zh:unpack(models.zh)}
export function resolve(q:Query):Span|undefined{
  const {id,start,end}=q.target
  const model=q.parts.some(p=>/\p{Script=Han}/u.test(p.text))?tables.zh:tables.en
  const tokens=q.parts.flatMap(p=>wordsOf(p.text,model.boundaries).map(t=>({...t,id:p.id})))
  const marked=tokens.map((t,i)=>t.id===id&&t.end>start&&t.start<end&&/[\p{L}\p{N}]/u.test(t.word)?i:-1).filter(i=>i>=0)
  if(!marked.length||marked.length>5)return
  const ts=context(tokens.map(t=>t.word),model.tags,model.zh)
  // Keep the entire comparison set. An internal head is not evidence
  // for moving the highlight to the next word outside a phrase.
  let strength=0,answer:Span|undefined
  for(const i of marked){
    const best=attachment(model,ts,tokens,i)
    if(!best||marked.includes(best.index)||best.strength<strength)continue
    const {id,start,end}=tokens[best.index]
    answer={id,start,end};strength=best.strength
  }
  return answer
}
