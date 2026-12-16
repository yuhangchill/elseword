import {canSplit,splitNode} from './selection.ts'
import type {Span} from './selection.ts'
import {readIn,scoreReading} from './reading.ts'
import {gsap} from 'gsap'
import {drawGlyph,face,hits,lineLayout,measure,morph,pointSize,ease,han} from './ink.ts'
import type {Layout,Glyph} from './ink.ts'
import {clamp,combine,equal,mid,cleanBreaths,closest,lerp,flatten} from './logic.ts'
import type {Phrase,Vec,XY} from './logic.ts'
import {arrange,asPhrase,addAt,copy,flat,group,layered,normalize,serialize,setup} from './plane.ts'
import type {Placed} from './plane.ts'
import {scene,fork,projection,lexemes,vectorTag,exclusions,influences,mixLabel,mixReadout,textLabel,project,weighted} from './space.ts'
import type {Projection,Neighbor,Camera} from './space.ts'
import {el,Voice} from './ui.ts'
import type {Piece} from './pieces.ts'
import {tokenize} from './model.ts'
import {lexicon,shelves} from './words.ts'
export type Mode='line'|'branch'|'spatial'|'layer'|'mix'
export const modes:Mode[]=['line','branch','spatial','layer']
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
const blank=():Layout=>({glyphs:[]})
const camera=():Camera=>({yaw:.51,pitch:.135,zoom:1})
const distance=(p:XY,q:XY)=>Math.hypot(p.x-q.x,p.y-q.y)
const onGlyph=(g:Glyph,p:XY,pad=5)=>Math.abs(g.x-p.x)<g.w/2+pad&&Math.abs(g.y-p.y)<g.h/2+pad&&g.alpha>.085
type Snapshot={piece:Piece,nodes:Placed[],focus:number[],slot:number}
type Gesture={p:XY,last:XY,hit?:Glyph,anchor?:XY,marker?:number,blend:boolean,moved:boolean,shift:boolean,at:number}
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
  pressure=.87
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
  private cloudDisplay=new Map<string,Glyph>()
  private handle?:XY
  private draggingPoint?:XY
  private from:Layout=blank()
  private tween={t:1,opacity:1,depth:0,focus:0,explore:0,intro:1}
  private score?:ReturnType<typeof scoreReading>
  private paused=false
  private animation=0
  private lastFrame=0
  private velocity={x:0,y:0}
  private drag?:Gesture
  private hovered?:Glyph
  private pinned?:Glyph
  private lastTap?:{id:string,t:number}
  private sparkle={a:0}
  private editing?:{input:HTMLInputElement,node?:Placed,x:number,y:number,left:number,newGroup:boolean,button:HTMLButtonElement,range?:Span}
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
  get current(){const g=this.hovered??this.pinned;return {word:g?.text??'',id:g?.id??''}}
  get line(){return this.clean?cleanBreaths(this.piece.line):this.piece.line}
  get stopMotion(){return reduced.matches}
  get is3D(){return this.mode==='spatial'||this.mode==='mix'}
  get newGroup(){return this.freshGroup}
  get allWords(){
    const content=this.nodes.map(n=>n.text).filter(s=>/[\p{L}\p{N}]/u.test(s))
    return [...new Set([...this.words,...content,...content.flatMap(tokenize)])]
  }
  get reading(){return serialize(this.nodes,this.focus)}
  get display(){return this.auto?arrange(this.c,this.nodes,this.W,this.H):this.nodes}
  get canUndo(){return this.past.length>0}
  private setPiece(piece:Piece){
    this.piece=piece
    this.nodes=piece.board?copy(piece.board):setup(this.c,piece.script,this.W,this.H)
    this.slot=0;this.auto=false;this.clean=false;this.freshGroup=false;this.wide=false;this.focused=false
    this.cam=camera();this.velocity={x:0,y:0}
    this.focus=asPhrase(this.nodes).slots.map(w=>piece.focus??mid(w.length))
    this.refresh()
  }
  private refresh(){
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
    Object.assign(this.tween,{t:1,depth:+this.is3D,focus:0,explore:0,intro:this.stopMotion?1:0})
    this.score=this.mode==='branch'&&(!this.piece.board||full)?scoreReading(this.plane()):undefined
    const duration=this.score?this.score.duration*(full?1.17:.91):this.piece.board?.34:1.16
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
    else this.cloudDisplay.clear()
    this.freshGroup=false
    this.transition(hard?.64:.95)
    this.onUpdate()
  }
  transition(duration=.8){
    gsap.killTweensOf(this.tween)
    this.from=this.shown
    this.tween.t=0;this.tween.intro=1
    gsap.to(this.tween,{t:1,depth:+this.is3D,focus:+this.focused,explore:+(this.mode==='mix'),
      duration:this.stopMotion?0:duration,ease:'power3.inOut',onUpdate:()=>this.wake()})
    this.wake()
  }
  resize(){
    const W=this.stage.clientWidth,H=this.stage.clientHeight
    if(!W||!H)return
    const sizeChanged=this.W!==W||this.H!==H
    this.W=W;this.H=H;this.dpr=Math.min(devicePixelRatio||1,2.5)
    this.compact=W<720||H<W*.42
    this.canvas.width=Math.round(W*this.dpr);this.canvas.height=Math.round(H*this.dpr)
    this.c.setTransform(this.dpr,0,0,this.dpr,0,0)
    if(this.nodes.length&&!this.piece.board&&!this.editing&&!this.drag){
      this.nodes=setup(this.c,this.piece.script,W,H)
      if(sizeChanged&&this.tween.t<1){
        this.from=blank();this.tween.t=1
        gsap.killTweensOf(this.tween,'t')
      }
    }
    if(this.editing)this.positionInput()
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
      if(this.is3D&&!this.stopMotion&&(this.mode==='mix'||Math.hypot(this.velocity.x,this.velocity.y)>.006))this.wake()
    })
  }
  private plane():Layout{
    const {c,W,H}=this
    if(this.mode==='line')return lineLayout(c,this.phrase,this.line,W,H)
    if(this.mode==='layer')return layered(c,this.display,W,H,this.focus,this.pressure)
    return flat(c,this.display,W,H)
  }
  private draw(time:number,dt:number){
    const {W,H,c,tween:k,mode}=this
    c.fillStyle='#000';c.fillRect(0,0,W,H)
    const spatial=this.is3D
    this.projected=spatial?scene(c,this.display,W,H,this.cam,this.slot,k.focus,k.explore):undefined
    const view=this.projected
    const target=view?{glyphs:view.labels}:this.plane()
    const next=morph(this.from,target,k.t)
    this.shown=k.intro===1?next:this.score?readIn(next,this.score,k.intro*this.score.duration):{glyphs:next.glyphs.map((g,i)=>{
      const q=ease((k.intro-.62*i/next.glyphs.length)/.38)
      return {...g,alpha:g.alpha*q,y:g.y+(1-q)*4,blur:(1-q)*1.8}
    })}
    const labels=this.shown.glyphs
    this.near=[];this.handle=undefined
    if(view){
      const selected=this.focused
      for(const marker of view.markers){
        const a=k.depth*k.t*(1-k.explore)*(marker.slot===this.slot?1:1-k.focus)
        fork(c,labels,marker,a,selected&&marker.slot===this.slot)
      }
      if(mode==='mix'&&this.vec&&view.anchors.length){
        const weights=this.weights[this.slot]
        const p=this.handle=this.draggingPoint??project(weighted(view.anchors,weights),this.cam,W,H)
        const top=mixLabel(c,p,this.ranked,this.vec,W,H,labels)
        const avoid=exclusions(labels,top,p,this.slot)
        const words=lexemes(c,this.cloud,this.ranked,view.anchors,this.cam,W,H,time,avoid,1,this.stopMotion)
        const available=new Set(words.map(g=>g.text))
        const step=this.stopMotion?1:1-Math.exp(-dt*9)
        for(const [key,g] of this.cloudDisplay){
          if(!available.has(key)){
            g.alpha*=1-step
            if(g.alpha<.015||top?.text===key)this.cloudDisplay.delete(key)
          }
        }
        for(const g of words){
          const old=this.cloudDisplay.get(g.text)
          g.alpha=lerp(old?.alpha??0,g.alpha,step)
          this.cloudDisplay.set(g.text,g)
        }
        for(const g of this.cloudDisplay.values()){
          const a={...g,alpha:g.alpha*k.explore}
          if(this.current.word===g.text)a.alpha=.95
          drawGlyph(c,a);this.near.push(a)
        }
        if(top){
          mixReadout(c,top,p,this.vec,this.ranked[0].score,k.explore)
          this.near.push(top)
        }
        for(const g of labels.filter(g=>g.slot===this.slot)){
          const w=weights[g.index]
          textLabel(c,Math.round(w*100)+'%',g.x,g.y+g.h*.57+10,k.explore*.6,10,'center')
        }
      }
    }
    for(const g of labels)if(this.editing?.node?.id!==g.id)drawGlyph(c,g)
    const hover=this.hovered??this.pinned
    if(hover&&!this.drag&&!this.editing&&this.sparkle.a>.002){
      const v=this.bank.get(hover.text)
      const g=[...labels,...this.near].find(g=>g.id===hover.id)??hover
      if(v&&g.id!=='suggested'){
        if(g.id.includes(':')){
          c.fillStyle='rgba(235,235,235,'+(.55*this.sparkle.a)+')'
          c.fillRect(g.x-g.w/2,g.y+g.h/2+1,g.w,.75)
        }
        vectorTag(c,g,v,W,H,this.sparkle.a,this.ranked.find(r=>r.word===g.text)?.score)
      }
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
    this.draggingPoint=undefined;this.cloudDisplay.clear()
    this.updateBlend(true);this.transition(.87);this.onUpdate();this.voice.play(slot+2)
  }
  back(){
    if(this.mode==='mix'){this.draggingPoint=undefined;this.show('spatial')}
    else if(this.focused){this.focused=false;this.unpin();this.transition();this.onUpdate()}
    else if(this.mode==='spatial')this.show('branch')
    else this.unpin()
  }
  setPressure(p:number){
    this.pressure=p;this.unpin()
    this.tween.t=1;gsap.killTweensOf(this.tween);this.wake()
  }
  arrange(){
    this.finish();this.unpin();this.auto=!this.auto;this.transition(.9);this.onUpdate()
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
  private commit(rewrite=true){
    const script=serialize(this.nodes)
    const source=this.piece
    const edited=source.line!==flatten(source.script)||source.id!=='draft'
    const retain=!!script&&source.line&&(!rewrite||edited)
    this.piece={id:'draft',shelf:rewrite?'all':source.shelf,title:['My writing','我的句子'],author:'',type:['Local draft','本机草稿'],
      note:['Your words and their positions live in this browser.','文字和位置保存在这个浏览器里。'],
      script,line:retain?source.line:flatten(script),board:copy(this.nodes)}
    this.refresh();this.onPersist(this.piece);this.onUpdate();this.wake()
  }
  private positionInput(){
    const e=this.editing
    if(!e)return
    const {input,x,y}=e
    const fs=pointSize(this.W,this.H),font=face(fs,(e.node?.slot??0)>=0&&!han(input.value))
    const w=Math.min(this.W-12,Math.ceil(measure(this.c,input.value||' ',font))+10)
    e.left=clamp(x,6,this.W-w-6)
    Object.assign(input.style,{font,left:e.left+'px',top:clamp(y,fs*.72,this.H-fs*.72)+'px',width:w+'px',height:fs*1.34+'px'})
  }
  write(p:XY,node?:Placed,independent=false){
    this.finish();this.unpin()
    if(this.mode!=='branch')return
    if(this.auto){
      this.auto=false;this.onUpdate()
      if(node)p={x:node.x*this.W,y:node.y*this.H}
    }
    gsap.killTweensOf(this.tween);this.tween.t=1;this.tween.intro=1
    const input=document.createElement('input')
    input.className='inline';input.spellcheck=false;input.autocomplete='off';input.maxLength=900
    input.setAttribute('aria-label',document.documentElement.lang.startsWith('zh')?'在这里写':'Write here')
    input.value=node?.text??''
    const offset=node?measure(this.c,node.text,face(pointSize(this.W,this.H),node.slot>=0&&!han(node.text)))/2:0
    const button=document.createElement('button')
    button.className='splitHere';button.hidden=true
    button.textContent=document.documentElement.lang.startsWith('zh')?'在此分叉 ↵':'Branch here ↵'
    button.onpointerdown=e=>e.preventDefault()
    button.onclick=()=>this.branchHere()
    this.editing={input,node,x:p.x-offset,y:p.y,left:p.x-offset,newGroup:independent||this.freshGroup,button}
    const check=()=>{
      const e=this.editing
      if(!e||e.input!==input)return
      const from=input.selectionStart??0,to=input.selectionEnd??from
      e.button.hidden=!!e.range||from===to||(!!node&&!canSplit(this.nodes,node))||!input.value.slice(from,to).trim()
      if(e.button.hidden)return
      const sz=pointSize(this.W,this.H)
      const dx=measure(this.c,input.value.slice(0,from),face(sz))-input.scrollLeft
      e.button.style.left=clamp(e.left+dx,10,this.W-114)+'px'
      e.button.style.top=clamp(e.y+sz*.83,8,this.H-55)+'px'
    }
    input.addEventListener('select',check);input.addEventListener('keyup',check)
    input.addEventListener('pointerup',check)
    input.addEventListener('input',()=>{button.hidden=true})
    this.positionInput()
    input.addEventListener('input',()=>this.positionInput())
    input.addEventListener('blur',()=>this.finish())
    input.addEventListener('keydown',e=>{
      e.stopPropagation()
      if(e.isComposing||e.keyCode===229)return
      if(e.altKey&&e.key==='Enter'){e.preventDefault();this.branchHere();return}
      if(e.key==='Enter'||e.key==='Escape'){
        e.preventDefault();this.finish(e.key==='Escape')
      }
    })
    this.stage.append(input,button);input.focus({preventScroll:true});if(node)input.select()
    this.wake()
  }
  private branchHere(){
    const e=this.editing
    if(!e||e.range)return
    const {input}=e,from=input.selectionStart??0,end=input.selectionEnd??0
    const selected=input.value.slice(from,end).trim()
    if(!selected||(e.node&&!canSplit(this.nodes,e.node)))return
    const start=input.value.trim().indexOf(selected,Math.max(0,from-(input.value.length-input.value.trimStart().length)))
    if(start<0)return
    const size=pointSize(this.W,this.H)
    const left=e.left+measure(this.c,input.value.slice(0,from),face(size))-input.scrollLeft
    if(!e.node)e.newGroup=true
    this.finish()
    const target=e.node??this.nodes.at(-1)
    if(!target)return
    const p={x:clamp(left,14,this.W-54),y:e.y+size*3.1}
    if(p.y>this.H*.81)p.y=e.y-size*3.1
    if(target.text.length*size>this.W*.86)p.y=clamp(e.y+(e.y<this.H*.5?1:-1)*size*6.2,45,this.H-90)
    this.write(p)
    if(this.editing)this.editing.range={id:target.id,start,end:start+selected.length}
  }
  finish(cancel=false){
    const e=this.editing
    if(!e)return
    this.editing=undefined
    const text=e.input.value.trim()
    e.input.remove();e.button.remove();this.wake()
    if(cancel||(!text&&!e.node)||text===e.node?.text)return
    this.checkpoint()
    if(e.node){
      if(!text)this.nodes=normalize(this.nodes.filter(n=>n!==e.node))
      else e.node.text=text
    }else{
      const width=measure(this.c,text,face(pointSize(this.W,this.H),!han(text)))
      const p={x:clamp(e.left+width*.5,6,this.W-6),y:clamp(e.y,10,this.H-10)}
      const node=e.range?splitNode(this.c,this.nodes,this.W,this.H,e.range,text,p):addAt(this.nodes,text,p,this.W,this.H,e.newGroup)
      if(!node){this.past.pop();return}
      this.slot=node.slot;this.focus[this.slot]=node.index
    }
    this.freshGroup=false;this.voice.play(this.nodes.length)
    this.commit(!e.range)
  }
  sample(word:string){
    const test=copy(this.nodes)
    const selected=group(test,this.slot)[this.focus[this.slot]??0]
    if(!selected)return word
    selected.text=word
    return serialize(test,this.focus)
  }
  insertNeighbor(word:string){
    this.checkpoint()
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
    this.focus[this.slot]=wordNode.index
    this.auto=false;this.show('branch');this.commit(false);this.voice.play(5)
  }
  private accessible(){
    this.keys.replaceChildren()
    for(const n of this.nodes){
      const b=document.createElement('button')
      b.setAttribute('aria-label',n.text)
      b.onfocus=()=>{
        const g=this.shown.glyphs.find(g=>g.id===n.id)
        if(g)this.track(g,true)
      }
      b.onblur=()=>this.unpin()
      b.onclick=()=>{
        if(this.mode==='branch')this.write({x:n.x*this.W,y:n.y*this.H},n)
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
  private find(p:XY,pad=6){
    return [...this.near,...this.shown.glyphs].reverse().find(g=>onGlyph(g,p,pad))
  }
  private markerAt(p:XY){
    if(this.mode!=='spatial')return
    return this.projected?.markers.find(m=>(!this.focused||m.slot===this.slot)&&distance(m,p)<19)
  }
  private track(g?:Glyph,pin=false){
    const key=this.current.id
    if(pin){this.pinned=g;this.hovered=undefined}
    else this.hovered=g
    if(key===this.current.id)return
    gsap.killTweensOf(this.sparkle);this.sparkle.a=0
    if(g||this.pinned)gsap.to(this.sparkle,{a:1,delay:pin||this.stopMotion?0:.36,duration:this.stopMotion?0:.22,onUpdate:()=>this.wake()})
    this.onInspect();this.wake()
  }
  idle(){this.unpin()}
  unpin(){this.track(undefined,true)}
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
      const marker=this.markerAt(p)?.slot
      const node=this.nodes.find(n=>n.id===hit?.id)
      const anchor=node&&hit?{x:hit.x,y:hit.y}:undefined
      const blend=!!(this.mode==='mix'&&this.handle&&distance(p,this.handle)<23)
      canvas.setPointerCapture(e.pointerId)
      this.drag={p,last:p,hit,anchor,marker,blend,moved:false,shift:e.shiftKey,at:performance.now()}
    })
    canvas.addEventListener('pointermove',e=>{
      if(!e.isPrimary)return
      const p=pos(e),d=this.drag
      if(!d){
        if(e.pointerType==='touch')return
        const g=this.find(p),marker=this.markerAt(p)
        const nearHandle=this.handle&&distance(p,this.handle)<21
        canvas.style.cursor=nearHandle?'move':marker||g?.slot===-2?'pointer':g&&this.mode==='branch'?'grab':this.is3D?'grab':g?'pointer':this.mode==='branch'?'text':'default'
        const item=g&&hits(this.c,g).find(x=>onGlyph(x,p,2))
        this.track(nearHandle?undefined:item&&this.bank.has(item.text)?item:g)
        return
      }
      if(!d.moved&&distance(d.p,p)<4)return
      if(!d.moved&&this.mode==='branch'&&d.anchor){
        this.checkpoint()
        if(this.auto){this.auto=false;this.onUpdate()}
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
        canvas.style.cursor=this.mode==='branch'&&!g?'text':'grab'
        this.wake();return
      }
      const node=this.nodes.find(n=>n.id===g?.id)
      if(d.blend)return
      if(d.marker!==undefined){
        if(this.focused&&this.slot===d.marker&&this.vec)this.show('mix')
        else this.setSlot(d.marker)
      }else if(g?.slot===-2)this.onSuggestion(g.text)
      else if(this.mode==='branch'&&!g)this.write(p,undefined,d.shift)
      else if(g){
        const now=performance.now()
        if(this.mode==='branch'&&node&&this.lastTap?.id===g.id&&now-this.lastTap.t<440){
          this.lastTap=undefined;this.write({x:g.x,y:g.y},node);return
        }
        this.lastTap={id:g.id,t:now}
        if(g.slot>=0)this.choose(g)
        if(!this.is3D)this.track(g,true)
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
