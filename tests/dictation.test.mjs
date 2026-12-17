import test from 'node:test'
import assert from 'node:assert/strict'
import {Dictation,placeSpeech,samplesOf} from '../src/dictation.ts'
import {sampleRate,maxSeconds} from '../src/audio.ts'
import {decode} from '../src/speech.ts'

function field(value='',pos=value.length){
  return {value,selectionEnd:pos,maxLength:900,isConnected:true,
    setRangeText(str,a,b){this.value=this.value.slice(0,a)+str+this.value.slice(b)},
    dispatchEvent(e){assert.equal(e.type,'input');this.inputs=(this.inputs??0)+1}}
}
test('dictation adds at the insertion point and never overwrites prior words or truncates the result',()=>{
  const en=field('I lefthome.',6)
  assert.ok(placeSpeech(en,'my old'))
  assert.equal(en.value,'I left my old home.')
  assert.equal(en.inputs,1)
  const zh=field('我记得。',3)
  assert.ok(placeSpeech(zh,'那条街'))
  assert.equal(zh.value,'我记得那条街。')
  const full=field('a'.repeat(899))
  assert.equal(placeSpeech(full,'longer'),false)
  assert.equal(full.value,'a'.repeat(899))
  assert.ok(!full.inputs)
})
test('silence, invalid samples and clips outside the recognition window do not invoke Whisper',async()=>{
  let calls=0
  const model=async (samples,options)=>{
    assert.equal(samples.length,sampleRate)
    assert.equal(options.language,'english')
    assert.equal(options.task,'transcribe')
    calls++
    return {text:'  It was quiet.  '}
  }
  for(const clip of [new Float32Array(sampleRate),new Float32Array(500).fill(.3),
    new Float32Array(sampleRate).fill(.00005),new Float32Array(sampleRate).fill(NaN),
    new Float32Array(sampleRate*(maxSeconds+3)).fill(.2)]){
    assert.equal(await decode(model,clip,'english'),'')
  }
  assert.equal(calls,0)
  assert.equal(await decode(model,new Float32Array(sampleRate).fill(.24),'english'),'It was quiet.')
  assert.equal(calls,1)
})
test('a late permission grant and a delayed transcript cannot change another field',async t=>{
  const restore=[]
  function replace(name,value){
    const before=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    restore.push(()=>before?Object.defineProperty(globalThis,name,before):Reflect.deleteProperty(globalThis,name))
  }
  t.after(()=>restore.forEach(f=>f()))
  const button={setAttribute(){},querySelector(){return {}}}
  const doc=new EventTarget(),win=new EventTarget(),workers=[]
  doc.body={classList:{toggle(){},remove(){}}}
  doc.querySelector=id=>id==='#dictate'?button:id==='#toast'?{}:null
  let timer
  win.setTimeout=(fn,ms)=>{timer={fn,ms};return 1}
  replace('window',win);replace('document',doc)
  replace('Worker',class {
    constructor(){workers.push(this)}
    postMessage(m){this.request=m}
    terminate(){this.terminated=true}
    reply(data){this.onmessage({data})}
  })
  replace('OfflineAudioContext',class {
    constructor(channels,n,hz){assert.equal(channels,1);assert.equal(hz,sampleRate)}
    async decodeAudioData(){return {numberOfChannels:2,length:3,getChannelData:i=>i?[0,1,0]:[.5,0,-1]}}
  })
  assert.deepEqual(await samplesOf(new Blob()),new Float32Array([.25,.5,-.5]))
  replace('MediaRecorder',class {
    state='inactive'
    start(){this.state='recording'}
    stop(){
      this.state='inactive'
      this.ondataavailable({data:new Blob(['clip'])})
      this.done=this.onstop()
    }
  })
  const stage={mode:'branch',input:field(),overflow:[],onOverflow(s){this.overflow.push(s)}}
  const device={stops:0,stop(){this.stops++}}
  let grant
  const d=new Dictation(stage,s=>s,()=>new Promise(r=>{grant=()=>r({getTracks:()=>[device]})}))
  const ready=()=>{
    d.configure('english')
    const w=workers.at(-1)
    assert.equal(w.request.action,'load')
    w.reply({loaded:true})
    return w
  }
  assert.equal(button.hidden,undefined)
  const w=ready()
  assert.equal(d.phase,'ready')
  const first=d.toggle()
  assert.equal(d.phase,'permission')
  stage.onInputEnd()
  grant();await first
  assert.equal(device.stops,1)
  assert.equal(d.phase,'ready')
  const second=d.toggle()
  grant();await second
  assert.equal(d.phase,'listening')
  assert.equal(timer.ms,1000*maxSeconds)
  const recorder=d.recording
  assert.equal(stage.onEnter(),true)
  assert.equal(d.phase,'decoding')
  await recorder.done
  assert.equal(device.stops,2)
  assert.equal(w.request.action,'transcribe')
  assert.equal(w.request.language,'english')
  assert.ok(w.request.samples instanceof Float32Array)
  stage.onInputEnd()
  stage.input=field('New page')
  w.reply({text:'Old answer'})
  assert.equal(stage.input.value,'New page')
  assert.equal(w.terminated,true)
  const next=ready()
  const third=d.toggle()
  grant();await third
  const rec=d.recording
  timer.fn()
  await rec.done
  next.reply({text:'is open.'})
  assert.equal(stage.input.value,'New page is open.')
  assert.equal(stage.onEnter(),false)
  assert.equal(device.stops,3)
  const fourth=d.toggle()
  grant();await fourth
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'))
  assert.equal(device.stops,4)
  assert.equal(d.phase,'ready')
  d.configure('')
  assert.equal(next.terminated,true)
  assert.equal(button.hidden,true)
})
