import type {Syntax,Token} from './syntax.ts'
import {hash,rank} from './syntax.ts'
const tokenizer=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'word'}):null
export const boundarySize=131072
export type TokenSpan={word:string,start:number,end:number,confidence:number}
// A feature for common measure phrases. Its weight is learned, and it
// never forces a break in the text the writer actually placed.
const measure=/^[这這那每几幾一二两兩三四五六七八九十][个個片回件把辆輛位句卷排页頁间間颗顆台張张段次条條首封杯场場类類家座種种只朵幅陣阵棵盞盏本支双雙扇面层層篇艘块塊]$/u
const han=/\p{Script=Han}/u
export function cuts(text:string){
  if(!tokenizer)return []
  const positions=new Set(Array.from(tokenizer.segment(text),t=>t.index))
  const chars=Array.from(text)
  let start=0
  return chars.map((ch,i)=>{
    const k=start
    start+=ch.length
    const base=positions.has(k)
    if(!i||!han.test(ch)||!han.test(chars[i-1]))return {k,base}
    const a=chars[i-2]??' ',b=chars[i-1],c=ch,d=chars[i+1]??' '
    const prior=positions.has(k-b.length)?'1':'0'
    const next=positions.has(start)?'1':'0'
    const p=base?'1':'0'
    const features=['p'+p,'t'+prior+p+next,'a'+a,'b'+b,'c'+c,'d'+d,'ab'+a+b,'bc'+b+c,'cd'+c+d,
      'x'+a+c,'y'+b+d,'L'+b+p,'R'+c+p,'o'+b+next,'i'+prior+c].map(x=>hash(x)&(boundarySize-1))
    if(measure.test(b+c))features.push(hash('measure')&(boundarySize-1))
    return {k,base,features}
  })
}
export function wordsOf(text:string,weights?:Float32Array):TokenSpan[]{
  if(!tokenizer)return []
  if(!weights||!han.test(text))return Array.from(tokenizer.segment(text)).filter(s=>s.segment.trim())
    .map(({segment:word,index:start})=>({word,start,end:start+word.length,confidence:1}))
  const pieces:TokenSpan[]=[]
  let start=0,left=1,inside=1
  function push(end:number,right:number){
    const word=text.slice(start,end)
    if(word.trim())pieces.push({word,start,end,confidence:Math.min(left,inside,right)})
    start=end;left=right;inside=1
  }
  for(const {k,base,features} of cuts(text)){
    if(!k)continue
    if(!features){
      if(base)push(k,1)
      continue
    }
    let score=0
    for(const ix of features)score+=weights[ix]
    const conf=1/(1+Math.exp(-score))
    if(conf>=.5)push(k,conf)
    else inside=Math.min(inside,1-conf)
  }
  push(text.length,1)
  return pieces
}

// Both ends must land on plausible words. This product is a ranking
// heuristic for abstention, not an estimate of joint probability.
export function attachment(model:Syntax,ts:Token[],words:TokenSpan[],i:number){
  const {index,score}=rank(ts,i,model.weights)
  if(index<0)return
  const strength=score*words[i].confidence*words[index].confidence
  if(strength<(model.zh?.70:.75))return
  return {index,strength}
}
