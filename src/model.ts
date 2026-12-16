export const modelId='Xenova/paraphrase-multilingual-MiniLM-L12-v2'
export const revision='2c4055b12046f11709e9df2c122e59ffbdc2f900'
export const dimensions=384
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'word'}):null
export function tokenize(s:string){
  if(segmenter)return Array.from(segmenter.segment(s)).filter(x=>x.isWordLike).map(x=>x.segment)
  return [...s.matchAll(/[\p{Script=Han}]|[\p{L}\p{M}][\p{L}\p{M}’'-]*/gu)].map(m=>m[0])
}
