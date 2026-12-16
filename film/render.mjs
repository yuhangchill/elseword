import {createCanvas} from '@napi-rs/canvas'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {film,W,H,duration,fps} from './score.mjs'

const [command,out,...args]=process.argv.slice(2)
if(!out)throw Error('render.mjs sheet|frame|video out [time in seconds]')
// Supersample to retain fractional motion and the fine numeric annotation.
const detail=command==='video'?2:1
const canvas=createCanvas(W*detail,H*detail)
const c=canvas.getContext('2d')
c.scale(detail,detail)
const draw=film(c)
if(command==='sheet'){
  const times=args.length?args.map(Number):[.8,2.41,4.9,6.5,8.4,10.2,12,13.6,15.7,17.6,18.6,20.43,23.2,25.82,28.2,30.3,32.61,34.65,36.36,39.93,42.16,45.16,48.72,51.62,52.93,55,58.2]
  const sheet=createCanvas(1440,Math.ceil(times.length/3)*270),ctx=sheet.getContext('2d')
  for(const [i,t] of times.entries()){
    for(let j=3;j>=0;j--)draw(t-j/18)
    const x=i%3*480,y=Math.floor(i/3)*270
    ctx.drawImage(canvas,x,y,480,270);ctx.fillStyle='#777';ctx.font='11px Arial';ctx.fillText(String(t),x+7,y+15)
  }
  writeFileSync(out,sheet.toBuffer('image/jpeg',94))
}else if(command==='frame'){
  for(let j=15;j>=0;j--)draw(Number(args[0]||8.6)-j/fps)
  writeFileSync(out,canvas.toBuffer('image/png'))
}else if(command==='video'){
  const proc=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgba',
    '-video_size',(W*detail)+'x'+(H*detail),'-framerate',String(fps),'-i','pipe:0','-an','-vf','scale='+W+':'+H+':flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:v','libx264','-threads','6','-preset','fast','-crf',args[0]||'16',
    '-g','120','-movflags','+faststart',out],{stdio:['pipe','inherit','inherit']})
  const finish=once(proc,'close')
  const started=performance.now()
  for(let i=0;i<duration*fps;i++){
    draw(i/fps)
    const buf=canvas.data()
    if(!proc.stdin.write(buf))await once(proc.stdin,'drain')
    if(i%120===0)console.log(i+' / '+duration*fps+'    '+((performance.now()-started)/1000).toFixed(1)+'s')
  }
  proc.stdin.end()
  if((await finish)[0]!==0)throw Error('encode failed')
}else throw Error(command)
