import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'

const dir=resolve('dist')
const read=(file)=>readFileSync(resolve(dir,file))
const cssUrl=(file,type)=>'data:'+type+';base64,'+read(file).toString('base64')
const out=process.argv[2]??'dist/Elseword.html'
let page=read('index.html').toString()
const style=page.match(/<link rel="stylesheet"[^>]+href="(.+?\.css)">/)
const main=page.match(/<script type="module"[^>]+src="(.+?\.js)"><\/script>/)
let script=read(main[1]).toString()
const worker=script.match(/(encoder\.worker-[\w-]+\.js)/)[1]
const syntax=script.match(/(syntax\.worker-[\w-]+\.js)/)[1]
const src=read('assets/'+worker).toString().replaceAll(/`(ort-wasm-[^`]+?\.wasm)`/g,'`https://yuhangchill.github.io/elseword/assets/$1`')
let css=read(style[1]).toString()
css=css.replace(/url\(\.\/([^)]*\.(woff2?))\)/g,(_,file,type)=>'url('+cssUrl('assets/'+file,'font/'+type)+')')
page=page.replace(style[0],()=>'<style>'+css+'</style>').replace(main[0],'')
page=page.replace('./mark.svg',()=>cssUrl('mark.svg','image/svg+xml'))
script=script.replaceAll('`'+worker+'`','bundledElsewordWorker')
script=script.replaceAll('`'+syntax+'`','bundledElsewordSyntax')
script=script.replace(/fetch\(`\.\/lexicon\.f32\?[^`]+`\)/,()=> 'Promise.resolve(new Response(unpackElseword("ew-data")))')
script=script.replace(/\.\/elseword\.mp4\?v=[.0-9]+/,()=> '${getElsewordMovie()}')
script=script.replace('The browser fetches public files from Hugging Face and jsDelivr.', 'Enable this online to download public files from Hugging Face, GitHub Pages or jsDelivr.').replace('浏览器从 Hugging Face 和 jsDelivr 获取公共文件','计算新词时需联网从 Hugging Face、GitHub Pages 或 jsDelivr 获取公共文件')
if(/\.\/lexicon\.f32|\.\/elseword\.mp4|(?:encoder|syntax)\.worker-[\w-]+\.js|\.\/[\w-]+\.woff/.test(script+css))throw Error('unpacked dependency')
const assets=[['ew-data',read('lexicon.f32')],['ew-movie',read('elseword.mp4')],['ew-worker',Buffer.from(src)],['ew-syntax',read('assets/'+syntax)]]
const markup=assets.map(([id,buf])=>'<script id="'+id+'" type="application/octet-stream">'+buf.toString('base64')+'</script>').join('\n')
const bundled=`
function unpackElseword(id){
  const raw=atob(document.getElementById(id).textContent)
  const buf=new Uint8Array(raw.length)
  for(let i=0;i<buf.length;i++)buf[i]=raw.charCodeAt(i)
  return buf
}
let bundledElsewordMovie
function getElsewordMovie(){
  return bundledElsewordMovie??=URL.createObjectURL(new Blob([unpackElseword('ew-movie')],{type:'video/mp4'}))
}
const bundledElsewordSyntax=URL.createObjectURL(new Blob([unpackElseword('ew-syntax')],{type:'text/javascript'}))
const bundledElsewordWorker=URL.createObjectURL(new Blob([unpackElseword('ew-worker')],{type:'text/javascript'}));
`+script
const final=page.replace('</body>',()=>markup+'\n<script type="module">'+bundled.replace(/<\/script/ig,'<\\/script')+'</script>\n</body>')
writeFileSync(out,final)
console.log(out,Buffer.byteLength(final))
