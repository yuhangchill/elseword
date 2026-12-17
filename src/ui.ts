const icons:Record<string,string>={
  mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v1a7 7 0 0014 0v-1M12 18v4"/>',
  play:'<circle cx="12" cy="12" r="9.7"/><path d="M10 8.3 16 12l-6 3.7Z" stroke-width="1" fill="currentColor"/>',
  pen:'<path d="m4 15-1.1 6L9 19.6 21 7.5c1-1.1 1-2-1.1-4s-3.2-2-4.1-1Z M13.8 4.7l5.4 5.4 M4 15l5 4.6"/>',
  left:'<path d="M19 12H4m6.5-6.5L4 12l6.5 6.5"/>',
  right:'<path d="M5 12h15m-6.5-6.5L20 12l-6.5 6.5"/>',
  down:'<path d="M5 9l7 7 7-7"/>',
  up:'<path d="M6 18 18 6M7 6h11v11"/>',
  line:'<path d="M2 12h20"/><circle fill="currentColor" cx="3" cy="12" r="1.3"/><circle fill="currentColor" cx="21" cy="12" r="1.3"/>',
  branch:'<path d="M1 12h3C9 12 7 4 13 4h8M3 12h18M3 12c6 0 4 8 10 8h8"/><path d="M21 3v2m0 6v2m0 6v2" stroke-width="3"/>',
  layers:'<path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  mix:'<circle cx="12" cy="5" r="3"/><circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/><path d="m6 15 4.5-7.5m3 0L18 15M8 18h8"/><circle cx="12" cy="13" r="1" fill="currentColor"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  save:'<path d="M12 2v13m-5-5 5 5 5-5M4 15v5h16v-5"/>',
  full:'<path d="M3 9V3h6M15 3h6v6M3 15v6h6M15 21h6v-6"/>',
  exit:'<path d="M3 9h6V3M15 3v6h6M3 15h6v6M15 21v-6h6"/>',
  info:'<circle cx="12" cy="12" r="9.5"/><path d="M12 11v6"/><circle cx="12" cy="7.4" r=".7" fill="currentColor"/>',
  reset:'<path d="M4 5v6h6M4 10a8 8 0 1 1 1.5 7"/>',
  move:'<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4m12 0h4"/>',
  arrow:'<path d="M12 19V5m-5 5 5-5 5 5"/>',
  check:'<path d="m4 12 5 5L20 6"/>'
}
export const icon=(name:string)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||''}</svg>`
export const el=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!
export const all=(s:string)=>[...document.querySelectorAll<HTMLElement>(s)]
export const safe=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
export const two=(n:number)=>String(n).padStart(2,'0')
export function drawUI(zh:number){
  document.documentElement.lang=zh?'zh-CN':'en'
  all('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon!))
  all('[data-en]').forEach(e=>e.textContent=(zh?e.dataset.zh:e.dataset.en)!)
  all('[data-label]').forEach(e=>{e.title=e.dataset.label!.split('|')[zh];e.setAttribute('aria-label',e.title)})
}
let notice:number
export function toast(message:string){
  const box=el('#toast')
  box.textContent=message;box.hidden=false
  clearTimeout(notice);notice=window.setTimeout(()=>box.hidden=true,2900)
}
export function get(key:string){
  try{return localStorage.getItem('elseword:'+key)??''}catch{return ''}
}
export function set(key:string,s:string){
  try{localStorage.setItem('elseword:'+key,s);return true}catch{return false}
}
export function download(content:Blob,name:string){
  const a=document.createElement('a');a.href=URL.createObjectURL(content);a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
export class Voice{
  ctx?:AudioContext
  on=false
  play(index:number,volume=.033){
    if(!this.on||!window.AudioContext)return
    const c=this.ctx??=new AudioContext()
    if(c.state==='suspended')void c.resume()
    const notes=[293.66,369.99,440,554.37,659.26,739.99,880]
    const hz=notes[index%notes.length]
    for(const [factor,level] of [[1,1],[2.003,.18],[3.01,.048]]){
      const src=c.createOscillator(),env=c.createGain(),t=c.currentTime
      src.frequency.value=hz*factor
      env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(volume*level,t+.036)
      env.gain.exponentialRampToValueAtTime(.00001,t+2/factor)
      src.connect(env);env.connect(c.destination);src.start();src.stop(t+2.1)
    }
  }
}
