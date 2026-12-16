import {pipeline, env} from '@huggingface/transformers'
import {writeFileSync} from 'node:fs'
import {pieces,translatedRate} from '../src/pieces.ts'
import {parsePhrase} from '../src/logic.ts'
import {lexicon} from '../src/words.ts'
import {tokenize, modelId, revision, dimensions} from '../src/model.ts'
const model=process.argv[2]
env.allowRemoteModels=!model
const extract=await pipeline('feature-extraction',model||modelId,{dtype:'q8',revision})
const terms=[...new Set([...lexicon,...[...pieces,translatedRate].flatMap(p=>[...parsePhrase(p.script).slots.flat(),...parsePhrase(p.script).chunks.flatMap(x=>x.text?[x.text]:[]),...tokenize(p.script),...tokenize(p.line),
  ...(p.line.match(/[\p{Script=Han}]/gu)??[]),
  ...parsePhrase(p.script).slots.flat().flatMap(tokenize)])])]
const vectors=new Float32Array(terms.length*dimensions)
// One phrase per inference, matching the browser. Dynamic quantization can be batch-sensitive.
for(let i=0;i<terms.length;i++){
  const out=await extract(terms[i],{pooling:'mean',normalize:true})
  if(out.data.length!==dimensions||Math.abs(Math.hypot(...out.data)-1)>.0001)throw Error(terms[i])
  vectors.set(out.data,i*dimensions)
}
writeFileSync('public/lexicon.f32',Buffer.from(vectors.buffer))
writeFileSync('src/terms.json',JSON.stringify(terms,null,1)+'\n')
console.log(terms.length+' entries, '+vectors.byteLength+' bytes')
