import './style.css'
import {isProse,suggestRepair} from './revision.ts'
import {gsap} from 'gsap'
import {pieces} from './pieces.ts'
import type {Piece} from './pieces.ts'
import {Stage,modes} from './stage.ts'
import type {Mode} from './stage.ts'
import {cleanBreaths,parsePhrase} from './logic.ts'
import type {Vec} from './logic.ts'
import {el,all,get,set,two,drawUI,icon,toast,safe} from './ui.ts'
import {chooseFace,isSans,han} from './ink.ts'
import {writeSheet,exportSheet,personal,versions,remember} from './studio.ts'
import {shelves,lexicon,translations} from './words.ts'
import {centered,indexEmbeddings} from './embeddings.ts'
let mean:Vec

let zh=Number((get('lang')||navigator.language).startsWith('zh'))
const t=(en:string,cn:string)=>zh?cn:en
const sheet=el<HTMLDialogElement>('#sheet')
const findPiece=(hash:string)=>{
  if(hash==='draft'){
    const v=versions().at(0)
    if(v)try{if(!v.board&&!isProse(v.script))parsePhrase(v.script);return personal(v.script,v.line,v.board)}catch{}
  }
  return pieces.find(p=>p.id===hash)??pieces[0]
}
chooseFace(get('face')!=='serif')
const s=new Stage(findPiece(location.hash.slice(1)))
const action=el('#action'),detail=el('#detail'),probe=el('#probe')
const near=el('#neighbors'),suggestion=el('#suggestion'),rank=el('#rank')
let worker:Worker|undefined,work='idle',progress=0,ready=false,failed=false
let panel=false,selection='',vecInspect='',rowCount=0
const paths=(p:Piece)=>p.links?.map(([n,u])=>`<a href="${safe(u)}" target="_blank" rel="noreferrer">${safe(n)}${icon('up')}</a>`).join('')??''
function open(body:string,cls=''){
  if(sheet.open)sheet.querySelector('video')?.pause()
  near.hidden=true;panel=false
  s.pause(true)
  sheet.className=cls
  el('#sheetContent').innerHTML=body
  if(!sheet.open)sheet.showModal()
  sheet.scrollTop=0
  gsap.fromTo(sheet,{opacity:.3,y:s.stopMotion?0:15},{opacity:1,y:0,duration:s.stopMotion?0:.35,ease:'power3.out'})
}
function close(){
  sheet.querySelector('video')?.pause()
  sheet.close()
}
sheet.addEventListener('close',()=>{
  if(sheet.open)return
  el('#sheetContent').replaceChildren()
  s.pause(false)
})
sheet.addEventListener('click',e=>{if(e.target===sheet)close()})
el('.close').onclick=close
function change(p:Piece,mode:Mode=s.mode){
  if(sheet.open)close()
  panel=false;selection='';vecInspect=''
  history.replaceState(null,'','#'+p.id)
  s.change(p,mode)
  s.voice.play(1)
}
function go(n:number){
  const i=pieces.findIndex(p=>p.id===s.piece.id)
  change(pieces[((i<0?(n>0?-1:0):i)+n+pieces.length)%pieces.length])
}
el('#next').onclick=()=>go(1)
el('#prev').onclick=()=>go(-1)
el('#brand').onclick=()=>change(pieces[0],'branch')
el('#collection').onclick=()=>{
  const draft=versions()[0]
  const list=draft?[...pieces,personal(draft.script,draft.line,draft.board)]:pieces
  open(`<div class="micro">ELSEWORD &nbsp; / &nbsp; ${two(pieces.length)}</div>
    <h2>${t('Choose a sentence','换一句话')}</h2>
    ${list.map((p,i)=>`<button class="listItem" data-id="${i}" aria-current="${p.id===s.piece.id}">
      <span class="micro">${p.id==='draft'?'—':two(i+1)}</span><span>${p.title[zh]}</span><small>${p.author||p.type[zh]}</small></button>`).join('')}`)
  all('[data-id]').forEach(b=>b.onclick=()=>change(list[Number(b.dataset.id)]))
}
function about(){
  open(`<div class="micro">ELSEWORD &nbsp; / &nbsp; 叠言</div>
  <h2>${t('Where does a sentence branch?','一句话说到哪儿，会分叉？')}</h2>
  <p>${t('Sometimes a thought becomes clearer as you say it. Keep the beginning, try a different verb, qualify a claim, or finish the sentence another way.','说到一半，你大概知道自己想说什么了。也许只要换个动词，加一句限定。也许，连后半句是谁在做这件事都变了。把前面已经说好的部分留住，从这里分叉。')}</p>
  <h3>2D</h3>
  <p>${t('Click anywhere and type. Enter sets the word down. Drag to place it. Double-click to edit. Select part of a sentence and choose Branch here to write a second reading. To remove a word, erase the text and press Enter. Each new word joins its nearest group. Shift-click starts another. Use Arrange to try an alignment and switch it off to recover your layout.','点空白处输入，回车落字。拖到哪里，就留在哪里。双击改字。选中句子中的一段，点「在此分叉」就能接着写另一种说法。删空再回车可移除。新词自动加入最近的一组，按住 Shift 点空白处可另起一组。点「排齐」试排，再关掉就能恢复手摆的位置。')}</p>
  <p>${t('Paste a transcript into Text. If an opening repeats, or you see a cue such as “or rather”, inspect the proposed split and edit the brackets. Line shows the original. Click a phrase in 2D to place it on top in Layer.','在「文本」里粘贴口述。遇到「更准确地说」一类的提示，可以点「试拆改口」。连续几次相同的起句可以「试拆并列」。检查方括号的位置，按自己的意思修订。「原句」能回看原话。在二维点选一种说法，再打开「叠写」，把它压到最上面。')}</p>
  <h3>3D</h3>
  <p>${t('Drag the space to turn it. Click a fork or one of its words, then choose Nearby words. Move the cross to change the mix. Click a suggestion to keep it in your draft. Esc steps back.','拖动空间旋转，点叉点或分支上的词，再打开「附近的词」。拖动十字可以改变各个词的权重。点中一个候选词，可以将它带回草稿。Esc 逐层返回。')}</p>
  <p>${t('Hover over a word to see its vector. Click to pin the entire phrase. MiniLM vectors are centered on the vocabulary mean, normalized, blended by weight, then normalized again. The closest words in a small vocabulary are ranked by cosine similarity. The layout combines your placement with three directions of variation among nearby vectors. Context and taste are yours.','悬停查看一个词的 384 维向量，点一下看整段分句。先减去词表均值并归一化，再将 MiniLM 向量按权重相加、归一化。候选按小词表内的余弦相似度排序。空间位置结合你的落字位置和近邻向量的三个变化方向。语境是否合适，留给你来读。')}</p>
  <p>${t('Examples run here. New words can use an optional model download. Your text stays in this browser. F changes the typeface, W starts a new page, 1–4 switch views, and ⌘/Ctrl Z undoes an edit. Click a credit for the source.','示例可直接在本机运行。词表外的新词可按需下载模型计算。文字留在浏览器里。F 切换字体，W 新写，1–4 换视图，⌘ 或 Ctrl 配合 Z 撤销编辑。点左下角署名可查看出处。')}</p>
  <div class="sources"><a href="https://github.com/yuhangchill/elseword" target="_blank" rel="noreferrer">${t('Project & reading list','项目及参考文献')} ${icon('up')}</a></div>`)
}
el('#info').onclick=about
function note(){
  const p=s.piece
  open(`<div class="micro">${p.type[zh]}</div><h2>${p.title[zh]}</h2>
   <div class="help">${p.author}</div>
   <blockquote>${safe(p.line)}</blockquote><p>${p.note[zh]}</p>
   <div class="sources">${paths(p)}</div>
   <div class="actions"><button id="return" class="secondary">${t('Back','返回')}</button><button class="primary" id="remix">${icon('pen')} ${t('Write a variation','改写一份')}</button></div>`)
  el('#return').onclick=close
  el('#remix').onclick=()=>writer(personal(p.script))
}
const writer=(p?:Piece)=>writeSheet(s,t,open,piece=>change(piece,'branch'),p)
function fresh(){
  if(!s.nodes.length&&s.piece.id==='draft')return
  change(personal('','',[]),'branch')
}
el('#write').onclick=fresh
el('#save').onclick=()=>exportSheet(s,t,open)
el('#watch').onclick=()=>{
  open(`<video playsinline controls preload="metadata" aria-label="Elseword" src="./elseword.mp4?v=0.2.0"></video>`,'film')
  const video=el<HTMLVideoElement>('video')
  video.addEventListener('error',()=>{el('#sheetContent').innerHTML=`<p style="padding:60px">${t('The film is also available on the','影片也可以从这里观看')} <a href="https://github.com/yuhangchill/elseword/releases/latest" target="_blank" rel="noreferrer">GitHub Release</a>.</p>`})
  void video.play().catch(()=>{})
}
el('#sound').onclick=()=>{
  s.voice.on=!s.voice.on;s.voice.play(3);soundLabel()
}
function soundLabel(){
  el('#sound').setAttribute('aria-pressed',String(s.voice.on))
  el('#sound span').textContent=s.voice.on?t('Sound on','声音开'):t('Sound off','声音关')
  el('#sound').setAttribute('aria-label',el('#sound span').textContent!)
}
if(!document.fullscreenEnabled)el('#full').hidden=true
el('#full').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{toast(t('Full screen is unavailable here.','当前环境无法全屏。'))}
}
document.addEventListener('fullscreenchange',()=>{
  el('#full i').dataset.icon=document.fullscreenElement?'exit':'full'
  el('#full i').innerHTML=icon(el('#full i').dataset.icon!)
})
function showMode(view:Mode){
  panel=false;near.hidden=true
  if(view==='spatial'&&s.mode==='mix'){s.back();return}
  if(view==='branch'&&s.mode==='branch'){s.replay();return}
  if(view!==s.mode){vecInspect='';selection='';s.show(view)}
}
all('[data-view]').forEach(b=>b.onclick=()=>showMode(b.dataset.view as Mode))
el('#lang').onclick=()=>{
  zh=1-zh;set('lang',zh?'zh':'en');drawUI(zh);soundLabel();update();inspect()
}
function modelButton(){
  if(work==='running')return `<span>${t('Loading locally','正在本地载入')} <span id="loading">${progress}%</span></span>`
  if(!ready)return failed?`<button id="retry">${t('Retry vocabulary','重新载入词表')}</button>`:t('Loading vocabulary…','载入词表…')
  return `<button id="enable">${work==='error'?t('Try model again','重试模型'):t('Local model','本地模型')} ${icon('up')}</button>`
}
function bindModel(){
  if(el('#retry'))el('#retry').onclick=()=>void load()
  if(el('#enable'))el('#enable').onclick=()=>{
    open(`<div class="micro">384 D &nbsp; / &nbsp; MINILM</div><h2>${t('Add new words','计算新词')}</h2>
      <p>${t('Download the multilingual model and runtime once (about 155 MB). The browser fetches public files from Hugging Face and jsDelivr. It computes the vectors here on your device. Your text stays here.','首次需下载多语言模型和运行库，约 155 MB。浏览器从 Hugging Face 和 jsDelivr 获取公共文件，在你的设备上计算向量。文字留在本机。')}</p>
      <p>${t('You can keep writing, branching and layering without the download.','无需下载也可以继续写作、分叉和叠写。')}</p>
      <div class="actions"><button class="secondary" id="cancelDownload">${t('Later','稍后')}</button><button class="primary" id="download">${t('Load model','加载模型')}</button></div>`)
    el('#cancelDownload').onclick=close
    el('#download').onclick=()=>{close();set('inference','on');infer()}
  }
}
function infer(){
  if(work==='running'||!ready)return
  const queue=s.allWords.filter(word=>!s.bank.has(word))
  if(!queue.length)return
  work='running';progress=0
  const error=()=>{
    work='error';set('inference','');worker?.terminate();worker=undefined;update()
    toast(t('Could not load the model. The writing views still work.','模型未载入，仍可继续写作。'))
  }
  try{
    worker??=new Worker(new URL('./encoder.worker.ts',import.meta.url),{type:'module'})
    worker.onmessage=({data})=>{
      if(data.error){error();return}
      if(data.word)s.bank.set(data.word,centered(data.vector,mean))
      if(data.progress!==undefined&&data.progress!==progress){
        progress=data.progress
        if(el('#loading'))el('#loading').textContent=progress+'%'
      }
      if(data.done){
        work='idle';s.updateBlend();update();inspect()
      }
    }
    worker.onerror=error;worker.postMessage(queue);update()
  }catch{error()}
}
function update(){
  const p=s.piece,i=pieces.findIndex(x=>x.id===p.id)
  document.body.dataset.mode=s.mode
  document.body.classList.toggle('compactField',s.compact)
  el('#position').textContent=i<0?'✳':two(i+1)+' / '+two(pieces.length)
  el('#title').textContent=p.title[zh]
  const empty=!s.nodes.length
  el('#empty').hidden=!empty
  all('[data-view]').forEach(b=>{
    b.setAttribute('aria-pressed',String(b.dataset.view===(s.mode==='mix'?'spatial':s.mode)))
    ;(b as HTMLButtonElement).disabled=(empty&&b.dataset.view!=='branch')||(!s.words.length&&b.dataset.view==='layer')
  })
  el('#keys').setAttribute('aria-label',s.reading)
  near.hidden=s.mode!=='mix'||!panel
  document.body.classList.toggle('draft',p.id==='draft')
  const byline=p.author&&p.author!=='Elseword'?p.author:t('Notes','说明')
  detail.innerHTML=`<button id="source">${byline} ${icon('info')}</button>`
  el('#source').onclick=note
  const touch=matchMedia('(hover:none)').matches
  if(s.mode==='branch'){
    const model=p.id==='draft'&&s.allWords.some(w=>!s.bank.has(w))?modelButton():''
    const type=t('Click to write','点空白处输入')
    const proposal=p.id==='draft'&&s.nodes.length===1?suggestRepair(p.line):undefined
    action.innerHTML=`${model||(!touch&&!empty?'<span class="hint">'+type+'</span>':'')}
      ${p.id!=='draft'?`<button id="replay">${icon('reset')}${t('Replay','重读')}</button>`:''}
      <button id="text">${t('Text','文本')}</button>
      ${proposal?`<button id="tryRepair">${proposal.kind==='parallel'?t('Compare clauses','试拆并列'):t('Show revision','试拆改口')}</button>`:''}
      ${!empty&&p.id==='draft'?`<button id="group" aria-pressed="${s.newGroup}">${s.newGroup?t('Click to place','点按落字'):t('New group','另起一组')}</button>`:''}
      ${!empty?`<button id="arrange" aria-pressed="${s.auto}">${t('Arrange','排齐')}</button>`:''}
      ${s.canUndo?`<button id="undoPlace" aria-label="${t('Undo','撤销')}" title="${t('Undo','撤销')}">${icon('reset')}</button>`:''}`
    if(el('#replay'))el('#replay').onclick=()=>s.replay()
    if(proposal)el('#tryRepair').onclick=()=>writer(personal(proposal.script,proposal.original))
    el('#text').onclick=()=>writer()
    if(el('#arrange'))el('#arrange').onclick=()=>s.arrange()
    if(el('#group'))el('#group').onclick=()=>s.independent()
    if(el('#undoPlace'))el('#undoPlace').onclick=()=>s.undo()
  }
  if(s.mode==='line'){
    action.innerHTML=cleanBreaths(p.line)!==p.line?`<button id="trim">${s.clean?icon('reset')+t('Restore original','还原口述'):t('Trim fillers','去掉气口')+icon('right')}</button>`:
      `<button id="unfurl">${t('Unfold the line','展开分叉')} ${icon('branch')}</button>`
    if(el('#trim'))el('#trim').onclick=()=>{s.clean=!s.clean;s.show('line',true)}
    if(el('#unfurl'))el('#unfurl').onclick=()=>showMode('branch')
  }
  if(s.mode==='layer'){
    action.innerHTML=`<span>${t('Spread','展开')}</span><input type="range" min="0" max="100" value="${Math.round(s.pressure*100)}" aria-label="${t('Layer pressure','叠写压力')}" style="--value:${s.pressure*100}%"><span>${t('Press','压合')}</span><button id="rotate">${icon('reset')}${t('Next reading','换读法')}</button>`
    const slider=el<HTMLInputElement>('#action input')
    slider.oninput=()=>{slider.style.setProperty('--value',slider.value+'%');s.setPressure(Number(slider.value)/100)}
    el('#rotate').onclick=()=>{
      if(!s.words.length)return
      s.focus[s.slot]=(s.focus[s.slot]+1)%s.words.length;s.transition(.66);s.voice.play(s.focus[s.slot]+1)
      el('#keys').setAttribute('aria-label',s.reading)
    }
  }
  if(s.mode==='spatial'){
    const groups=s.phrase.slots.length
    if(!s.focused)action.innerHTML=`<span>${t('Drag to rotate','拖动旋转')}</span>
      ${groups?`<button id="focus">${t('Focus a fork','聚焦分叉')} ${icon('right')}</button>`:''}`
    else action.innerHTML=`<button id="returnSpace">${icon('left')} ${t('All','全部')}</button>
      ${groups>1?`<button id="slot">${t('Fork','分叉')} ${s.slot+1} / ${groups} ${icon('right')}</button>`:''}
      ${s.vec?`<button id="discover">${t('Nearby words','附近的词')} ${icon('up')}</button>`:modelButton()}`
    if(el('#focus'))el('#focus').onclick=()=>s.setSlot(s.slot)
    if(el('#slot'))el('#slot').onclick=()=>s.setSlot((s.slot+1)%groups)
    if(el('#discover'))el('#discover').onclick=()=>showMode('mix')
  }
  if(s.mode==='mix'){
    action.innerHTML=`<button id="returnSpace">${icon('left')} ${t('Fork','分叉')}</button>
    <span class="hint">${t('Drag the cross to blend','拖动十字混合')}</span>
    <button id="panel">${t('List','词表')} ${icon('up')}</button><button id="reset">${icon('reset')}${t('Equal weights','等权')}</button>`
    el('#reset').onclick=()=>{s.center();s.voice.play(3)}
    el('#panel').onclick=()=>{panel=!panel;near.hidden=!panel;renderRanks(true)}
    if(panel)renderRanks(true)
  }
  if(el('#returnSpace'))el('#returnSpace').onclick=()=>{panel=false;near.hidden=true;s.back()}
  bindModel()
  if(p.id==='draft'&&ready&&get('inference')==='on'&&work==='idle')infer()
}
function renderRanks(force=false){
  if(s.mode!=='mix'||near.hidden)return
  if(!s.vec){rank.replaceChildren();rowCount=0;suggestion.textContent=t('Waiting for word vectors','等待词向量');return}
  const group=s.piece.shelf
  const candidates=s.wide||group==='all'?lexicon:shelves[group]
  const list=s.ranked
  const n=s.compact?(s.H<480?2:3):s.H<285?3:s.H<430?4:5
  if(force||rowCount!==n){
    el('#sort').innerHTML=(group==='all'?t('All','全部'):s.wide?t('All words','全部词'):t('Theme','主题词'))+' · '+candidates.length+(group==='all'?'':icon('down'))
    el<HTMLButtonElement>('#sort').disabled=group==='all'
    rank.innerHTML=Array.from({length:n},()=>`<button class="rankRow"><span class="word"></span><span class="micro"></span></button>`).join('')
    rowCount=n
    all('.rankRow').forEach(b=>{
      b.onpointerenter=()=>{vecInspect=b.dataset.word||'';inspect()}
      b.onpointerleave=()=>{vecInspect='';inspect()}
      b.onclick=()=>{const word=b.dataset.word!;selection=word===selection?'':word;s.voice.play(4);renderRanks()}
    })
  }
  const nodes=all('.rankRow')
  list.slice(0,n).forEach(({word,score},i)=>{
    const b=nodes[i]
    b.dataset.word=word
    const a=b.firstElementChild!
    a.textContent=word;a.classList.toggle('cjk',han(word))
    b.lastElementChild!.textContent=score.toFixed(3)
    b.setAttribute('aria-pressed',String(word===selection))
  })
  if(selection){
    const word=selection
    const copy=translations[word]?.[zh]??word
    suggestion.innerHTML=`<span>${safe(s.sample(word))}</span><span>${safe(copy)} · ${list.find(x=>x.word===word)?.score.toFixed(3)??''}</span><button id="insert">${t('Add','加入')} “${safe(word)}” ${icon('up')}</button>`
    el('#insert').onclick=()=>{panel=false;near.hidden=true;s.insertNeighbor(word)}
  }else{
    const hint=t('Cosine similarity · Pick a word to try it','余弦相似度 · 点选候选词试写')
    if(suggestion.textContent!==hint)suggestion.textContent=hint
  }
}
function inspect(){
  const word=vecInspect||s.current.word
  const vec=s.bank.get(word)||(word?s.bank.get(word.replace(/^[\s,.!，。！？]+|[\s,.!，。！？]+$/g,'')):s.mode==='mix'?s.vec:undefined)
  probe.hidden=!(vec&&(word||s.mode==='mix'))
  if(!vec||probe.hidden)return
  el('#probeWord').textContent=word||t('Blend','混合')
  el('#dims').textContent='384 D · '+Array.from(vec.slice(0,3),x=>x.toFixed(3)).join('  ')
}
function chooseFont(sans:boolean,remember=false){
  chooseFace(sans)
  if(remember)set('face',sans?'sans':'serif')
  el('#font').setAttribute('aria-pressed',String(sans))
  s.unpin();s.resize()
}
el('#font').onclick=()=>chooseFont(!isSans(),true)
let hideClock:number
function controls(){
  document.body.classList.remove('sleep')
  clearTimeout(hideClock);hideClock=window.setTimeout(()=>{
    if(sheet.open||!near.hidden||el('button:focus-visible')||el('input[type="range"]:focus-visible'))return
    document.body.classList.add('sleep');s.idle()
  },3900)
}
for(const evt of ['pointermove','pointerup','pointerdown','keydown','focusin'])window.addEventListener(evt,controls,{passive:true})
sheet.addEventListener('close',controls)
s.stage.addEventListener('pointerdown',()=>{panel=false;near.hidden=true})
s.onPersist=p=>{
  history.replaceState(null,'','#'+p.id)
  if(p.id==='draft'&&!remember(p))toast(t('Local saving is unavailable. Export a copy.','无法本地保存，请导出一份。'))
}
s.onSuggestion=word=>{
  const score=s.ranked.find(x=>x.word===word)?.score
  const gloss=translations[word]?.[zh]
  open(`<div class="micro">384 D  /  cos  ${score?.toFixed(4)??'—'}</div><h2>${safe(word)}</h2>
  <p>${safe(gloss||t('Nearby in this vocabulary','这组词在当前词表中的近邻'))}</p>
  <blockquote>${safe(s.sample(word))}</blockquote>
  <div class="actions"><button id="back" class="subtle">${t('Back','返回')}</button><button id="fork" class="primary">${t('Add to this branch','加入这处分叉')} ${icon('right')}</button></div>`)
  el('#back').onclick=close;el('#fork').onclick=()=>{close();s.insertNeighbor(word)}
}
el('#sort').onclick=()=>{selection='';s.wide=!s.wide;s.updateBlend(true);renderRanks(true)}
s.onUpdate=()=>{update();inspect()}
s.onInspect=inspect
s.onBlend=()=>{renderRanks();inspect()}
window.addEventListener('keydown',e=>{
  if(sheet.open||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.isComposing||e.altKey)return
  if(e.metaKey||e.ctrlKey){
    if(e.key.toLowerCase()==='z'){e.preventDefault();s.undo(e.shiftKey)}
    return
  }
  if(e.key==='Escape'){if(!panel)s.back();panel=false;near.hidden=true}
  if(e.key.toLowerCase()==='f')chooseFont(!isSans(),true)
  if(e.key==='w'||e.key==='W'){e.preventDefault();fresh();return}
  if(/^[1-4]$/.test(e.key))showMode(modes[Number(e.key)-1])
  if(e.key==='Enter'&&s.mode==='branch'&&e.target===document.body){e.preventDefault();s.write({x:s.W*.46,y:s.H*.5})}
  if(e.key.startsWith('Arrow')){
    const x=+(e.key==='ArrowRight')-(+(e.key==='ArrowLeft'))
    const y=+(e.key==='ArrowDown')-(+(e.key==='ArrowUp'))
    e.preventDefault()
    if(s.mode==='mix')s.shift(x,y)
    else if(x)go(x)
  }
})
window.addEventListener('hashchange',()=>change(findPiece(location.hash.slice(1))))
async function load(){
  failed=false
  try{
    const response=await fetch('./lexicon.f32?v=0.2.0')
    if(!response.ok)throw Error('lexicon')
    const buffer=new Float32Array(await response.arrayBuffer())
    mean=indexEmbeddings(buffer,s.bank)
    ready=true;s.updateBlend()
  }catch{failed=true;toast(t('Could not open the vocabulary.','词表未能载入。'))}
  update();inspect()
}
drawUI(zh);soundLabel();update();chooseFont(isSans());controls()
void load()
void Promise.all(['EW Roman','EW Italic','Figtree Variable','IBM Plex Mono','Noto Serif SC'].map(name=>document.fonts.load('400 40px "'+name+'"',name==='Noto Serif SC'?'绿':'Word'))).then(()=>s.resize())
document.fonts.addEventListener('loadingdone',()=>s.resize())

