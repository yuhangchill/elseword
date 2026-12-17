import {transcriber,decode} from './speech.ts'
import type {Request} from './speech.ts'
import {env,pipeline} from '@huggingface/transformers'
import {modelId,revision} from './model.ts'
env.allowLocalModels=false
env.useBrowserCache=true
if(env.backends.onnx.wasm)env.backends.onnx.wasm.numThreads=1
const load=()=>pipeline('feature-extraction',modelId,{
  dtype:'q8',device:'wasm',revision,
  progress_callback:(step:{status:string,progress?:number,file?:string})=>{
    if(step.status==='progress'&&step.file?.endsWith('.onnx'))postMessage({progress:Math.floor(step.progress||0)})
  }
})
let loading:ReturnType<typeof load>|undefined
// The speech controller spawns its own instance. Starting semantic search
// never downloads the speech weights and recording never loads MiniLM.
let speech:ReturnType<typeof transcriber>|undefined
self.onmessage=async(e:MessageEvent<string[]|Request>)=>{
  try{
    if(!Array.isArray(e.data)){
      const recognizer=await(speech??=transcriber(value=>postMessage({progress:value})))
      if(e.data.action==='load')postMessage({loaded:true})
      else postMessage({text:await decode(recognizer,e.data.samples,e.data.language)})
      return
    }
    const encoder=await(loading??=load())
    for(const word of e.data){
      const vector=await encoder(word,{pooling:'mean',normalize:true})
      postMessage({word,vector:vector.data})
    }
    postMessage({done:true})
  }catch{loading=undefined;postMessage({error:true})}
}
