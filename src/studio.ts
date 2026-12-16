import {parsePhrase,cleanBreaths,splitPhrase,flatten,reading} from './logic.ts'
import {el,get,set,safe,icon,all,toast,download} from './ui.ts'
import type {Stage} from './stage.ts'
import type {Placed} from './plane.ts'
import type {Piece} from './pieces.ts'
export function personal(script:string,line=flatten(script),board?:Placed[]):Piece{
  return {board,id:'draft',title:['My writing','我的句子'],author:'',type:['Local draft','本机草稿'],script,line,shelf:'all',
    note:['This copy lives in this browser. You can return to an earlier version from the text editor.','这份草稿保存在当前浏览器内。打开“文本”可调出之前的版本。']}
}
type Version={script:string,line:string,date:string,board?:Placed[]}
export function validBoard(data:unknown):data is Placed[]{
  if(!Array.isArray(data)||data.length>5000)return false
  const seen=new Set<string>(),counts=new Map<number,number>()
  for(const n of data){
    if(!n||typeof n.id!=='string'||seen.has(n.id)||typeof n.text!=='string'||!n.text.trim()||n.text.length>4096||
      ![n.x,n.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1)||!Number.isInteger(n.slot)||n.slot< -1||n.slot>counts.size)return false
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
    return d.filter(x=>typeof x?.script==='string'&&typeof x.line==='string'&&typeof x.date==='string'&&(!x.board||validBoard(x.board)))
  }catch{return []}
}
export function remember(p:Piece){
  const prior=versions().filter(v=>v.script!==p.script||v.line!==p.line)
  return set('history',JSON.stringify([{script:p.script,line:p.line,board:p.board,date:new Date().toISOString()},...prior].slice(0,30)))
}
export type Open=(body:string,cls?:string)=>void
export type Tr=(en:string,zh:string)=>string
export function writeSheet(s:Stage,t:Tr,open:Open,apply:(p:Piece)=>void,initial?:Piece){
  const history=versions()
  const active=initial??s.piece
  let original=initial?.line??(s.piece.id==='draft'?s.piece.line:'')
  const unsent=initial?null:get('typing')
  if(unsent)original=get('original')
  const start=unsent||active.script
  open(`<span class="micro">ELSEWORD &nbsp; / &nbsp; ${t('STUDIO','写作')}</span>
    <h2>${t('Write in layers','让词并排生长')}</h2>
    <p>${t('Select a word or a list, then choose Branch. Separate alternatives with a vertical bar.','选中一个词或一串并列的词，再点「分叉」。也可以直接在方括号里用竖线分隔。')}</p>
    <div class="row"><code>${t('I felt [joy|sorrow] as I left.','风吹过[安静|空旷]的街。')}</code><button id="startFresh">${t('Start fresh','新写一句')}</button></div>
    <textarea id="draft" aria-label="${t('Your words','你的句子')}" maxlength="360" placeholder="${t('Type or paste a transcript…','输入或粘贴口述文字…')}" spellcheck="false"></textarea>
    <div class="row">
      <button id="split">${icon('branch')}${t('Branch','分叉')}</button>
      <button id="clean">${t('Trim fillers','去掉气口')}</button>
      <button id="undo">${icon('reset')}${t('Undo','撤销')}</button>
    </div>
    <div id="status" class="status" role="status"></div>
    <div class="actions"><button class="subtle" id="useCurrent">${t('Use current example','用当前句子')}</button>
    <button class="primary" id="apply">${t('Open on canvas','放到画布上')} ${icon('right')}</button></div>
    <details open><summary class="help">${t('Saved on this device','保存在本机')} · ${history.length}</summary>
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
    let ok=true
    if(save){ok=set('typing',raw);set('original',original)}
    applyBtn.disabled=true
    el<HTMLButtonElement>('#clean').disabled=cleanBreaths(raw)===raw||!raw
    el<HTMLButtonElement>('#undo').disabled=!stack.length
    hint.classList.remove('bad')
    try{
      const slots=parsePhrase(cleanBreaths(raw)).slots
      applyBtn.disabled=false
      hint.textContent=slots.map(o=>o.join('  /  ')).join('    ·    ')
      if(!ok)hint.textContent=t('Storage unavailable. Export before closing.','存储不可用，请在关闭前导出。')
    }catch(err){
      hint.classList.add('bad')
      const key=(err as Error).message
      hint.textContent=({
        syntax:t('Check the brackets. They must be paired and cannot nest.','检查方括号是否成对。分叉不能嵌套。'),
        missing:t('Select a phrase to branch, or add [one|two].','选中想要分叉的词，或输入 [词一|词二]。'),
        duplicate:t('Use different words within each branch.','一处分叉里请使用不同的词。'),
        options:t('Add 2–5 alternatives per branch, up to 70 characters each.','每处写 2 至 5 个不同说法，每个不超过 70 字。'),
        groups:t('Use up to three branching points per sentence.','每句最多可有三处分叉。'),
        length:t('Keep the sentence within 360 characters.','请把句子控制在 360 字以内。')
      } as Record<string,string>)[key]
    }
    prev=area.value
  }
  function change(next:string,source='',from=next.length,end=from){
    stack.push({text:area.value,line:original})
    area.value=next;original=source;render();area.focus();area.setSelectionRange(from,end)
  }
  area.addEventListener('input',()=>{
    if(prev!==area.value){
      stack.push({text:prev,line:original})
      if(stack.length>70)stack.shift()
      original=''
      render()
    }
  })
  el('#startFresh').onclick=()=>change('')
  el('#useCurrent').onclick=()=>change(active.script,active.id==='draft'?active.line:'')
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
      if(i!==-1){change(value.slice(0,i)+'|'+value.slice(i),'',i+1);return}
    }
    if(/[\[\]]/.test(selected)){hint.textContent=t('Select plain words outside the brackets.','请选择括号外的文字。');return}
    const group=splitPhrase(selected||t('word','词'))
    const needs=group.endsWith('|]')
    const i=left.length+(needs&&selected?group.length-1:1)
    change(left+group+right,original||flatten(value),i,selected?i:left.length+group.length-2)
  }
  all('[data-history]').forEach(b=>b.onclick=()=>{
    const v=history[Number(b.dataset.history)]
    if(v.board){
      const p=personal(v.script,v.line,v.board)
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
      const p=personal(data.script,data.line,data.board)
      remember(p);apply(p)
    }catch{hint.textContent=t('Choose a valid Elseword JSON file.','请选择有效的叠言 JSON 文件。');file.value=''}
  }
  applyBtn.onclick=()=>{
    const txt=area.value.trim()
    const p=personal(cleanBreaths(txt),original||flatten(txt))
    if(!remember(p))toast(t('Local saving is unavailable','本地保存不可用'))
    set('typing','');set('original','');apply(p)
  }
  render(false)
  area.focus()
  if(!initial&&!unsent&&active.id!=='draft')area.select()
}
export function exportSheet(s:Stage,t:Tr,open:Open){
  const line=s.reading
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
  const file='Elseword-'+p.id
  el('#json').onclick=()=>download(new Blob([JSON.stringify({format:'Elseword/1',script:p.script,line:p.line,board:s.nodes},null,2)],{type:'application/json'}),file+'.json')
  el('#txt').onclick=()=>download(new Blob([[p.script,line,p.line,p.author,...(p.links??[]).map(([n,u])=>n+' '+u)].join('\n\n')],{type:'text/plain'}),file+'.txt')
  el('#png').onclick=()=>{
    const canvas=document.createElement('canvas')
    canvas.width=s.canvas.width;canvas.height=s.canvas.height
    const c=canvas.getContext('2d')!
    c.fillStyle='#000';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(s.canvas,0,0)
    canvas.toBlob(b=>{if(b)download(b,file+'.png')})
  }
  el('#copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(p.script);el('#copy').textContent=t('Copied','已复制')}
    catch{el('#sheetContent').insertAdjacentHTML('beforeend',`<blockquote>${safe(p.script)}</blockquote>`)}
  }
}
