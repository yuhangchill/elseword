// Node 24. Supply a directory of UD 2.18 CoNLL-U files. See SYNTAX.md.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {code,tableSize,candidates,modifier,unpack,rank,context} from '../src/syntax.ts'
import {attachment,wordsOf,cuts,boundarySize} from '../src/boundary.ts'
const dir=process.argv[2]
if(!dir)throw Error('Pass the path to the treebanks')
const digests={
  en_ewt:['d68e06122a702464c613076523d56740f047e5bbe89dd90ec32737e04d952143','39239e0a60db3ae68f4b7036189f11b6692741d10ff8240dd91f74f2760d90f8','fa024f43dc5da3c5ac02563bc9bd0e974f46cbb1560823976a8f342a37dc494a'],
  zh_gsdsimp:['956636fe612a1166e8b19e7413fee2e73d68231aca2f0455be2c616b947d629d','d03f1eeb93b16071bfbbe6c76b971554be87c9a2307b3f3a820dd7c07f73fb63','3af8046a6f32477b4d5cf3dd06bbf38682a380fe77aade3f68de97e51ab94900']
}
function read(key,part){
  const file=join(dir,`${key}-ud-${part}.conllu`)
  const raw=readFileSync(file,'utf8')
  if(createHash('sha256').update(raw).digest('hex')!==digests[key][['train','dev','test'].indexOf(part)])throw Error(file)
  return raw.trim().split(/\n\n+/).map(block=>{
    const text=block.split('\n').find(l=>l.startsWith('# text = '))?.slice(9)
    if(!text)throw Error('Missing sentence')
    let cursor=0
    const words=block.split('\n').filter(l=>/^\d+\t/.test(l)).map(l=>{
      const a=l.split('\t')
      const start=text.indexOf(a[1],cursor)
      if(start<0||text.slice(cursor,start).trim())throw Error('Cannot align '+key+' '+part)
      cursor=start+a[1].length
      return {word:a[1],tag:a[3],head:Number(a[6])-1,dep:a[7].split(':')[0],start,end:cursor}
    })
    if(text.slice(cursor).trim())throw Error('Trailing text')
    return {text,words}
  })
}
function quantize(weights){
  let peak=0
  for(const w of weights)peak=Math.max(peak,Math.abs(w))
  const unit=peak/127
  return {unit,weights:Buffer.from(Int8Array.from(weights,w=>Math.round(w/unit))).toString('base64')}
}
function shuffle(xs){
  let seed=127
  return ()=>{
    for(let i=xs.length-1;i>0;i--){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const j=Math.floor(seed/4294967296*(i+1))
      ;[xs[i],xs[j]]=[xs[j],xs[i]]
    }
  }
}
function trainBoundaries(data){
  const xs=[]
  for(const {text,words} of data){
    const starts=new Set(words.map(t=>t.start))
    for(const {k,features} of cuts(text)){
      if(features)xs.push({x:features,y:+starts.has(k)})
    }
  }
  const w=new Float32Array(boundarySize),g2=new Float32Array(boundarySize)
  const mix=shuffle(xs)
  for(let pass=0;pass<5;pass++){
    mix()
    for(const {x,y} of xs){
      let score=0
      for(const i of x)score+=w[i]
      const g=y-1/(1+Math.exp(-score))
      for(const i of x){
        g2[i]+=g*g
        w[i]+=.24*g/Math.sqrt(g2[i]+.1)
      }
    }
  }
  return quantize(w)
}
function tagTable(sentences,zh){
  const counts=new Map()
  const note=(key,tag)=>{
    const x=counts.get(key)??new Map()
    x.set(tag,(x.get(tag)??0)+1);counts.set(key,x)
  }
  for(const s of sentences)for(const m of s){
    const w=m.word.toLowerCase()
    if(!/^\p{L}+$/u.test(w))continue
    note(w,m.tag)
  }
  // Count word types for suffixes. Frequent closed-class tokens otherwise
  // swamp the estimates for a new word with the same final letters.
  for(const [word,tags] of Array.from(counts)){
    const [t]=[...tags].sort((a,b)=>b[1]-a[1])[0]
    if(!zh&&word.length>4)note('-'+word.slice(-3),t)
    if(word.length>1)note('-'+word.slice(zh?-1:-2),t)
  }
  const table={}
  for(const [key,tags] of counts){
    const [t,n]=[...tags].sort((a,b)=>b[1]-a[1])[0]
    const total=[...tags.values()].reduce((a,b)=>a+b,0)
    if(key.startsWith('-')?n>=5&&n/total>.57:n>=2)table[code(key)]=t
  }
  return table
}
function train(sentences,zh){
  const data=sentences.map(s=>s.words)
  const boundaries=zh?trainBoundaries(sentences):undefined
  const tags=tagTable(data,zh),weights=new Float32Array(tableSize),g2=new Float32Array(tableSize)
  const xs=[]
  for(const s of data){
    const tokens=context(s.map(m=>m.word),tags,zh)
    for(const [i,t] of tokens.entries()){
      if(t.shape==='punct')continue
      const options=candidates(tokens,i)
      const head=modifier.test(s[i].dep)?s[i].head:-1
      if(!options.length)continue
      xs.push({n:options.length,w:options[0].items.length,
        a:new Uint16Array(options.flatMap(o=>o.items)),y:options.findIndex(o=>o.index===head)})
    }
  }
  const mix=shuffle(xs)
  const probs=new Float64Array(24),grad=new Float32Array(tableSize)
  for(let pass=0;pass<5;pass++){
    mix()
    for(const {a,n,w,y} of xs){
      let total=1
      for(let i=0;i<n;i++){
        let v=0
        for(let k=i*w;k<(i+1)*w;k++)v+=weights[a[k]]
        total+=probs[i]=Math.exp(Math.min(v,30))
      }
      for(let i=0;i<n;i++){
        const g=Number(i===y)-probs[i]/total
        for(let k=i*w;k<(i+1)*w;k++)grad[a[k]]+=g
      }
      for(const k of a){
        const g=grad[k]
        if(!g)continue
        g2[k]+=g*g
        weights[k]+= .085*g/Math.sqrt(g2[k]+.1)
        grad[k]=0
      }
    }
  }
  return {tags,zh,...quantize(weights),boundaries}
}
// Evaluate the same acceptance rule used in the worker. The second pass
// starts from the original sentence. Both character ranges must match.
function onText(key,part,set,model){
  const span=r=>r.start+'-'+r.end
  let words=0,total=0,issued=0,correct=0,matched=0,rawCount=0,referenceCount=0
  for(const {text,words:gold} of set){
    const target=new Map()
    const reference=new Set(gold.map(span))
    const tokens=wordsOf(text,model.boundaries)
    const ts=context(tokens.map(t=>t.word),model.tags,model.zh)
    for(const t of gold){
      if(!/[\p{L}\p{N}]/u.test(t.word))continue
      words++
      if(!modifier.test(t.dep))continue
      total++
      target.set(span(t),span(gold[t.head]))
    }
    referenceCount+=gold.length
    rawCount+=tokens.length
    for(const [i,t] of ts.entries()){
      if(reference.has(span(tokens[i])))matched++
      if(t.shape==='punct')continue
      const best=attachment(model,ts,tokens,i)
      if(!best)continue
      issued++
      if(target.get(span(tokens[i]))===span(tokens[best.index]))correct++
    }
  }
  console.log(key,part,'raw',JSON.stringify({sentences:set.length,words,total,issued,correct,
    precision:correct/issued,recall:correct/total,tokenF1:2*matched/(rawCount+referenceCount)}))
}
function report(key,part,m){
  const set=read(key,part)
  onText(key,part,set,m)
  const stats=[.35,.5,.65,.70,.75,.85].map(min=>({min,calls:0,correct:0,adj:0,adjOk:0}))
  let words=0,total=0,adj=0,top=0,baseline=0
  for(const {words:s} of set){
    const ts=context(s.map(v=>v.word),m.tags,m.zh)
    for(const [i,t] of ts.entries()){
      if(!/[\p{L}\p{N}]/u.test(t.word))continue
      const target=modifier.test(s[i].dep)
      const adjective=s[i].dep==='amod'
      const {score,index}=t.shape==='punct'?{score:0,index:-1}:rank(ts,i,m.weights)
      const good=target&&index===s[i].head&&index>=0
      words++;total+=+target;adj+=+adjective;top+=+good;baseline+=+(target&&s[i].head===i+1)
      for(const row of stats)if(score>=row.min){
        row.calls++;row.correct+=+good;row.adj+=+adjective;row.adjOk+=+(adjective&&good)
      }
    }
  }
  console.log(key,part,JSON.stringify({words,total,adj,top,baseline,stats}))
}
const out={}
for(const [key,name] of [['en_ewt','en'],['zh_gsdsimp','zh']]){
  out[name]=process.argv.includes('--evaluate')?JSON.parse(readFileSync('src/syntax-model.json','utf8'))[name]:train(read(key,'train'),name==='zh')
  const m=unpack(out[name])
  console.log(key,Object.keys(m.tags).length,'tag estimates')
  report(key,'dev',m)
  if(process.argv.includes('--evaluate'))report(key,'test',m)
}
if(!process.argv.includes('--evaluate'))writeFileSync('src/syntax-model.json',JSON.stringify(out)+'\n')
