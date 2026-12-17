import {cleanBreaths,parsePhrase} from './logic.ts'
import {compactScript} from './shared.ts'

const cue=/\s*(?:[，,、。；;—–-]\s*)?(?:(?:或者说|或者)?(?:更)?(?:准确|确切|具体|恰当)(?:地|的)?(?:来说|来讲|说|讲)|或者说|或者說|換句話說|更準確地說|换句话说|不对[，,]?\s*(?:应该说)?|我是说|\bor\s*,?\s*(?:rather|more (?:precisely|accurately))\b|\bmore precisely\b|\bou plutôt\b|\bI mean\b|\bthat is to say\b)\s*[，,、：:—–-]?\s*/iu
const boundary=/[，。！？；：,\n;:!?—–.…]\s*/gu
const han=/[\p{Script=Han}]/u

// Repeated subject + predicate can be rhetoric, an edit, or both. Only offer
// this reading when two or more adjacent clauses have different completions.
function parallel(text:string,masked:string,original:string){
  const breaks=[...masked.matchAll(boundary)]
  const starts=[0,...breaks.map(m=>m.index!+m[0].length)]
  const frame=/^(?:(?:我|他|你|她|他们|我们|她们)(?:其实|一直|只|只是|也|更|还|最|真正|真的|以为自己|曾经|还是|原本)?(?:想要|想|希望|以为|觉得|记得|听见|看见|舍不得|想念|怀念|怀疑|害怕|担心|要|在等|还在等|需要|想起|知道|明白|说的是|以为是)|(?:I|you|they|we|she|he)\s+(?:really\s+|just\s+|still\s+)?(?:want(?:ed)?|hope(?:d)?|felt|thought|remember(?:ed)?|heard|saw|need(?:ed)?|wish(?:ed)?|love(?:d)?)\s+)/iu
  for(const [i,start] of starts.entries()){
    const head=masked.slice(start).match(frame)?.[0]
    if(!head)continue
    const choices:string[]=[]
    let end=0
    for(let j=i;j<starts.length;j++){
      const at=starts[j]
      if(masked.slice(at,at+head.length).toLowerCase()!==head.toLowerCase())break
      end=breaks[j]?.index??text.length
      const phrase=text.slice(at+head.length,end).trim()
      if(!phrase||choices.includes(phrase)||phrase.startsWith('然后'))return
      choices.push(phrase)
    }
    if(choices.length<2)continue
    const script=compactScript(text.slice(0,start+head.length)+'['+choices.join('|')+']'+text.slice(end))
    try{parsePhrase(script)}catch{return}
    return {script,choices:parsePhrase(script).slots[0],cue:head.trim(),original,kind:'parallel' as const}
  }
}

// In speech the noun can arrive after both of its modifiers. Keep that
// noun in place, with or without the commas inserted by a recognizer.
function resumedFrame(text:string){
  const en=text.match(/^(.*\b(?:the|a|an|his|her|my|our|your|their|this|that)\s+)([\p{L}'’-]+)\s*,?\s+(or (?:rather|more precisely|more accurately))\s*,?\s+(?:(a|an|the)\s+)?([\p{L}'’-]+),?\s+([\p{L}][^.!?]*[.!?]?)$/iu)
  if(en){
    const [,lead,first,cue,repeated,second,tail]=en
    const article=lead.trimEnd().split(/\s/).at(-1)
    if(repeated&&article?.toLowerCase()!==repeated.toLowerCase())return
    if(first.toLowerCase()===second.toLowerCase()||/^(?:and|or|one|to|for|of|is|are|was|were|that|who|which|in|on|at|with|if|by|had|has|from|would|could|can|will|where|when|why)\b/i.test(tail))return
    if(/^(?:the|a|an|it|i|this|that|he|she|they|you|we|not|very|more|less)$/i.test(second))return
    if(first.toLowerCase()===tail.split(/\s/)[0].toLowerCase())return
    return {script:lead+'['+first+'|'+second+'] '+tail,cue}
  }
  const zh=text.match(/^(.+(?:一[片阵陣朵杯首座个個种種]|那[片个個种種]|这[片个种]|這[片個種]|有[点點]|很))([\p{Script=Han}]{1,4}?)的?[，,]?\s*(或者[说說]|更[准準][确確]地[说說])[，,]?\s*([\p{Script=Han}]{1,4})[，,]?(的[^，,。！？]+[。！？]?)$/u)
  if(zh)return {script:zh[1]+'['+zh[2]+'|'+zh[4]+']'+zh[5],cue:zh[3]}
}

// Only propose a reading. Keep the untouched input for inspection or rollback.
export function suggestRepair(raw:string,trim=true){
  const text=trim?cleanBreaths(raw):raw.trim()
  if(!text||/[\[\]|]/u.test(text))return
  // Quoting another person's hesitation should never split the quote.
  const masked=text.replace(/「[^」]*」|“[^”]*”|‘[^’]*’|"[^"]*"/gu,s=>'·'.repeat(s.length))
  const m=cue.exec(masked)
  if(!m)return parallel(text,masked,raw)
  if(!m.index||/\bI mean\s+(?:it|what I|that|to)\b/i.test(masked))return
  const frame=resumedFrame(text)
  if(frame){
    const script=compactScript(frame.script)
    try{return {script,choices:parsePhrase(script).slots[0],cue:frame.cue,original:raw,kind:'repair' as const}}catch{return}
  }
  const before=text.slice(0,m.index).trimEnd().replace(/,\s*(?:though|actually|well|you know|I suppose)$/iu,'').replace(/[,，。、;；—–-]+$/u,'').trimEnd()
  const after=text.slice(m.index+m[0].length).trim()
  if(!before||!after)return
  let end=after.search(/[。！？!?]|\.(?=\s|$)|[，,]\s*(?:所以|因此|后来|从那以后|于是|这才|而且|连|尽管|以至于|好像|就像|仿佛|because |so that |when |that |which |who |where |under |in |on |by |at )/iu)
  if(/^[—–]/.test(m[0].trim())){
    const d=after.search(/\s*[—–]/)
    if(d>0&&(end<0||d<end))end=d
  }
  let right=(end<0?after:after.slice(0,end)).trim()
  let suffix=end<0?'':after.slice(end).replace(/^(?:\s*[—–]\s*|,\s*(?=that |under |in |on |by |at ))/i,' ')
  if(!right)return
  const boundaries=[...before.matchAll(boundary)].map(a=>a.index!+a[0].length).reverse()
  let offset=boundaries[0]??0
  const repeats=/^(?:是|像|有|很|想|我想|我希望|我觉得|他想|要|一种|\bI (?:want|wanted|wish|think)\b|\bthat is\b)/iu
  const starter=right.match(repeats)?.[0]
  if(starter){
    for(const j of boundaries){
      if(!before.slice(j).startsWith(starter)){
        if(starter==='很'&&before.slice(j).includes('很'))offset=j+before.slice(j).indexOf('很')
        break
      }
      offset=j
    }
  }
  const firstWords=before.split(/\s+/).slice(0,2).join(' ').toLowerCase()
  if(!offset&&!han.test(text)&&firstWords.includes(' ')&&right.toLowerCase().startsWith(firstWords))offset=0
  else if(!offset){
    const predicate=/(?:我(?:才)?(?:想起|想念|觉得|希望|舍不得|以为)|显得|想要|感到|就是|的是|是一种|是|\b(?:was |were |felt |seemed |looked |sounded |wanted |remembered |remember |heard |saw |is |to be ))/giu
    const lead=[...before.matchAll(predicate)].at(-1)
    if(lead)offset=lead.index!+lead[0].length
    else offset=before.match(/^(?:He|She|They|It|We|You|I)\s+(?:(?:also|really|even|simply|just)\s+)?/iu)?.[0].length??0
  }
  let prefix=before.slice(0,offset),left=before.slice(offset)
  if(!left.trim())return
  const chinese=han.test(text)
  if(chinese){
    if(starter&&left.includes(starter)&&!left.startsWith(starter)){
      const j=left.indexOf(starter)
      prefix+=left.slice(0,j);left=left.slice(j)
    }
    // The right-hand clause may resume with just the verb, omitting an earlier
    // subject, aspect marker or adverb. Keep that material shared by both readings.
    if(/^(?:我|你|他|她|它|我们|他们|大家)/.test(right)&&!starter&&boundaries.length===0&&/^(?:我|你|他|她|它)/.test(before))return
    const resume=right.match(/^(?:等着|等待|等|寻找|找|喜欢|想念|记住|记得|听见|听到|看到|看见|担心|害怕|回忆|留住|需要|想要|留下|写下|说出|说|看|听|问|去|想起|感到|觉得|相信|形容|描述|指的是|指|见到|选|拥抱|回到|叫做|怀念|舍不得|爱|忘记|忘了|在意|错过|怀疑)/u)?.[0]
    if(resume){
      const at=left.lastIndexOf(resume)
      if(at>=0&&left.length>at+resume.length&&right.length>resume.length){
        prefix+=left.slice(0,at+resume.length)
        left=left.slice(at+resume.length)
        right=right.slice(resume.length)
      }
    }else if(starter==='是'&&prefix.endsWith('是')&&!left.startsWith('是')){
      prefix=prefix.slice(0,-1)
      left='是'+left
    }
    const description=left.match(/^(?:(?:忽然|突然|有点|好像|似乎|仍然|有些|反倒|竟然|终于|总是|一下子|特别|慢慢|渐渐|更|又|就|还|才|却|都|也|很)?(?:显得|感到|看起来|听上去|听起来|变得))/u)?.[0]
    if(description&&left.length>description.length&&!right.startsWith(description)){
      prefix+=description;left=left.slice(description.length)
    }
    const predicate=left.match(/^(?:测量|想测量|研究|我想知道|我们想知道|他觉得|我觉得|我希望|我想要|希望|想要|我想)/u)?.[0]
    if(predicate&&left.length>predicate.length+1&&!right.startsWith(predicate)){
      prefix+=predicate;left=left.slice(predicate.length)
    }
  }
  // Sometimes the second attempt resumes at an inner phrase. Match a complete
  // repeated n-gram against the first attempt before looking for shared edges.
  if(!chinese){
    let a=left.split(/\s+/)
    const b=right.split(/\s+/)
    const resume=a.findIndex((w,i)=>w===b[0]&&!!b[1]&&a[i+1]===b[1])
    if(resume>0){prefix+=a.slice(0,resume).join(' ')+' ';a=a.slice(resume);left=a.join(' ')}
    let shared=0
    while(shared<a.length-1&&shared<b.length-1&&a[shared].toLowerCase()===b[shared].toLowerCase())shared++
    if(shared>1&&/^(the|a|an)$/i.test(a[shared-1])&&!/^(?:which|where|that)$/i.test(a[shared-2]))shared--
    const last=a.at(-1)!.toLowerCase()
    const join=b.findIndex((w,i)=>i>=shared&&w.toLowerCase()===last&&/^(?:why|who|which|when|where|that|to)$/i.test(b[i+1]??''))
    if(join!==-1){
      suffix=' '+b.splice(join+1).join(' ')+suffix
      right=b.join(' ')
    }
    if(shared){
      prefix+=a.slice(0,shared).join(' ')+' '
      left=a.slice(shared).join(' ');right=b.slice(shared).join(' ')
    }
  }
  if(!prefix.trim()&&before.length>12&&!starter)return
  const items=starter&&chinese?left.split(new RegExp('[，、,](?='+starter+')')):
    chinese&&left.includes('、')&&left.split('、').every(p=>p.length<=8)?left.split('、'):[left]
  items.push(right)
  if(starter==='很'&&items.every(x=>x.startsWith('很'))){prefix+='很';items.forEach((x,i)=>items[i]=x.slice(1))}
  if(!chinese&&prefix&&!prefix.endsWith(' '))prefix+=' '
  const script=compactScript(prefix+'['+items.map(s=>s.trim()).join('|')+']'+suffix)
  try{parsePhrase(script)}catch{return}
  return {script,cue:m[0].trim(),choices:parsePhrase(script).slots[0],original:raw,kind:'repair' as const}
}
export function branchSelection(value:string,a:number,b:number){
  const chosen=value.slice(a,b).trim()
  if(!chosen||/[\[\]|]/.test(chosen))return
  const start=a+value.slice(a,b).indexOf(chosen)
  const end=start+chosen.length
  const left=value.slice(0,start),right=value.slice(end)
  if(left.lastIndexOf('[')>left.lastIndexOf(']'))return
  return {script:left+'['+chosen+'|]'+right,position:start+chosen.length+2}
}
export const isProse=(s:string)=>!!s.trim()&&!/[\[\]]/u.test(s)&&s.length<=900
