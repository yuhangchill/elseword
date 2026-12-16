import {lexicon} from './words.ts'
import {dimensions} from './model.ts'
import {combine} from './logic.ts'
import terms from './terms.json' with {type:'json'}
import type {Vec} from './logic.ts'
export function centered(v:Vec,mean:Vec){
  return combine([v.map((x,i)=>x-mean[i])],[1])
}
export function indexEmbeddings(vectors:Float32Array,bank:Map<string,Vec>){
  if(vectors.length!==terms.length*dimensions)throw Error('Index size mismatch')
  terms.forEach((k,i)=>bank.set(k,vectors.subarray(i*dimensions,(i+1)*dimensions)))
  const mean=new Float32Array(dimensions)
  for(const word of lexicon){
    const v=bank.get(word)!
    for(let d=0;d<dimensions;d++)mean[d]+=v[d]/lexicon.length
  }
  bank.forEach((v,w)=>bank.set(w,centered(v,mean)))
  return mean
}
