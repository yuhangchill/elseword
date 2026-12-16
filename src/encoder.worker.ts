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
self.onmessage=async(e:MessageEvent<string[]>)=>{
  try{
    const encoder=await(loading??=load())
    for(const word of e.data){
      const vector=await encoder(word,{pooling:'mean',normalize:true})
      postMessage({word,vector:vector.data})
    }
    postMessage({done:true})
  }catch{loading=undefined;postMessage({error:true})}
}
