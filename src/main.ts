import './style.css'
import {Dictation} from './dictation.ts'
import type {Spoken} from './audio.ts'
import {isProse,suggestRepair} from './revision.ts'
import {gsap} from 'gsap'
import {pieces,translatedRate,sourceOf} from './pieces.ts'
import type {Piece} from './pieces.ts'
import {Stage,modes} from './stage.ts'
import type {Mode} from './stage.ts'
import {cleanBreaths,parsePhrase} from './logic.ts'
import type {Vec} from './logic.ts'
import {el,all,get,set,two,drawUI,icon,toast,safe} from './ui.ts'
import {chooseFace,isSans,han} from './ink.ts'
import {writeSheet,exportSheet,personal,versions,remember,keepUnplaced} from './studio.ts'
import {translations} from './words.ts'
import {scopes,candidates} from './candidates.ts'
import type {Scope} from './candidates.ts'
import {centered,indexEmbeddings} from './embeddings.ts'
let mean:Vec

let zh=Number((get('lang')||navigator.language).startsWith('zh'))
const t=(en:string,cn:string)=>zh?cn:en
const sheet=el<HTMLDialogElement>('#sheet')
const findPiece=(hash:string)=>{
  if(hash==='speed-zh')return translatedRate
  if(hash==='draft'){
    const v=versions().at(0)
    if(v)try{if(!v.board&&!isProse(v.script))parsePhrase(v.script);return personal(v.script,v.line,v.board,v.selection,v.sourceId)}catch{}
  }
  return pieces.find(p=>p.id===hash)??pieces[0]
}
chooseFace(get('face')!=='serif')
const s=new Stage(findPiece(location.hash.slice(1)))
const voice=new Dictation(s,t)
s.trim=get('trim')!=='off'
s.autoBranch=get('automatic')!=='off'
const savedScope=get('scope') as Scope
s.configure(scopes.includes(savedScope)?savedScope:'all',Number(get('spread'))||.72)
const action=el('#action'),detail=el('#detail'),probe=el('#probe')
const near=el('#neighbors'),suggestion=el('#suggestion'),rank=el('#rank')
let worker:Worker|undefined,work='idle',progress=0,ready=false,failed=false
const panels=new ResizeObserver(()=>{
  const menu=sheet.open?sheet:near.hidden?undefined:near
  s.cover(menu?.getBoundingClientRect())
})
panels.observe(near);panels.observe(sheet)
let panel=false,selection='',vecInspect='',rowCount=0
const paths=(p:Piece)=>p.links?.map(([n,u])=>`<a href="${safe(u)}" target="_blank" rel="noreferrer">${safe(n)}${icon('up')}</a>`).join('')??''
function open(body:string,cls=''){
  if(sheet.open)sheet.querySelector('video')?.pause()
  near.hidden=true;panel=false
  s.pause(true)
  const dock=cls||(/id="draft"/.test(body)?'editor':'utility')
  const anchor=el(dock==='library'||dock==='credit'?'#selector':dock==='utility'?'#utils':'#info').getBoundingClientRect()
  sheet.className=dock
  sheet.style.setProperty('--anchor-top',anchor.bottom+11+'px')
  sheet.style.setProperty('--anchor-bottom',innerHeight-anchor.top+7+'px')
  sheet.style.setProperty('--anchor-left',anchor.left+6+'px')
  sheet.style.setProperty('--anchor-width',Math.ceil(anchor.width)+24+'px')
  el('#sheetContent').innerHTML=body
  sheet.setAttribute('aria-label',sheet.querySelector('h2,.micro')?.textContent||'Elseword')
  if(!sheet.open)sheet.showModal()
  if(!['film','editor'].includes(dock))s.pause(false)
  sheet.scrollTop=0
  gsap.killTweensOf(sheet)
  if(!s.stopMotion)gsap.fromTo(sheet,{y:['library','credit','utility'].includes(dock)?5:-5},{y:0,duration:.24,ease:'power3.out'})
}
function close(){
  sheet.querySelector('video')?.pause()
  sheet.close()
}
sheet.addEventListener('close',()=>{
  if(sheet.open)return
  el('#sheetContent').replaceChildren()
  s.cover()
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
const collectionIndex=(id:string)=>pieces.findIndex(p=>p.id===(id==='speed-zh'?'speed':id))
function go(n:number){
  const i=collectionIndex(s.piece.id)
  change(pieces[((i<0?(n>0?-1:0):i)+n+pieces.length)%pieces.length])
}
el('#next').onclick=()=>go(1)
el('#prev').onclick=()=>go(-1)
el('#brand').onclick=()=>change(pieces[0],'branch')
el('#collection').onclick=()=>{
  const draft=versions()[0]
  const list=draft?[...pieces,personal(draft.script,draft.line,draft.board,draft.selection,draft.sourceId)]:pieces
  open(`<h2>${t('Readings','选段')}</h2>
    <div class="choices">${list.map((p,i)=>`<button class="piece" data-id="${i}" aria-current="${s.piece.id==='draft'?p.id==='draft':i===collectionIndex(s.piece.id)}">
      <span>${safe(p.title[zh])}</span><small>${safe(p.author==='Elseword'?t('Original example','原创示例'):p.author||p.type[zh])}</small><span class="micro">${p.id==='draft'?'✳':two(i+1)}</span></button>`).join('')}</div>`,'library')
  all('[data-id]').forEach(b=>b.onclick=()=>change(list[Number(b.dataset.id)]))
  el('.piece[aria-current=true]')?.scrollIntoView({block:'nearest'})
}
function about(){
  open(`<h2>Elseword</h2>
  <p>${t('You start a sentence. Halfway through, two endings occur to you. Keep both where the thought divided.','说到半句，忽然有了两种结尾。在念头分开的地方，把它们都留下。')}</p>
  <h3>2D</h3>
  <p>${t('Click anywhere to write. Click a word to branch, even inside a branch. Enter commits, Esc cancels. Drag to move. Shift-click starts another group.','点空白落笔，点词分叉，分支里还能再分。回车落字，Esc 放弃。拖动移位，Shift 点按另起一组。')}</p>
  <p>${t('Later additions find an empty line. Arrange previews a reading layout. Switch it off to recover your placements. Settings includes local dictation.','后来写的字另找空行。点「排齐」预览，再点「手写位置」返回。可在设置中启用本机听写。')}</p>
  <h3>3D</h3>
  <p>${t('Drag to turn. Hover to trace a phrase back to the word it changes. Double-click that fork to open it. Drag the cross to mix, Esc to return.','拖动旋转，悬停看分支与它修饰的词。双击这处分叉展开，拖十字调权重，Esc 返回。')}</p>
  <p>${t('Word positions set the turn of the page. Only nearby words use MiniLM similarity. Hover inside an open fork for 12 of 384 coordinates.','词在纸面的位置决定弯转。近邻按 MiniLM 余弦相似度排列。展开后悬停，可看 384 维中的前 12 维。')}</p>
  <h3>${t('Line / Layer','原句 / 叠写')}</h3>
  <p>${t('Line keeps the source. Layer brings a chosen reading together letter by letter. Your drafts stay in this browser.','「原句」保留原文。「叠写」逐字收合一条读法。你的草稿保存在当前浏览器里。')}</p>
  <p class="micro">${t('W New   A Arrange   1–4 Views','W 新写   A 排齐   1–4 视图')}</p>
  <div class="sources"><a href="https://github.com/yuhangchill/elseword${zh?'/blob/main/README.zh-CN.md':''}" target="_blank" rel="noreferrer">${t('Project & sources','项目与出处')} ${icon('up')}</a>
  <a href="https://github.com/yuhangchill/elseword/blob/v1.2.0/SYNTAX.md" target="_blank" rel="noreferrer">${t('Syntax model · UD · CC BY-SA 4.0','句法模型 · UD · CC BY-SA 4.0')} ${icon('up')}</a></div>`,'about')
}
el('#info').onclick=about
function note(){
  const p=sourceOf(s.piece)??s.piece
  const variation=p!==s.piece
  open(`<div class="micro">${p.type[zh]}</div><h2>${p.title[zh]}</h2>
   <div class="help">${p.author==='Elseword'?t('Written for this demo by ChatGPT. The speaker is fictional.','ChatGPT 为演示创作，讲述者为虚构人物。'):p.author}</div>
   <blockquote>${safe(p.line)}</blockquote><p>${p.note[zh]}</p>
   ${variation?`<p>${t('This is the source of your draft. New readings belong to your local copy.','这里展示的是草稿所据的原文。你添加的读法只在本机副本里。')}</p>`:''}
   <div class="sources">${paths(p)}
   ${p.id==='speed'||p.id==='speed-zh'?`<button class="help" id="translation">${p.id==='speed'?t('Read the Chinese adaptation','看中文译例'):t('Read the English original','回到英语原文')} ${icon('right')}</button>`:''}</div>
   <div class="actions"><button id="return" class="secondary">${t('Back','返回')}</button><button class="primary" id="remix">${icon('pen')} ${t('Write a variation','改写一份')}</button></div>`,'credit')
  if(el('#translation'))el('#translation').onclick=()=>change(p.id==='speed'?translatedRate:findPiece('speed'),'branch')
  el('#return').onclick=close
  el('#remix').onclick=()=>writer(personal(s.piece.script,s.piece.line,s.piece.board,s.focus,sourceOf(s.piece)?.id))
}
const writer=(p?:Piece)=>writeSheet(s,t,open,piece=>change(piece,'branch'),p)
function fresh(){
  if(!s.nodes.length&&s.piece.id==='draft')return
  change(personal('','',[]),'branch')
}
el('#write').onclick=fresh
el('#save').onclick=()=>exportSheet(s,t,open)
el('#watch').onclick=()=>{
  open(`<video playsinline controls preload="metadata" aria-label="Elseword" src="./elseword.mp4?v=1.2.0"></video>`,'film')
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
  if(view==='branch'&&s.mode==='branch'){if(s.auto)s.arrange();return}
  if(view!==s.mode){vecInspect='';selection='';s.show(view)}
}
all('[data-view]').forEach(b=>b.onclick=()=>showMode(b.dataset.view as Mode))
function settings(){
  const labels=[t('English only','仅英文'),t('English and Chinese','中文和英文'),t('All languages','不限语言')]
  open(`<h2>${t('Settings','设置')}</h2>
    <h3>${t('Interface','界面语言')}</h3>
    <div class="options">${['English','中文'].map((name,i)=>`<button data-language="${i}" aria-pressed="${zh===i}">${name}</button>`).join('')}</div>
    <h3>${t('Nearby words','附近的词')}</h3>
    <div class="options">${scopes.map((id,i)=>`<button data-scope="${id}" aria-pressed="${s.scope===id}">${labels[i]}</button>`).join('')}</div>
    <label for="spread">${t('Axis scale','坐标轴范围')}<output class="micro" for="spread">${Math.round(s.spread*100)}%</output></label>
    <input id="spread" type="range" min="50" max="100" step="1" value="${Math.round(s.spread*100)}">
    <h3>${t('While writing','落笔时')}</h3>
    <div class="options">
      <button id="trimLive" aria-pressed="${s.trim}">${t('Trim fillers','去掉气口')}</button>
      <button id="autoBranch" aria-pressed="${s.autoBranch}">${t('Branch on restarts','改口时自动分叉')}</button>
    </div>
    <h3>${t('On-device dictation','本机听写')}</h3>
    <div class="options speech">${['','english','chinese'].map((lang,i)=>`<button data-voice="${lang}" aria-pressed="${voice.language===lang}">${[t('Off','关'),'English','中文'][i]}</button>`).join('')}</div>
    <p id="voiceStatus">${voice.description}</p>
    `,'settings')
  voice.render()
  el('#trimLive').onclick=()=>{
    s.trim=!s.trim;set('trim',s.trim?'on':'off');el('#trimLive').setAttribute('aria-pressed',String(s.trim))
  }
  el('#autoBranch').onclick=()=>{
    s.autoBranch=!s.autoBranch;set('automatic',s.autoBranch?'on':'off');el('#autoBranch').setAttribute('aria-pressed',String(s.autoBranch))
  }
  all('[data-voice]').forEach(b=>b.onclick=()=>{
    const lang=b.dataset.voice as Spoken|''
    voice.configure(lang)
    all('[data-voice]').forEach(a=>a.setAttribute('aria-pressed',String(a===b)))
  })
  all('[data-language]').forEach(b=>b.onclick=()=>{
    zh=Number(b.dataset.language);set('lang',zh?'zh':'en')
    drawUI(zh);soundLabel();update();inspect();settings()
    el(`[data-language="${zh}"]`).focus({preventScroll:true})
  })
  all('[data-scope]').forEach(b=>b.onclick=()=>{
    const value=b.dataset.scope as Scope
    set('scope',value);selection='';vecInspect=''
    s.configure(value,s.spread)
    all('[data-scope]').forEach(a=>a.setAttribute('aria-pressed',String(a===b)))
  })
  const slider=el<HTMLInputElement>('#spread')
  slider.oninput=()=>{
    const scale=Number(slider.value)/100
    el('.settings output').textContent=slider.value+'%'
    set('spread',String(scale));s.configure(s.scope,scale)
  }
}
el('#settings').onclick=settings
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
  const p=s.piece,i=collectionIndex(p.id)
  document.body.dataset.mode=s.mode
  voice.render()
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
  const base=sourceOf(p)
  const byline=p.id==='draft'&&base?t('Source · ','原句 · ')+(base.author==='Elseword'?t('Elseword','叠言原创'):base.author):
    p.author==='Elseword'?t('Original · Elseword','原创示例 · 叠言'):p.author||t('Local draft','本机草稿')
  detail.innerHTML=`<button id="source">${byline} ${icon('info')}</button>`
  el('#source').onclick=note
  const touch=matchMedia('(hover:none)').matches
  if(s.mode==='branch'){
    const type=s.auto?t('Reading layout','整理预览'):t('Click a word to branch','点一个词分叉')
    const proposal=p.id==='draft'&&s.nodes.length===1?suggestRepair(p.line,s.trim):undefined
    action.innerHTML=`${!touch&&!empty?'<span class="hint">'+type+'</span>':''}
      ${p.id!=='draft'?`<button id="replay">${icon('reset')}${t('Replay','重读')}</button>`:''}
      <button id="text">${t('Text','文本')}</button>
      ${proposal?`<button id="tryRepair">${proposal.kind==='parallel'?t('Compare clauses','试拆并列'):t('Show revision','试拆改口')}</button>`:''}
      ${!empty&&p.id==='draft'?`<button id="group" aria-pressed="${s.newGroup}">${s.newGroup?t('Click to place','点按落字'):t('New group','另起一组')}</button>`:''}
      ${!empty&&p.id==='draft'?`<button id="arrange" aria-pressed="${s.auto}">${s.auto?t('As written','手写位置'):t('Arrange','排齐')}</button>`:''}
      ${s.canUndo?`<button id="undoPlace" aria-label="${t('Undo','撤销')}" title="${t('Undo','撤销')}">${icon('reset')}</button>`:''}`
    if(el('#replay'))el('#replay').onclick=()=>s.replay()
    if(proposal)el('#tryRepair').onclick=()=>writer(personal(proposal.script,proposal.original))
    el('#text').onclick=()=>writer()
    if(el('#arrange'))el('#arrange').onclick=()=>s.arrange()
    if(el('#group'))el('#group').onclick=()=>s.independent()
    if(el('#undoPlace'))el('#undoPlace').onclick=()=>s.undo()
  }
  if(s.mode==='line'){
    const n=s.sources.length
    const cycle=n>1?`<button id="cycleSource">${t('Original','原话')} ${s.sourceIndex+1} / ${n} ${icon('right')}</button>`:''
    action.innerHTML=cycle+(cleanBreaths(s.currentSource)!==s.currentSource?`<button id="trim">${s.clean?icon('reset')+t('Restore original','还原口述'):t('Trim fillers','去掉气口')+icon('right')}</button>`:
      `<button id="unfurl">${t('Unfold the line','展开分叉')} ${icon('branch')}</button>`)
    if(n>1)el('#cycleSource').onclick=()=>{s.sourceIndex=(s.sourceIndex+1)%n;s.clean=false;s.show('line',true)}
    if(el('#trim'))el('#trim').onclick=()=>{s.clean=!s.clean;s.show('line',true)}
    if(el('#unfurl'))el('#unfurl').onclick=()=>showMode('branch')
  }
  if(s.mode==='layer'){
    action.innerHTML=`<span>${t('Spread','展开')}</span><input type="range" min="0" max="100" value="${Math.round(s.pressure*100)}" aria-label="${t('Layer pressure','叠写压力')}" style="--value:${s.pressure*100}%"><span>${t('Press','压合')}</span><button id="rotate">${icon('reset')}${t('Next reading','换读法')}</button>`
    const slider=el<HTMLInputElement>('#action input')
    slider.oninput=()=>{slider.style.setProperty('--value',slider.value+'%');s.setPressure(Number(slider.value)/100)}
    el('#rotate').onclick=()=>{
      if(!s.words.length)return
      // Advance the last fork first. A paired historical reading can move
      // from the final wording straight back to the earliest wording.
      for(let i=s.focus.length-1;i>=0;i--){
        s.focus[i]=(s.focus[i]+1)%s.phrase.slots[i].length
        if(s.focus[i])break
      }
      s.transition(.79,'none');s.voice.play(s.focus[s.slot]+1)
      el('#keys').setAttribute('aria-label',s.reading)
    }
  }
  if(s.mode==='spatial'){
    const any=s.phrase.slots.some(words=>words.length>1)
    action.innerHTML=`<span>${t('Drag to rotate','拖动旋转')}</span>${any?`<span>${touch?t('Double-tap a fork','轻点两次展开分叉'):t('Double-click a fork','双击展开分叉')}</span>`:''}`
  }
  if(s.mode==='mix'){
    action.innerHTML=`<button id="returnSpace">${icon('left')} ${t('Browse','浏览')}</button>`+
      (s.vec?`<span class="hint">${t('Drag the cross to blend','拖动十字混合')}</span>
      <button id="panel">${t('Nearby words','附近的词')} ${icon('up')}</button><button id="reset">${icon('reset')}${t('Equal weights','等权')}</button>`:modelButton())
    if(el('#reset'))el('#reset').onclick=()=>{s.center();s.voice.play(3)}
    if(el('#panel'))el('#panel').onclick=()=>{panel=!panel;near.hidden=!panel;renderRanks(true)}
    if(panel)renderRanks(true)
  }
  if(el('#returnSpace'))el('#returnSpace').onclick=()=>{panel=false;near.hidden=true;s.back()}
  bindModel()
  if(s.inspectable&&p.id==='draft'&&ready&&get('inference')==='on'&&work==='idle')infer()
}
function renderRanks(force=false){
  if(s.mode!=='mix'||near.hidden)return
  if(!s.vec){rank.replaceChildren();rowCount=0;suggestion.textContent=t('Waiting for word vectors','等待词向量');return}
  const group=s.theme==='all'||candidates(s.theme,s.scope)===candidates('all',s.scope)?'all':s.theme
  const count=s.pool.length
  const list=s.ranked
  const n=Math.min(list.length,s.compact?(s.H<480?2:3):s.H<285?3:s.H<430?4:5)
  if(force||rowCount!==n){
    el('#sort').innerHTML=(group==='all'?t('All','全部'):s.wide?t('All words','全部词'):t('Theme','主题词'))+' · '+count+(group==='all'?'':icon('down'))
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
  if(selection&&!list.some(a=>a.word===selection))selection=''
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
  probe.hidden=!s.inspectable||!(vec&&(word||s.mode==='mix'))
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
    if(voice.busy||sheet.open||!near.hidden||el('button:focus-visible')||el('input[type="range"]:focus-visible'))return
    document.body.classList.add('sleep');s.idle()
  },3900)
}
for(const evt of ['pointermove','pointerup','pointerdown','keydown','focusin'])window.addEventListener(evt,controls,{passive:true})
sheet.addEventListener('close',controls)
s.stage.addEventListener('pointerdown',()=>{panel=false;near.hidden=true})
s.onOverflow=raw=>{
  toast(keepUnplaced(raw)?t('No clear line here. Your words are saved in Text.','没有空行，文字已留在「文本」里。'):
    t('Open Text to recover these words before leaving the page.','离开网页前，请到「文本」取回这段文字。'))
}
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
  if(sheet.open||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.isComposing)return
  if(e.altKey&&e.key==='Enter'&&s.mode==='branch'){e.preventDefault();if(!e.repeat)void voice.toggle();return}
  if(e.altKey)return
  if(e.metaKey||e.ctrlKey){
    if(e.key.toLowerCase()==='z'){e.preventDefault();s.undo(e.shiftKey)}
    return
  }
  if(e.key.toLowerCase()==='a'&&s.piece.id==='draft'&&s.mode==='branch'&&s.nodes.length){e.preventDefault();s.arrange();return}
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
    const response=await fetch('./lexicon.f32?v=1.2.0')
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

