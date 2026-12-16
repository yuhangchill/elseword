import {lexicon,shelves} from './words.ts'

export type Scope='en'|'en-zh'|'all'
export const scopes:Scope[]=['en','en-zh','all']
// These entries share a writing system with English or Chinese. Their
// language is assigned by the editor of this vocabulary, never inferred from
// someone's private writing. International spellings keep their accents.
const other=new Set([
  'Einklang','bienveillance','devenir','regard','vitesse','ralentissement',
  'la seule raison','der einzige Grund','leur a rendu','a rendu visible','a fait ressortir',
  'plainte','lamento','saudade','Sehnsucht','hiraeth','nostalgie','carinho','tristeza',
  'Heimweh','nostalgia de casa','Stille','verdir','verdure','frapper','klopfen','Telefon',
  'heilig','pour','par','de','von','durch','honte','Schande','infamie','Geschichte','Freude',
  'partir','rester','bleiben','amour','amore','amabilidad','Heimat','bleu','azul','azzurro','blau',
  'Fernweh','Erinnerung','tendresse','recuerdo','soledad','soledade','silenzio','paz','saudoso',
  'ternura','achado','Wehmut','Einsamkeit','Heiterkeit','mono no aware','joie de vivre',
  '携帯電話','郷愁','静寂','藍色','紺色'
])
export function language(word:string){
  if(other.has(word)||/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(word))return 'other'
  if(/\p{Script=Han}/u.test(word))return 'zh'
  return /^[A-Za-z0-9 ’'&.,-]+$/.test(word)?'en':'other'
}
const cache=new Map<string,string[]>()
export function candidates(theme:string,scope:Scope):string[]{
  const key=theme+'/'+scope
  if(cache.has(key))return cache.get(key)!
  const words=shelves[theme]??lexicon
  const filtered=scope==='all'?words:words.filter(w=>language(w)==='en'||scope==='en-zh'&&language(w)==='zh')
  const result=filtered.length||theme==='all'?filtered:candidates('all',scope)
  cache.set(key,result)
  return result
}
