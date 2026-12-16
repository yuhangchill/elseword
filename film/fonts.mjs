import {GlobalFonts} from '@napi-rs/canvas'
export function fonts(){
  const register=(id,kind,alias,variable=false)=>{
    const prefix=variable?'@fontsource-variable':'@fontsource'
    const ok=GlobalFonts.registerFromPath(`node_modules/${prefix}/${id}/files/${id}-${kind}.woff2`,alias)
    if(!ok)throw Error(id)
  }
  register('instrument-serif','latin-400-normal','EW Roman')
  register('instrument-serif','latin-400-italic','EW Italic')
  register('ibm-plex-mono','latin-400-normal','IBM Plex Mono')
  register('figtree','latin-wght-normal','Figtree Variable',true)
  register('noto-serif-sc','chinese-simplified-400-normal','Noto Serif SC')
}
