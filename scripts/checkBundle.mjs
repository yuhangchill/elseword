import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const read=path=>readFileSync(path)
const page=read(process.argv[2]??'dist/Elseword.html').toString()
const assets=Object.fromEntries([...page.matchAll(/<script id="(ew-[\w-]+)" type="application\/octet-stream">([^<]+)<\/script>/g)].map(m=>[m[1],Buffer.from(m[2],'base64')]))
for(const [id,file] of [['ew-data','lexicon.f32'],['ew-movie','elseword.mp4']]){
 assert.ok(assets[id].equals(read('dist/'+file)),id)
}
const js=page.match(/<script type="module">([\s\S]*?)<\/script>/)[1]
for (const [id,m] of [['worker',assets['ew-worker']],['syntax',assets['ew-syntax']],['main',js]]){
 execFileSync('node',['--check','--input-type=module'],{input:m})
 console.log('Valid JS:',id,m.length)
}
const css=page.match(/<style>([\s\S]*?)<\/style>/)[1]
const fonts=[...css.matchAll(/data:font\/(?:woff2?);base64,([^)]*)\)/g)]
for(const [,blob] of fonts)assert.match(Buffer.from(blob,'base64').toString('ascii',0,4),/^wOF(F|2)$/)
assert.ok(fonts.length>0)
assert.ok(js.includes('unpackElseword("ew-data")'))
assert.ok(js.includes('src="${getElsewordMovie()}"'))
assert.equal(js.match(/new URL\(bundledElsewordWorker/g)?.length,2)
assert.ok(js.includes('new URL(bundledElsewordSyntax'))
assert.ok(!page.match(/(?:href|src)="\.\//g))
assert.ok(!css.match(/url\((?!data:)/g))
console.log('embedded',Object.entries(assets).map(([k,v])=>[k,v.byteLength]), 'font files',fonts.length)
