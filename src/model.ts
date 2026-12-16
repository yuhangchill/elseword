export const modelId='Xenova/paraphrase-multilingual-MiniLM-L12-v2'
export const revision='2c4055b12046f11709e9df2c122e59ffbdc2f900'
export const dimensions=384
export const tokenize=(s:string)=>[...s.matchAll(/[\p{Script=Han}]|[\p{L}\p{M}][\p{L}\p{M}’'-]*/gu)].map(m=>m[0])
