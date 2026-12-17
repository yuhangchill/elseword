import {pipeline} from '@huggingface/transformers'
import {sampleRate as speechRate,maxSeconds} from './audio.ts'
import type {Spoken} from './audio.ts'
export const speechModel='Xenova/whisper-base'
export const speechRevision='64da57285918e20ea79ea5c88eed7197933abaa8'
export type Request={action:'load'}|{action:'transcribe',samples:Float32Array,language:Spoken}
export function transcriber(progress:(value:number)=>void,source=speechModel){
  const files=new Map<string,number>()
  return pipeline('automatic-speech-recognition',source,{
    dtype:'q8',device:source===speechModel?'wasm':'cpu',revision:speechRevision,
    progress_callback:(e:{status:string,file?:string,loaded?:number})=>{
      if(e.status!=='progress'||!e.file?.endsWith('.onnx'))return
      files.set(e.file,e.loaded??0)
      progress(Math.min(99,Math.floor([...files.values()].reduce((a,b)=>a+b,0)/76908389*100)))
    }
  })
}
export async function decode(recognizer:Awaited<ReturnType<typeof transcriber>>,samples:Float32Array,language:Spoken){
  if(samples.length<speechRate*.24||samples.length>speechRate*(maxSeconds+2))return ''
  let peak=0,squares=0
  for(const v of samples){if(!Number.isFinite(v))return '';peak=Math.max(peak,Math.abs(v));squares+=v*v}
  if(peak<.006||Math.sqrt(squares/samples.length)<.001)return ''
  const result=await recognizer(samples,{language,task:'transcribe',return_timestamps:false})
  return (Array.isArray(result)?result[0]:result)?.text.trim()??''
}
