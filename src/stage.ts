import {anchorFor,attachWord,wordAt} from './selection.ts'
import type {Span} from './selection.ts'
import {readIn,scoreReading} from './reading.ts'
import {gsap} from 'gsap'
import {drawGlyph,face,hits,hitWord,lineLayout,measure,motion,pointSize,han,leading,isSans} from './ink.ts'
import type {Layout,Glyph} from './ink.ts'
import {clamp,combine,equal,mid,cleanBreaths,closest,flatten} from './logic.ts'
import type {Phrase,Vec,XY} from './logic.ts'
import {arrange,asPhrase,addAt,copy,flat,group,layered,restoreStops,serialize,setup,typeset} from './plane.ts'
import type {Placed} from './plane.ts'
import {scene,projection,lexemes,vectorTag,exclusions,influences,mixLabel,mixReadout,textLabel,project,weighted} from './space.ts'
import type {Projection,Neighbor,Camera} from './space.ts'
import {el,Voice} from './ui.ts'
import type {Piece} from './pieces.ts'
import {tokenize} from './model.ts'
import {lexicon,shelves} from './words.ts'
export type Mode='line'|'branch'|'spatial'|'layer'|'mix'
export const modes:Mode[]=['line','branch','spatial','layer']
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
const blank=():Layout=>({glyphs:[]})
const camera=():Camera=>({yaw:.46,pitch:.19,zoom:1})
const distance=(p:XY,q:XY)=>Math.hypot(p.x-q.x,p.y-q.y)
const onGlyph=(g:Glyph,p:XY,pad=5)=>!!hitWord(g,p,pad)
type Snapshot={piece:Piece,nodes:Placed[],focus:number[],slot:number}
type Gesture={p:XY,last:XY,hit?:Glyph,anchor?:XY,range?:Span,blend:boolean,moved:boolean,shift:boolean,at:number}
export class Stage{
  canvas=el<HTMLCanvasElement>('#paper')
  c=this.canvas.getContext('2d')!
  keys=el('#keys')
  voice=new Voice()
  stage=el('#stage')
  mode:Mode='branch'
  piece:Piece
  phrase:Phrase={slots:[],chunks:[]}
  nodes:Placed[]=[]
  focus:number[]=[]
  slot=0
  focused=false
  auto=false
  clean=false
  wide=false
  pressure=1
  weights:number[][]=[]
  bank=new Map<string,Vec>()
  vec?:Vec
  W=0;H=0;dpr=1;compact=false
  shown:Layout=blank()
  ranked:Neighbor[]=[]
  private cam=camera()
  private projected?:ReturnType<typeof scene>
  private cloud:Projection[]=[]
  private near:Glyph[]=[]
  private aligned?:Placed[]
  private paper?:Layout
  private target?:Layout
  private travel?:ReturnType<typeof motion>
  private spaceKey=''
  private preview?:Layout
  private handle?:XY
  private draggingPoint?:XY
  private from:Layout=blank()
  private tween={t:1,intro:1}
  private score?:ReturnType<typeof scoreReading>
  private paused=false
  private animation=0
  private lastFrame=0
  private velocity={x:0,y:0}
  private drag?:Gesture
  private hovered?:Glyph
  private editing?:{input:HTMLInputElement,caret:HTMLElement,x:number,y:number,left:number,newGroup:boolean,range?:Span,pending?:{nodes:Placed[],node:Placed,text:string}}
  private past:Snapshot[]=[]
  private future:Snapshot[]=[]
  private freshGroup=false
  onUpdate=()=>{}
  onInspect=()=>{}
  onBlend=()=>{}
  onPersist=(_p:Piece)=>{}
  onSuggestion=(_word:string)=>{}
  constructor(piece:Piece){
    this.piece=piece
    this.resize()
    this.setPiece(piece)
    new ResizeObserver(()=>this.resize()).observe(this.stage)
    this.listen()
    this.reveal()
  }
  get words(){return this.phrase.slots[this.slot]||[]}
  get vectors(){return this.words.map(w=>this.bank.get(w))}
  get inspectable(){return this.is3D&&this.focused}
  get current(){const g=this.inspectable?this.hovered:undefined;return {word:g?.text??'',id:g?.id??''}}
  get line(){return this.clean?cleanBreaths(this.piece.line):this.piece.line}
  get stopMotion(){return reduced.matches}
  get is3D(){return this.mode==='spatial'||this.mode==='mix'}
  get newGroup(){return this.freshGroup}
  get allWords(){
    const content=this.nodes.map(n=>n.text).filter(s=>/[\p{L}\p{N}]/u.test(s))
    return [...new Set([...this.words,...content,...content.flatMap(tokenize)])]
  }
  get reading(){return serialize(this.nodes,this.focus)}
  get display(){return this.auto?(this.aligned??=arrange(this.c,this.nodes,this.W,this.H)):this.nodes}
  private invalidate(){
    this.aligned=undefined;this.paper=undefined;this.travel=undefined;this.target=undefined
    this.projected=undefined;this.spaceKey=''
  }
  private get base(){return this.paper??=flat(this.c,this.display,this.W,this.H)}
  private freezePlacement(){
    if(this.auto){this.nodes=copy(this.display);this.auto=false;this.onUpdate()}
  }
  get canUndo(){return this.past.length>0}
  private setPiece(piece:Piece){
    this.piece=piece
    this.nodes=piece.board?this.fit(copy(piece.board)):setup(this.c,piece.script,this.W,this.H)
    this.slot=0;this.auto=false;this.clean=false;this.freshGroup=false;this.wide=false;this.focused=false
    this.cam=camera();this.velocity={x:0,y:0}
    this.focus=asPhrase(this.nodes).slots.map((w,i)=>piece.selection?.[i]??piece.focus??mid(w.length))
    this.refresh()
  }
  private refresh(){
    this.invalidate()
    this.phrase=asPhrase(this.nodes)
    this.slot=clamp(this.slot,0,Math.max(this.phrase.slots.length-1,0))
    this.focus=this.phrase.slots.map((a,i)=>clamp(this.focus[i]??0,0,a.length-1))
    this.weights=this.phrase.slots.map(w=>equal(w.length))
    this.updateBlend(true)
    this.accessible()
  }
  change(piece:Piece,mode:Mode='branch'){
    this.finish();this.unpin()
    this.past=[];this.future=[]
    this.setPiece(piece)
    this.mode=mode==='mix'?'spatial':mode
    if(!this.nodes.length)this.mode='branch'
    this.reveal()
    this.onUpdate()
  }
  replay(){
    this.unpin();this.reveal(true)
  }
  private reveal(full=false){
    gsap.killTweensOf(this.tween)
    this.from=blank()
    Object.assign(this.tween,{t:1,intro:this.stopMotion?1:0})
    this.score=this.mode==='branch'&&(!this.piece.board||full)?scoreReading(this.plane()):undefined
    const duration=this.score?this.score.duration*(full?1.15:1):0
    gsap.to(this.tween,{intro:1,duration:this.stopMotion?0:duration,ease:'none',onUpdate:()=>this.wake()})
    this.wake()
  }
  show(mode:Mode,hard=false){
    if(this.mode===mode&&!hard)return
    if(!this.nodes.length&&mode!=='branch')return
    this.finish();this.unpin()
    const spatial=this.is3D
    if(mode==='mix'&&(!this.focused||!this.vec))return
    this.mode=mode
    if(!this.is3D||!spatial){this.focused=false;this.velocity={x:0,y:0}}
    if(!spatial&&this.is3D)this.cam=camera()
    if(mode==='mix'){this.velocity={x:0,y:0};this.updateBlend(true)}
    this.freshGroup=false
    this.canvas.style.cursor=mode==='branch'?'text':this.is3D?'grab':'default'
    this.transition(hard?.48:.71)
    this.onUpdate()
  }
  transition(duration=.8,ease='power2.inOut'){
    gsap.killTweensOf(this.tween)
    this.from=this.shown
    this.target=undefined;this.travel=undefined;this.spaceKey=''
    this.tween.t=0;this.tween.intro=1
    gsap.to(this.tween,{t:1,duration:this.stopMotion?0:duration,ease,onUpdate:()=>this.wake()})
    this.wake()
  }
  private fit(nodes:Placed[]){
    const [w,h,sans]=nodes[0]?.frame??[]
    if(!w||!h)return restoreStops(this.c,nodes,this.W,this.H)
    if(nodes.some(n=>n.manual)||!nodes.some(n=>n.flow||n.parent))return nodes
    if(w===this.W&&h===this.H&&sans===isSans())return nodes
    return arrange(this.c,nodes,this.W,this.H)
  }
  resize(){
    const W=this.stage.clientWidth,H=this.stage.clientHeight
    if(!W||!H||this.editing||(this.W&&this.H&&(W<230||H<210)))return
    const sizeChanged=this.W!==W||this.H!==H
    this.invalidate()
    this.W=W;this.H=H;this.dpr=Math.min(devicePixelRatio||1,2.5)
    this.compact=W<720||H<W*.42
    this.canvas.width=Math.round(W*this.dpr);this.canvas.height=Math.round(H*this.dpr)
    this.c.setTransform(this.dpr,0,0,this.dpr,0,0)
    if(this.nodes.length&&!this.editing&&!this.drag){
      if(!this.piece.board)this.nodes=setup(this.c,this.piece.script,W,H)
      else this.nodes=this.fit(copy(this.piece.board))
      if(sizeChanged&&this.tween.t<1){
        this.from=blank();this.tween.t=1
        gsap.killTweensOf(this.tween,'t')
      }
    }
    this.wake()
  }
  pause(value:boolean){
    this.paused=value
    if(!value)this.wake()
    else {this.unpin();this.velocity={x:0,y:0}}
  }
  private wake(){
    if(this.animation||this.paused)return
    this.animation=requestAnimationFrame(t=>{
      this.animation=0
      if(this.paused)return
      const dt=clamp((t-this.lastFrame)/1000,.0001,.045)
      this.lastFrame=t
      if(!this.drag&&this.is3D&&!this.stopMotion){
        this.cam.yaw+=this.velocity.x*dt
        this.cam.pitch=clamp(this.cam.pitch+this.velocity.y*dt,-1.36,1.36)
        this.velocity.x*=Math.exp(-6.1*dt);this.velocity.y*=Math.exp(-6.1*dt)
      }
      this.draw(t/1000,dt)
      if(this.is3D&&!this.stopMotion&&(Math.hypot(this.velocity.x,this.velocity.y)>.006))this.wake()
    })
  }
  private plane():Layout{
    const {c,W,H}=this
    if(this.preview)return this.preview
    if(this.target)return this.target
    const start=this.base.glyphs[0]
    if(this.mode==='line')return this.target=lineLayout(c,this.phrase,this.line,W,H,start?start.x-start.w/2:undefined)
    if(this.mode==='layer')return this.target=layered(c,this.display,W,H,this.focus,this.pressure)
    return this.base
  }
  private draw(time:number,_dt:number){
    const {W,H,c,tween:k,mode}=this
    c.fillStyle='#000';c.fillRect(0,0,W,H)
    if(this.is3D){
      const key=[this.cam.yaw,this.cam.pitch,this.cam.zoom,this.slot,this.focused,mode].join('/')
      if(!this.projected||key!==this.spaceKey){
        this.projected=scene(c,this.display,W,H,this.cam,this.slot,+this.focused,+(mode==='mix'),this.base)
        this.spaceKey=key;this.travel=undefined
      }
    }else this.projected=undefined
    const view=this.projected
    const target=view?{glyphs:view.labels}:this.plane()
    const next=k.t===1?target:(this.travel??=motion(this.from,target))(k.t)
    this.shown=k.intro===1||!this.score?next:readIn(next,this.score,k.intro*this.score.duration)
    const labels=this.shown.glyphs
    this.near=[];this.handle=undefined
    if(view&&mode==='mix'&&this.vec&&view.anchors.length&&k.t>.85){
      const weights=this.weights[this.slot]
      const p=this.handle=this.draggingPoint??project(weighted(view.anchors,weights),this.cam,W,H)
      const top=mixLabel(c,p,this.ranked,this.vec,W,H,labels)
      const avoid=exclusions(labels,top,p,this.slot)
      this.near=lexemes(c,this.cloud,this.ranked,view.anchors,this.cam,W,H,time,avoid,1,true)
      for(const g of this.near)drawGlyph(c,g)
      if(top){
        mixReadout(c,top,p,this.vec,this.ranked[0].score,1)
        this.near.push(top)
      }
      for(const g of labels.filter(g=>g.slot===this.slot)){
        const w=weights[g.index]
        textLabel(c,Math.round(w*100)+'%',g.x,g.y+g.h*.57+8,.66,9,'center')
      }
    }
    for(const g of labels)drawGlyph(c,g)
    const hover=this.hovered
    if(this.inspectable&&hover&&!this.drag&&!this.editing&&k.t===1){
      const v=this.bank.get(hover.text)
      if(v&&hover.id!=='suggested')vectorTag(c,hover,v,W,H,1,this.ranked.find(r=>r.word===hover.text)?.score,labels)
    }
  }
  updateBlend(reseed=false){
    const vectors=this.vectors
    if(!vectors.length||vectors.some(v=>!v)){
      this.vec=undefined;this.ranked=[];this.cloud=[];this.wake();return
    }
    this.vec=combine(vectors as Vec[],this.weights[this.slot]??equal(vectors.length))
    const keys=this.wide||this.piece.shelf==='all'?lexicon:shelves[this.piece.shelf]
    this.ranked=closest(this.vec,this.bank,keys,this.words)
    if(this.mode==='mix'&&(reseed||!this.cloud.length||this.ranked.slice(1,7).some(r=>!this.cloud.some(x=>x.word===r.word))))
      this.cloud=projection(vectors as Vec[],this.ranked,this.bank)
    this.wake();this.onBlend()
  }
  center(){
    this.weights[this.slot]=equal(this.words.length)
    this.draggingPoint=undefined;this.updateBlend(true)
  }
  private mixAt(p:XY){
    const view=this.projected
    if(!view?.anchors.length)return
    const points=view.anchors.map(v=>project(v,this.cam,this.W,this.H))
    this.draggingPoint={x:clamp(p.x,12,this.W-12),y:clamp(p.y,38,this.H-62)}
    this.weights[this.slot]=influences(points,this.draggingPoint,view.mid)
    this.updateBlend()
  }
  shift(x:number,y:number){
    if(!this.handle)return
    const step=Math.min(this.W,this.H)*.03
    this.mixAt({x:this.handle.x+x*step,y:this.handle.y+y*step})
  }
  setSlot(slot:number){
    if(!this.phrase.slots[slot])return
    if(this.mode==='mix')this.mode='spatial'
    this.unpin();this.slot=slot;this.focused=true;this.velocity={x:0,y:0}
    this.draggingPoint=undefined
    this.updateBlend(true);this.transition(.87);this.onUpdate();this.voice.play(slot+2)
  }
  back(){
    if(this.mode==='mix'){this.draggingPoint=undefined;this.show('spatial')}
    else if(this.focused){this.focused=false;this.unpin();this.transition();this.onUpdate()}
    else if(this.mode==='spatial')this.show('branch')
    else this.unpin()
  }
  setPressure(p:number){
    this.pressure=p;this.unpin();this.target=undefined;this.travel=undefined
    this.tween.t=1;gsap.killTweensOf(this.tween);this.wake()
  }
  arrange(){
    this.finish();this.unpin();this.auto=!this.auto;this.invalidate();this.transition(.56);this.onUpdate()
  }
  independent(){
    this.freshGroup=!this.freshGroup;this.onUpdate()
  }
  private snapshot():Snapshot{
    return {piece:this.piece,nodes:copy(this.nodes),focus:[...this.focus],slot:this.slot}
  }
  private checkpoint(){
    this.past.push(this.snapshot())
    if(this.past.length>60)this.past.shift()
    this.future=[]
  }
  undo(redo=false){
    const state=(redo?this.future:this.past).pop()
    if(!state)return
    ;(redo?this.past:this.future).push(this.snapshot())
    this.unpin();this.mode='branch';this.focused=false;this.auto=false;this.freshGroup=false
    Object.assign(this,state);this.refresh();this.transition(.46)
    this.onPersist(this.piece);this.onUpdate()
  }
  private commit(rewrite=true,original?:string){
    if(this.nodes[0])this.nodes[0].frame=[this.W,this.H,isSans()]
    const script=serialize(this.nodes)
    const source=this.piece
    const retained=!!source.line&&(!rewrite||source.line!==flatten(source.script)||source.id!=='draft')
    this.piece={id:'draft',sourceId:source.id==='draft'?source.sourceId:source.id,shelf:rewrite?'all':source.shelf,title:['My writing','我的句子'],author:'',type:['Local draft','本机草稿'],
      note:['Committed words stay on the page. Tap a word to write another reading beneath it.','落下的字留在原处。点一个词，在下面写另一种说法。'],
      script,line:original??(retained?source.line:flatten(script)),board:copy(this.nodes),selection:[...this.focus]}
    this.refresh();this.onPersist(this.piece);this.onUpdate();this.wake()
  }
  private positionInput(){
    const e=this.editing
    if(!e)return
    const {input,caret,range}=e
    const {W,H,c}=this
    const fs=pointSize(W,H),font=face(fs,!han(input.value))
    const width=Math.min(W-12,Math.ceil(measure(c,input.value||' ',font))+8)
    let x=e.x,y=e.y
    if(range){
      const draft=copy(this.display),text=cleanBreaths(input.value)
      const alt=text&&attachWord(c,draft,W,H,range,text)
      const before=this.preview
      e.pending=alt?{nodes:draft,node:alt,text}:undefined
      if(alt){
        const g=typeset(c,alt,W,H)
        x=g.x-g.w/2;y=g.y
        this.preview=flat(c,draft.filter(n=>n!==alt),W,H)
      }else this.preview=undefined
      if(before||this.preview)this.transition(.16,'power2.out')
    }
    e.left=clamp(x,6,W-width-6)
    y=clamp(y,fs*.74,H-fs*.74)
    const zoom=fs/Math.max(fs,16)
    Object.assign(input.style,{font:face(fs/zoom,!han(input.value)),left:e.left+'px',top:y+'px',
      width:width/zoom+'px',height:fs*leading/zoom+'px',transform:'translateY(-50%) scale('+zoom+')'})
    const cursor=()=>{
      if(!input.isConnected)return
      const a=input.selectionStart??input.value.length
      const offset=measure(c,input.value.slice(0,a),font)-input.scrollLeft*zoom
      const height=fs*(han(input.value)?.88:.82)
      Object.assign(caret.style,{left:clamp(e.left+offset+1,e.left,e.left+width-1)+'px',
        top:y+'px',height:height+'px',width:clamp(fs*.103,1.65,2.35)+'px'})
      caret.hidden=a!==input.selectionEnd
    }
    cursor();requestAnimationFrame(cursor)
  }
  write(p:XY,range?:Span,independent=false){
    this.finish();this.unpin()
    if(this.mode!=='branch')return
    gsap.killTweensOf(this.tween);this.tween.t=1;this.tween.intro=1
    if(range){
      const anchor=anchorFor(this.c,this.display,this.W,this.H,range)
      if(!anchor)return
      p=anchor
    }
    const input=document.createElement('input'),caret=document.createElement('span')
    input.className='inline';input.spellcheck=false;input.autocomplete='off';input.maxLength=900
    const zh=document.documentElement.lang.startsWith('zh')
    const source=this.nodes.find(n=>n.id===range?.id)
    const word=range?source?.text.slice(range.start,range.end):''
    input.setAttribute('aria-label',word?(zh?'给「'+word+'」添一种说法':'Another reading for '+word):(zh?'在这里写':'Write here'))
    caret.className='ink-caret';caret.setAttribute('aria-hidden','true')
    this.editing={input,caret,x:p.x,y:p.y,left:p.x,newGroup:independent||this.freshGroup,range}
    input.addEventListener('input',()=>this.positionInput())
    input.addEventListener('select',()=>this.positionInput())
    input.addEventListener('keyup',e=>{if(e.key.startsWith('Arrow')||e.key==='Home'||e.key==='End')this.positionInput()})
    input.addEventListener('pointerup',()=>this.positionInput())
    input.addEventListener('blur',()=>this.finish())
    input.addEventListener('keydown',e=>{
      e.stopPropagation()
      if(e.isComposing||e.keyCode===229)return
      if(e.key==='Enter'||e.key==='Escape'){
        e.preventDefault();this.finish(e.key==='Escape')
      }
    })
    this.stage.append(input,caret);this.positionInput();input.focus({preventScroll:true})
    this.wake()
  }
  finish(cancel=false){
    const e=this.editing
    if(!e)return
    this.editing=undefined
    const raw=e.input.value.trim(),text=cleanBreaths(raw)
    e.input.remove();e.caret.remove()
    requestAnimationFrame(()=>{
      if(this.stage.clientWidth!==this.W||this.stage.clientHeight!==this.H)this.resize()
    })
    const preview=!!this.preview
    this.preview=undefined;this.wake()
    if(cancel||!text){if(preview)this.transition(.23);return}
    this.freezePlacement()
    const {c,W,H}=this
    const width=Math.min(measure(c,text,face(pointSize(W,H),!han(text))),W*.91)
    const p={x:clamp(e.left+width*.5,6,W-6),y:clamp(e.y,10,H-10)}
    // Save the exact preview that was under the caret. The soft keyboard can
    // resize a viewport between the final input event and keyup.
    const prior=new Set(this.nodes.filter(n=>n.slot>=0&&n.index===this.focus[n.slot]).map(n=>n.id))
    const pending=e.pending?.text===text?e.pending:undefined
    if(pending)this.nodes=pending.nodes
    const node=pending?.node??(e.range?attachWord(c,this.nodes,W,H,e.range,text):addAt(this.nodes,text,p,W,H,e.newGroup))
    if(node&&!e.range)node.manual=true
    if(!node){if(preview)this.transition(.23);return}
    const phrasing=asPhrase(this.nodes)
    this.focus=phrasing.slots.map((_,i)=>group(this.nodes,i).find(n=>prior.has(n.id))?.index??0)
    this.slot=node.slot;this.focus[this.slot]=node.index
    // Undo applies to positioning only. Committing ink starts a new placement history.
    this.past=[];this.future=[]
    this.freshGroup=false;this.voice.play(this.nodes.length)
    const transcript=this.nodes.length===1?raw:e.range?this.piece.line:
      [this.piece.line,raw].filter(Boolean).join(han(raw)?'、':', ')
    this.commit(true,transcript)
    if(pending&&preview&&this.tween.t<1&&!this.stopMotion){
      // The typed ink is already at rest. Let only the trailing words finish
      // moving if Enter arrived before the last spacing animation did.
      this.shown={glyphs:[...this.shown.glyphs,...flat(c,[node],W,H).glyphs]}
      this.transition(.13,'power2.out')
    }else{
      gsap.killTweensOf(this.tween);this.tween.t=1;this.tween.intro=1
    }
  }
  sample(word:string){
    const test=copy(this.nodes)
    const selected=group(test,this.slot)[this.focus[this.slot]??0]
    if(!selected)return word
    selected.text=word
    delete selected.within
    return serialize(test,this.focus)
  }
  insertNeighbor(word:string){
    this.past=[];this.future=[]
    const {W,H}=this
    const spot=this.near.find(g=>g.text===word)
    const members=group(this.nodes,this.slot)
    let p={x:spot?.x??W*.64,y:spot?.y??H*.64}
    const labels=flat(this.c,this.nodes,W,H).glyphs
    const width=measure(this.c,word,face(pointSize(W,H),!han(word)))
    for(let i=0;i<56;i++){
      p.x=clamp(p.x,Math.min(width/2+12,W*.5),W-Math.min(width/2+12,W*.5))
      p.y=clamp(p.y,H*.15,H*.8)
      if(labels.every(g=>Math.abs(p.x-g.x)>(g.w+width)/2+14||Math.abs(p.y-g.y)>g.h+14))break
      const a=i*2.39
      p={x:W*(.5+.36*Math.cos(a)),y:H*(.5+.26*Math.sin(a))}
    }
    const wordNode=addAt(this.nodes,word,p,W,H,false,members[0].slot)
    this.focus[this.slot]=wordNode.index;wordNode.manual=true
    this.auto=false;this.show('branch');this.commit(false);this.voice.play(5)
  }
  private accessible(){
    this.keys.replaceChildren()
    for(const n of this.nodes){
      const b=document.createElement('button')
      b.setAttribute('aria-label',n.text)
      b.onfocus=()=>{
        const g=this.shown.glyphs.find(g=>g.id===n.id)
        if(g&&this.inspectable)this.track(g)
      }
      b.onblur=()=>this.unpin()
      b.onclick=()=>{
        if(this.mode==='branch'){
          const r=this.shown.glyphs.find(g=>g.id===n.id)?.runs[0]
          if(r)this.write({x:n.x*this.W,y:n.y*this.H},{id:n.id,start:r.start,end:r.end})
        }
        else if(n.slot>=0)this.choose(n)
      }
      this.keys.appendChild(b)
    }
  }
  private choose(g:{slot:number,index:number}){
    this.focus[g.slot]=g.index
    if(this.mode==='spatial'){this.setSlot(g.slot);return}
    if(this.mode==='mix'){
      if(g.slot!==this.slot){this.setSlot(g.slot);return}
      const anchor=this.projected?.anchors[g.index]
      if(anchor)this.mixAt(project(anchor,this.cam,this.W,this.H))
      this.draggingPoint=undefined
    }else{
      this.slot=g.slot;this.updateBlend(true)
      if(this.mode==='layer')this.transition(.61)
      this.onUpdate()
    }
    this.voice.play(g.index+1)
  }
  private find(p:XY,pad=5){
    const all=[...this.near,...this.shown.glyphs].reverse()
    return all.find(g=>onGlyph(g,p,0))??all.find(g=>onGlyph(g,p,pad))
  }
  private track(g?:Glyph){
    const next=this.inspectable?g:undefined
    if(this.hovered?.id===next?.id)return
    this.hovered=next;this.onInspect();this.wake()
  }
  idle(){this.unpin()}
  unpin(){this.track()}
  private listen(){
    const canvas=this.canvas
    const pos=(e:PointerEvent)=>{
      const r=canvas.getBoundingClientRect()
      return {x:e.clientX-r.left,y:e.clientY-r.top}
    }
    canvas.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return
      this.finish();this.unpin();this.velocity={x:0,y:0}
      const p=pos(e),hit=this.find(p,e.pointerType==='touch'?11:5)
      const range=hit&&this.mode==='branch'?wordAt(hit,p,e.pointerType==='touch'?11:5):undefined
      const node=this.nodes.find(n=>n.id===hit?.id)
      const anchor=node&&hit?{x:hit.x,y:hit.y}:undefined
      const blend=!!(this.mode==='mix'&&this.handle&&distance(p,this.handle)<23)
      canvas.setPointerCapture(e.pointerId)
      this.drag={p,last:p,hit,anchor,range,blend,moved:false,shift:e.shiftKey,at:performance.now()}
    })
    canvas.addEventListener('pointermove',e=>{
      if(!e.isPrimary)return
      const p=pos(e),d=this.drag
      if(!d){
        if(e.pointerType==='touch')return
        if(this.mode==='branch'){
          if(canvas.style.cursor!=='text')canvas.style.cursor='text'
          return
        }
        const g=this.find(p)
        const nearHandle=this.handle&&distance(p,this.handle)<21
        canvas.style.cursor=nearHandle?'move':g&&g.slot!==-1?'pointer':this.is3D?'grab':'default'
        if(this.inspectable){
          const item=g&&hits(this.c,g).find(x=>onGlyph(x,p,2))
          this.track(nearHandle?undefined:item&&this.bank.has(item.text)?item:g)
        }
        return
      }
      if(!d.moved&&distance(d.p,p)<4)return
      if(!d.moved&&this.mode==='branch'&&d.anchor){
        this.checkpoint()
        this.freezePlacement()
        gsap.killTweensOf(this.tween);this.tween.t=1;this.tween.intro=1
      }
      d.moved=true
      const now=performance.now()
      if(d.blend)this.mixAt(p)
      else if(this.is3D){
        canvas.style.cursor='grabbing'
        this.draggingPoint=undefined
        const dx=(p.x-d.last.x)*4.3/this.W,dy=(p.y-d.last.y)*3/this.H
        this.cam.yaw+=dx;this.cam.pitch=clamp(this.cam.pitch-dy,-1.36,1.36)
        const dt=Math.max((now-d.at)/1000,.012)
        this.velocity={x:clamp(dx/dt,-3,3),y:clamp(-dy/dt,-2,2)}
      }else if(this.mode==='branch'&&d.anchor&&d.hit){
        canvas.style.cursor='grabbing'
        const node=this.nodes.find(n=>n.id===d.hit!.id)!
        node.x=clamp((d.anchor.x+p.x-d.p.x)/this.W)
        node.y=clamp((d.anchor.y+p.y-d.p.y)/this.H)
        node.flow=false;node.manual=true;this.invalidate()
      }
      d.last=p;d.at=now;this.wake()
    })
    canvas.addEventListener('pointerup',e=>{
      if(!e.isPrimary||!this.drag)return
      const d=this.drag,p=pos(e),g=d.hit
      this.drag=undefined
      if(performance.now()-d.at>75)this.velocity={x:0,y:0}
      if(d.moved){
        if(this.mode==='branch'&&d.anchor)this.commit(false)
        canvas.style.cursor=this.mode==='branch'?'text':'grab'
        this.wake();return
      }
      const node=this.nodes.find(n=>n.id===g?.id)
      if(d.blend)return
      if(g?.slot===-2)this.onSuggestion(g.text)
      else if(this.mode==='branch'){
        if(node&&d.range&&!d.shift){
          if(node.slot>=0)this.choose(node)
          this.write(p,d.range)
        }else if(!g||d.shift)this.write(p,undefined,d.shift)
      }else if(g){
        if(g.slot>=0)this.choose(g)
      }else if(this.mode==='mix')this.mixAt(p)
      else if(this.focused)this.back()
    })
    canvas.addEventListener('pointerleave',()=>{if(!this.drag)this.track()})
    canvas.addEventListener('pointercancel',()=>{
      if(this.drag?.moved&&this.drag.anchor&&this.mode==='branch')this.commit(false)
      this.drag=undefined;this.velocity={x:0,y:0};this.unpin()
    })
    canvas.addEventListener('wheel',e=>{
      if(!this.is3D||e.ctrlKey)return
      e.preventDefault();this.draggingPoint=undefined;this.unpin()
      this.cam.zoom=clamp(this.cam.zoom*Math.exp(-e.deltaY*.001),.53,1.95);this.wake()
    },{passive:false})
  }
}
