import {branchSelection,isProse,suggestRepair} from './revision.ts'
import {compactScript} from './shared.ts'
import {parsePhrase,cleanBreaths,flatten} from './logic.ts'
import {el,get,set,safe,icon,all,toast,download} from './ui.ts'
import type {Stage} from './stage.ts'
import {flat,setup,serialize} from './plane.ts'
import type {Placed} from './plane.ts'
import {parallelReadings} from './selection.ts'
import {automatic} from './understanding.ts'
import {isSans} from './ink.ts'
import {sourceOf} from './pieces.ts'
import type {Piece} from './pieces.ts'
export function personal(script:string,line=flatten(script),board?:Placed[],selection?:number[],sourceId?:string):Piece{
  return {board,selection,sourceId,id:'draft',title:['My writing','我的句子'],author:'',type:['Local draft','本机草稿'],script,line,shelf:'all',
    note:['This copy lives in this browser. You can return to an earlier version from the text editor.','这份草稿保存在当前浏览器内。打开“文本”可调出之前的版本。']}
}
type Version={script:string,line:string,date:string,board?:Placed[],selection?:number[],sourceId?:string}
export function validBoard(data:unknown):data is Placed[]{
  if(!Array.isArray(data)||data.length>5000)return false
  const seen=new Set<string>(),counts=new Map<number,number>()
  const frame=(v:unknown)=>Array.isArray(v)&&v.length===3&&v.slice(0,2).every(x=>Number.isFinite(x)&&x>0)&&typeof v[2]==='boolean'
  const position=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1
  for(const n of data){
    if(!n||typeof n.id!=='string'||seen.has(n.id)||typeof n.text!=='string'||!n.text.trim()||n.text.length>4096||
      ![n.x,n.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1)||!Number.isInteger(n.slot)||n.slot< -1||n.slot>counts.size)return false
    if(n.utterance!==undefined&&(typeof n.utterance!=='string'||n.utterance.length>4096))return false
    if(n.frame!==undefined&&!frame(n.frame))return false
    if(n.home!==undefined&&(!n.home||!frame(n.home.frame)||!position(n.home.x)||!position(n.home.y)||
        n.home.span!==undefined&&(!position(n.home.span)||!n.home.span)))return false
    if(n.order!==undefined&&(!Number.isSafeInteger(n.order)||n.order<0))return false
    if(n.sway!==undefined&&(!Number.isFinite(n.sway)||Math.abs(n.sway)>1.26))return false
    if(n.turn!==undefined&&(!Number.isInteger(n.turn)||n.turn<0||n.turn>n.text.length))return false
    if(n.span!==undefined&&(!Number.isFinite(n.span)||n.span<=0||n.span>1))return false
    if(n.join!==undefined&&(typeof n.join!=='string'||!/^[\s]*$/u.test(n.join)))return false
    if(n.along!==undefined&&(!Array.isArray(n.along)||n.along.length>data.length||!n.along.every((id:unknown)=>typeof id==='string')))return false
    if(n.within&&(!Array.isArray(n.within)||n.within.length!==2||!n.within.every(Number.isInteger)||
      n.within[0]<0||n.within[1]<=n.within[0]||!data.some(p=>p?.id===n.parent&&typeof p.text==='string'&&p.text.length>=n.within[1])))return false
    if(n.gaps&&(!Array.isArray(n.gaps)||!n.gaps.every((p:unknown)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))))return false
    if(n.slot>=0){
      if(n.index!==(counts.get(n.slot)??0))return false
      counts.set(n.slot,n.index+1)
    }else if(n.index!==-1)return false
    seen.add(n.id)
  }
  return true
}
export function versions():Version[]{
  try{
    const d=JSON.parse(get('history'))
    if(!Array.isArray(d))return []
    return d.filter(x=>(x?.selection===undefined||(Array.isArray(x.selection)&&x.selection.every(Number.isInteger)))&&typeof x?.script==='string'&&typeof x.line==='string'&&typeof x.date==='string'&&(!x.board||validBoard(x.board)))
  }catch{return []}
}
export function remember(p:Piece){
  const prior=versions().filter(v=>v.script!==p.script||v.line!==p.line)
  return set('history',JSON.stringify([{script:p.script,line:p.line,board:p.board,selection:p.selection,sourceId:p.sourceId,date:new Date().toISOString()},...prior].slice(0,30)))
}
// The Text buffer may already contain a different draft. Keep unplaced
// additions separate, including in browsers that decline local storage.
const unplaced:string[]=(()=>{
  try{
    const old=JSON.parse(get('unplaced'))
    if(Array.isArray(old))return old.filter(s=>typeof s==='string')
  }catch{}
  return []
})()
export function keepUnplaced(raw:string){
  if(!unplaced.includes(raw))unplaced.unshift(raw)
  return set('unplaced',JSON.stringify(unplaced))
}
function received(raw:string){
  const i=unplaced.indexOf(raw)
  if(i>=0){unplaced.splice(i,1);set('unplaced',JSON.stringify(unplaced))}
}
function textOf(raw:string,trim:boolean){
  return trim&&isProse(raw)?cleanBreaths(raw):raw.trim()
}
// Text can accept a transcript in one paste. An explicit bracketed score
// or a saved board takes precedence over both automatic operations.
export function fromText(s:Pick<Stage,'c'|'W'|'H'|'trim'|'autoBranch'>,txt:string,original:string,active:Piece){
  const script=compactScript(textOf(txt,s.trim))
  const line=original||flatten(txt)
  const source=original===active.line?sourceOf(active)?.id:undefined
  if(script===active.script&&active.board)return personal(script,line,active.board,active.selection,source)
  if(s.autoBranch&&isProse(txt)){
    const plan=automatic(txt,s.trim)
    if(plan){
      const {c,W,H}=s
      const g=flat(c,setup(c,plan.first,W,H),W,H).glyphs[0]
      const origin={x:g.x-g.w/2,y:g.y-(g.h-g.size*1.055)/2}
      const passage=parallelReadings(c,[],W,H,origin,txt,true,[],undefined,s.trim)
      if(passage){
        passage.main.frame=[W,H,isSans()]
        return personal(serialize(passage.nodes),line,passage.nodes,[passage.node.index],source)
      }
    }
  }
  return personal(script,line,undefined,undefined,source)
}
export type Open=(body:string,cls?:string)=>void
export type Tr=(en:string,zh:string)=>string
export function writeSheet(s:Stage,t:Tr,open:Open,apply:(p:Piece)=>void,initial?:Piece){
  const history=versions()
  const active=initial??s.piece
  let original=active.line
  const unsent=initial?null:get('typing')
  if(unsent)original=get('original')
  const start=unsent||(initial?active.script:unplaced[0]??'')
  if(!initial&&!unsent)original=''
  open(`<span class="micro">ELSEWORD &nbsp; / &nbsp; ${t('STUDIO','写作')}</span>
    <h2>${t('Where did you change your mind?','从哪儿开始改口？')}</h2>
    <p>${t('Paste or dictate a new line. Select a phrase and choose Branch. This opens a new copy.','在这里写新的一份。可以粘贴或听写，选中一段后点「分叉」。之前落下的字保留在原稿里。')}</p>
    <div class="row"><code>${t('I wanted [to stay|you to ask me to stay].','我以为我在等[一个人|一句让我留下的话]。')}</code><button id="startFresh">${t('Start fresh','新写一句')}</button></div>
    ${unplaced.length?`<details><summary class="help">${t('Waiting for space','暂未落位')} · ${unplaced.length}</summary>
      ${unplaced.map((raw,i)=>`<button class="listItem history" data-pending="${i}"><span>${safe(raw)}</span></button>`).join('')}
    </details>`:''}
    <textarea id="draft" aria-label="${t('Your words','你的句子')}" maxlength="900" placeholder="${t('Type or paste a transcript…','输入或粘贴口述文字…')}" spellcheck="false"></textarea>
    <div class="row">
      <button id="split">${icon('branch')}${t('Branch','分叉')}</button>
      <button id="repair" hidden>${t('Find self-repair','试拆改口')}</button>
      <button id="clean">${t('Trim fillers','去掉气口')}</button>
      <button id="undo">${icon('reset')}${t('Undo','撤销')}</button>
    </div>
    <div id="status" class="status" role="status"></div>
    <div class="actions"><button class="subtle" id="useCurrent">${t('Copy current text','复制当前文字')}</button>
    <button class="primary" id="apply">${t('Open new copy','另开一份')} ${icon('right')}</button></div>
    <details><summary class="help">${t('Saved on this device','保存在本机')} · ${history.length}</summary>
      <button id="reopen" class="help">${t('Open a .json file','打开 .json 文件')} ${icon('up')}</button><input hidden id="loadJSON" type="file" accept=".json,application/json">
      <p>${t('Your last 30 opened drafts stay in this browser. Plain text is never sent to a server.','最近打开的 30 份草稿保存在当前浏览器，文字不上传。')}</p>
      ${history.map((v,i)=>`<button class="listItem history" data-history="${i}"><span class="micro">${i+1}</span><span>${safe(v.script)}</span><small>${safe(new Date(v.date).toLocaleDateString())}</small></button>`).join('')}
    </details>`)
  const area=el<HTMLTextAreaElement>('#draft'),applyBtn=el<HTMLButtonElement>('#apply')
  area.value=start
  let stack:{text:string,line:string}[]=[]
  let prev=area.value
  const hint=el('#status')
  function render(save=true){
    const raw=area.value
    const proposal=suggestRepair(raw,s.trim)
    el('#repair').hidden=!proposal
    if(proposal)el('#repair').textContent=proposal.kind==='parallel'?t('Compare clauses','试拆并列'):t('Find self-repair','试拆改口')
    let ok=true
    if(save){ok=set('typing',raw);set('original',original)}
    applyBtn.disabled=true
    el<HTMLButtonElement>('#clean').disabled=cleanBreaths(raw)===raw||!raw
    el<HTMLButtonElement>('#undo').disabled=!stack.length
    hint.classList.remove('bad')
    try{
      const trimmed=textOf(raw,s.trim)
      const slots=isProse(trimmed)?[]:parsePhrase(trimmed).slots
      applyBtn.disabled=false
      hint.textContent=slots.map(o=>o.join('  /  ')).join('    ·    ')
      const plan=!slots.length&&s.autoBranch?automatic(raw,s.trim):undefined
      if(plan)hint.textContent=t('Will branch','将自动分叉')+'  ·  '+plan.choices.join('   /   ')
      else if(!slots.length)hint.textContent=proposal?
        (proposal.kind==='parallel'?t('Repeated opening','重复的开头')+' “'+proposal.cue+'”':t('Possible revision','可能的改口'))+'  ·  '+proposal.choices.join('   /   '):
        t('You can also leave the whole sentence on the page.','也可以先放下整句，之后再选一段分叉。')
      if(!ok)hint.textContent=t('Storage unavailable. Export before closing.','存储不可用，请在关闭前导出。')
    }catch(err){
      hint.classList.add('bad')
      const key=(err as Error).message
      hint.textContent=({
        syntax:t('Check the brackets. They must be paired and cannot nest.','检查方括号是否成对。分叉不能嵌套。'),
        missing:t('Select a phrase to branch, or add [one|two].','选中想要分叉的词，或输入 [词一|词二]。'),
        duplicate:t('Use different words within each branch.','一处分叉里请使用不同的词。'),
        options:t('Add 2–5 alternatives per branch, up to 180 characters each.','每处写 2 至 5 个不同说法，每个不超过 180 字。'),
        groups:t('Use up to three branching points per sentence.','每句最多可有三处分叉。'),
        length:t('Keep the sentence within 900 characters.','请把句子控制在 900 字以内。')
      } as Record<string,string>)[key]
    }
    prev=area.value
  }
  function change(next:string,source='',from=next.length,end=from){
    stack.push({text:area.value,line:original})
    area.value=next;original=source;render();area.focus();area.setSelectionRange(from,end)
  }
  let replaced=false
  area.addEventListener('beforeinput',()=>{
    replaced=area.selectionStart===0&&area.selectionEnd===area.value.length
  })
  area.addEventListener('input',()=>{
    if(prev!==area.value){
      stack.push({text:prev,line:original})
      if(stack.length>70)stack.shift()
      // Keep the source when refining a proposed bracketed alternative.
      // Replacing the whole passage starts a new source instead.
      if(!area.value||replaced||prev===original)original=''
      replaced=false
      render()
    }
  })
  el('#startFresh').onclick=()=>change('')
  el('#useCurrent').onclick=()=>change(active.script,active.line)
  el('#repair').onclick=()=>{
    const result=suggestRepair(area.value,s.trim)
    if(result)change(result.script,original||area.value)
  }
  el('#undo').onclick=()=>{
    const v=stack.pop();if(v){area.value=v.text;original=v.line;render();area.focus()}
  }
  el('#clean').onclick=()=>change(cleanBreaths(area.value),original||flatten(area.value))
  el('#split').onmousedown=e=>e.preventDefault()
  el('#split').onclick=()=>{
    const {value,selectionStart:a,selectionEnd:b}=area
    const selected=value.slice(a,b)
    const left=value.slice(0,a),right=value.slice(b)
    const inGroup=left.lastIndexOf('[')>left.lastIndexOf(']')
    if(inGroup&&!selected.match(/[\[\]]/)){
      const i=value.indexOf(']',b)
      if(i!==-1){change(value.slice(0,i)+'|'+value.slice(i),original||flatten(value),i+1);return}
    }
    if(/[\[\]]/.test(selected)){hint.textContent=t('Select plain words outside the brackets.','请选择括号外的文字。');return}
    const choice=branchSelection(value,a,b)
    if(choice)change(choice.script,original||flatten(value),choice.position)
    else if(!selected)change(left+'[|]'+right,original||flatten(value),left.length+1)
  }
  all('[data-pending]').forEach(b=>b.onclick=()=>change(unplaced[Number(b.dataset.pending)]))
  all('[data-history]').forEach(b=>b.onclick=()=>{
    const v=history[Number(b.dataset.history)]
    if(v.board){
      const p=personal(v.script,v.line,v.board,v.selection,v.sourceId)
      remember(p);apply(p);return
    }
    change(v.script,v.line);el<HTMLDialogElement>('#sheet').scrollTop=0
  })
  const file=el<HTMLInputElement>('#loadJSON')
  el('#reopen').onclick=()=>file.click()
  file.onchange=async()=>{
    try{
      const f=file.files?.[0]
      if(!f||f.size>2_000_000)throw Error('size')
      const data=JSON.parse(await f.text())
      if(data.format!=='Elseword/1'||!validBoard(data.board)||typeof data.script!=='string'||typeof data.line!=='string')throw Error('format')
      const p=personal(data.script,data.line,data.board,Array.isArray(data.selection)&&data.selection.every(Number.isInteger)?data.selection:undefined,typeof data.sourceId==='string'?data.sourceId:undefined)
      remember(p);apply(p)
    }catch{hint.textContent=t('Choose a valid Elseword JSON file.','请选择有效的叠言 JSON 文件。');file.value=''}
  }
  applyBtn.onclick=()=>{
    const txt=area.value.trim()
    const p=fromText(s,txt,original,active)
    if(remember(p)){received(txt);if(original)received(original)}
    else toast(t('Local saving is unavailable','本地保存不可用'))
    set('typing','');set('original','');apply(p)
  }
  render(false)
  area.focus()

}
export function exportSheet(s:Stage,t:Tr,open:Open){
  const line=s.reading
  // Capture the page before the export panel makes space for its own words.
  const snapshot=document.createElement('canvas')
  snapshot.width=s.canvas.width;snapshot.height=s.canvas.height
  snapshot.getContext('2d')!.drawImage(s.canvas,0,0)
  open(`<span class="micro">ELSEWORD &nbsp; / &nbsp; ${t('EXPORT','导出')}</span>
    <h2>${t('Keep a reading','留下一种读法')}</h2>
    <blockquote>${safe(line)}</blockquote><p>${t('The text file keeps every branch, the current reading and the original line. PNG captures this view. JSON keeps the word positions and can be reopened.','文本文件保留分叉、当前读法和原句。PNG 保留当前画面。JSON 保留词的位置，之后可以重新打开。')}</p>
    <div class="actions">
      <button class="secondary" id="json">.json ${icon('save')}</button>
      <button class="secondary" id="txt">.txt ${icon('save')}</button>
      <button class="secondary" id="png">.png ${icon('save')}</button>
      <button class="primary" id="copy">${t('Copy branches','复制分叉')}</button>
    </div>`)
  const p=s.piece
  const base=sourceOf(p)
  const citation=base?(p.id==='draft'?'Based on '+base.title[0]+' · ':'')+base.author:''
  const file='Elseword-'+p.id
  el('#json').onclick=()=>download(new Blob([JSON.stringify({format:'Elseword/1',script:p.script,line:p.line,board:p.board??s.nodes,selection:s.focus,sourceId:base?.id},null,2)],{type:'application/json'}),file+'.json')
  el('#txt').onclick=()=>download(new Blob([[p.script,line,p.line,citation,...(base?.links??[]).map(([n,u])=>n+' '+u)].join('\n\n')],{type:'text/plain'}),file+'.txt')
  el('#png').onclick=()=>{
    snapshot.toBlob(b=>{if(b)download(b,file+'.png')})
  }
  el('#copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(p.script);el('#copy').textContent=t('Copied','已复制')}
    catch{el('#sheetContent').insertAdjacentHTML('beforeend',`<blockquote>${safe(p.script)}</blockquote>`)}
  }
}
