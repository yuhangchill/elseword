// A tiny, discriminative head ranker. A fixed table stores quantized weights.
// There are no document identifiers, example sentences or embeddings here.
export type Lexicon=Record<string,string>
type Packed={weights:string,unit:number}
export type Model=Packed&{tags:Lexicon,zh:boolean,boundaries?:Packed}
export type Token={word:string,tag:string,shape:string}
export type Syntax=ReturnType<typeof unpack>
export const tableSize=65536
export const radius=8
export const modifier=/^(?:amod|advmod|det|nummod|nmod|acl|compound)$/
export function hash(s:string){
  let h=2166136261
  for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)
  h=Math.imul(h^h>>>16,0x85ebca6b)
  return (h^h>>>13)>>>0
}
export const code=(s:string)=>hash(s).toString(36)
export function context(tokens:string[],tags:Lexicon,zh:boolean):Token[]{
  return tokens.map((word,i)=>{
    word=word.toLowerCase()
    const lookup=(k:string)=>tags[code(k)]
    const shape=/^\p{N}/u.test(word)?'number':!/\p{L}/u.test(word)?'punct':
      zh?word.length>1?'long':'short':/^[A-Z]/.test(tokens[i])&&i?'upper':'word'
    const fallback=shape==='punct'?'PUNCT':shape==='number'?'NUM':shape==='upper'?'PROPN':'NOUN'
    const tag=lookup(word)??(!zh&&word.length>4?lookup('-'+word.slice(-3)):undefined)??
      (word.length>1?lookup('-'+word.slice(zh?-1:-2)):undefined)??fallback
    return {word,tag,shape}
  })
}
// Every alternative competes against an explicit abstention (logit zero).
// Features use only word forms and train-set tag estimates, never gold tags.
export function candidates(ts:Token[],i:number){
  const t=(i:number)=>ts[i]?.tag??'_'
  const w=(i:number)=>ts[i]?.word??'_'
  const a=t(i),l=t(i-1),r=t(i+1),word=w(i)
  const base=['bias','a'+a,'s'+ts[i].shape,'l'+l+a,'r'+a+r,'lr'+l+r,'w'+word]
  const out:{index:number,items:number[]}[]=[]
  for(let j=Math.max(0,i-radius);j<=Math.min(ts.length-1,i+radius);j++){
    if(j===i||ts[j].shape==='punct')continue
    const b=t(j),dir=j<i?'<':'>',d=String(j-i),dist=Math.abs(j-i)
    const near=t(j+(j<i?1:-1)),outer=t(j+(j<i?-1:1))
    let punct='',between=''
    for(let z=Math.min(i,j)+1;z<Math.max(i,j);z++){
      if(t(z)==='PUNCT')punct='!'
      between+=t(z)[0]
    }
    const sig=a+dir+b
    const marker=/^(?:的|地|得|了|和|之|to|of|and|or|for|as|in|a|the)$/u.test(w(i+1))?w(i+1):'_'
    const items=[...base,'d'+d,'ad'+a+d,'bd'+b+d,'ab'+sig,'p'+punct+a+dir,
      'b'+b,'x'+ts[j].shape,'dn'+d+b+near,'do'+dir+b+outer,'da'+d+a+b,
      'y'+a+dir+near,'z'+dir+near+b,'w1'+word+dir+b,'w2'+a+dir+w(j),
      'L'+l+a+dir+b,'R'+a+r+dir+b,'D'+l+d+r,'m'+dir+between+b,
      'q'+(dist<5?sig+between:a+dir+'far'),
      'P'+marker+sig,'M'+marker+dir+b+near,'N'+marker+d+'-'+b,'I'+a+dir+t(i-2)+l,'O'+a+dir+r+t(i+2),
      'J'+b+dir+t(j-1)+t(j+1),'K'+sig+d+t(j+1),'a1'+a+ts[j].shape+dir,
      'T'+a+l+dir+b+outer,'U'+a+r+dir+b+outer].map(s=>hash(s)&(tableSize-1))
    out.push({index:j,items})
  }
  return out
}
function floats(model:Packed){
  return Float32Array.from(atob(model.weights),b=>((b.charCodeAt(0)<<24)>>24)*model.unit)
}
export function unpack(model:Model){
  return {weights:floats(model),tags:model.tags,zh:model.zh,
    boundaries:model.boundaries?floats(model.boundaries):undefined}
}
export function rank(ts:Token[],i:number,weights:Float32Array,from=i,to=i){
  let total=1,max=0,index=-1
  for(const row of candidates(ts,i)){
    if(row.index>=from&&row.index<=to)continue
    let dot=0
    for(const k of row.items)dot+=weights[k]
    const p=Math.exp(Math.min(30,dot))
    total+=p
    if(p>max){max=p;index=row.index}
  }
  return {index,score:max/total}
}
