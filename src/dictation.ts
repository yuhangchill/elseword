import {el,get,set,toast} from './ui.ts'
import type {Stage} from './stage.ts'
import {sampleRate,maxSeconds} from './audio.ts'
import type {Spoken} from './audio.ts'
import type {Tr} from './studio.ts'

type Phase='idle'|'loading'|'ready'|'permission'|'listening'|'decoding'
const microphone=()=>navigator.mediaDevices.getUserMedia({audio:{channelCount:1},video:false})
// Decode locally, mix to mono and resample in Web Audio. The Worker only
// sees 16 kHz floats. Neither a Blob nor samples enter draft storage.
export async function samplesOf(input:Blob){
  const c=new OfflineAudioContext(1,1,sampleRate)
  const buf=await c.decodeAudioData(await input.arrayBuffer())
  const n=Math.min(buf.length,(maxSeconds+1)*sampleRate)
  const mono=new Float32Array(n)
  for(let i=0;i<buf.numberOfChannels;i++){
    const a=buf.getChannelData(i)
    for(let j=0;j<n;j++)mono[j]+=a[j]/buf.numberOfChannels
  }
  return mono
}
export function placeSpeech(field:HTMLInputElement,text:string){
  const pos=field.selectionEnd??field.value.length
  const before=field.value.slice(0,pos),after=field.value.slice(pos)
  const gap=(a:string,b:string)=>/[\p{Script=Latin}\d,.!?]$/u.test(a)&&/^[\p{Script=Latin}\d]/u.test(b)?' ':''
  const part=gap(before,text)+text+gap(text,after)
  if(field.maxLength>=0&&field.value.length+part.length>field.maxLength)return false
  field.setRangeText(part,pos,pos,'end')
  field.dispatchEvent(new Event('input',{bubbles:true}))
  return true
}
export class Dictation{
  button=el<HTMLButtonElement>('#dictate')
  phase:Phase='idle'
  language:Spoken|''=''
  private worker?:Worker
  private session=0
  private timer=0
  private stream?:MediaStream
  private recording?:MediaRecorder
  private field?:HTMLInputElement
  private progress=0
  stage:Stage
  t:Tr
  private acquire:()=>Promise<MediaStream>
  constructor(s:Stage,t:Tr,acquire=microphone){
    this.stage=s;this.t=t;this.acquire=acquire
    const lang=get('dictation')
    if(lang==='english'||lang==='chinese')this.language=lang
    s.onDictate=()=>this.toggle()
    s.onInputEnd=()=>this.cancel()
    s.onEnter=()=>{
      if(this.phase==='listening'){void this.toggle();return true}
      return this.phase==='decoding'||this.phase==='permission'
    }
    this.button.onpointerdown=e=>e.preventDefault()
    this.button.onclick=()=>this.toggle()
    window.addEventListener('pagehide',()=>this.cancel())
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.cancel()})
  }
  get busy(){return ['permission','listening','decoding','loading'].includes(this.phase)}
  render(){
    const b=this.button,t=this.t
    b.hidden=this.stage.mode!=='branch'||!this.language
    const label={
      idle:t('Load dictation','载入听写'),
      loading:t('Loading','载入中')+' '+this.progress+'%',
      permission:t('Cancel','取消'),
      ready:t('Dictate','听写'),
      listening:t('Stop','停止'),
      decoding:t('Transcribing','转写中')
    }[this.phase]
    b.title=label+' · '+t('Option / Alt + Enter','⌥ + 回车')
    b.setAttribute('aria-label',label)
    b.setAttribute('aria-pressed',String(this.phase==='listening'))
    b.querySelector('span')!.textContent=this.busy?label:''
    document.body.classList.toggle('dictating',this.busy)
    if(this.busy)document.body.classList.remove('sleep')
    const status=document.querySelector('#voiceStatus')
    if(status)status.textContent=this.phase==='loading'?label:this.phase==='ready'?
      t('Ready. Click the microphone to begin.','就绪。点麦克风开始。'):this.description
  }
  get description(){
    return this.t('Whisper Base · About 80 MB plus runtime on first use. Audio stays here. Stop after each phrase, up to 26 seconds.','首次载入 Whisper Base 约 80 MB，另需运行库。音频留在本机。每段最长 26 秒，说完点停止。')
  }
  configure(option:Spoken|''){
    this.cancel()
    this.language=option;set('dictation',option)
    if(!option){this.worker?.terminate();this.worker=undefined;this.phase='idle'}
    else if(!this.worker)this.load()
    this.render()
  }
  private load(){
    if(!this.language||this.worker)return
    this.phase='loading';this.progress=0;this.render()
    const fail=()=>{
      this.cancel()
      this.worker?.terminate();this.worker=undefined;this.phase='idle';this.render()
      toast(this.t('Dictation unavailable. Use the keyboard or system dictation.','听写未能载入，仍可使用键盘或系统听写。'))
    }
    try{
      const worker=this.worker=new Worker(new URL('./encoder.worker.ts',import.meta.url),{type:'module'})
      worker.onerror=()=>{if(this.worker===worker)fail()}
      worker.onmessage=({data})=>{
        if(this.worker!==worker)return
        if(data.error){fail();return}
        if(data.progress!==undefined){
          if(this.progress===data.progress)return
          this.progress=data.progress
        }
        if(data.loaded){this.phase='ready';toast(this.t('Dictation ready. Click the microphone to start.','听写就绪。点麦克风开始。'))}
        if(typeof data.text==='string'&&this.phase==='decoding'&&this.field===this.stage.input&&this.field?.isConnected){
          const field=this.field
          this.phase='ready';this.field=undefined
          if(!data.text)toast(this.t('No speech detected.','没有听到声音。'))
          else if(!placeSpeech(field,data.text))this.stage.onOverflow(data.text)
        }
        this.render()
      }
      worker.postMessage({action:'load'})
    }catch{fail()}
  }
  private release(){
    clearTimeout(this.timer)
    if(this.recording?.state==='recording')this.recording.stop()
    this.stream?.getTracks().forEach(track=>track.stop())
    this.stream=undefined;this.recording=undefined
  }
  private cancel(){
    this.session++;this.field=undefined
    this.release()
    if(this.phase==='decoding'){
      this.worker?.terminate();this.worker=undefined;this.phase='idle'
    }else if(this.phase==='permission'||this.phase==='listening')this.phase='ready'
    this.render()
  }
  async toggle(){
    const {stage:s,t}=this
    if(!this.language){toast(t('Enable on-device dictation in Settings.','请在设置中启用本机听写。'));return}
    if(this.phase==='permission'){this.cancel();return}
    if(this.phase==='listening'){this.phase='decoding';this.release();this.render();return}
    if(this.phase==='loading'||this.phase==='decoding')return
    if(!this.worker){this.load();return}
    if((this.acquire===microphone&&!navigator.mediaDevices?.getUserMedia)||typeof MediaRecorder==='undefined'||typeof OfflineAudioContext==='undefined'){
      toast(t('Microphone unavailable here. Try system dictation.','此环境无法使用麦克风，可以使用系统听写。'));return
    }
    if(!s.input)s.write({x:s.W*.19,y:s.H*.46},undefined,true)
    if(!s.input)return
    this.field=s.input
    const session=++this.session
    this.phase='permission';this.render()
    try{
      const stream=await this.acquire()
      if(this.session!==session){stream.getTracks().forEach(t=>t.stop());return}
      this.stream=stream
      const recorder=this.recording=new MediaRecorder(stream)
      const pieces:Blob[]=[]
      recorder.ondataavailable=e=>{if(e.data.size&&session===this.session)pieces.push(e.data)}
      recorder.onerror=()=>{
        if(session!==this.session)return
        this.cancel()
        toast(t('Recording stopped. You can still type here.','录音中断，可以继续打字。'))
      }
      recorder.onstop=async()=>{
        if(session!==this.session)return
        this.phase='decoding';this.release();this.render()
        try{
          const samples=await samplesOf(new Blob(pieces,{type:recorder.mimeType}))
          if(session===this.session)this.worker?.postMessage({action:'transcribe',language:this.language,samples},[samples.buffer])
        }catch{
          if(session!==this.session)return
          this.phase='ready';this.field=undefined;this.render()
          toast(t('Could not read this recording.','无法读取本次音频。'))
        }
      }
      recorder.start()
      this.phase='listening';this.render()
      this.timer=window.setTimeout(()=>{if(this.phase==='listening')void this.toggle()},maxSeconds*1000)
    }catch{
      if(this.session!==session)return
      this.cancel();toast(t('No microphone access. You can still use system dictation.','无法访问麦克风，仍可用系统听写。'))
    }
  }
}
