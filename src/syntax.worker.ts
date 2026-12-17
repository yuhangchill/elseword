import {resolve} from './resolve.ts'
import type {Query} from './understanding.ts'
self.onmessage=({data}:{data:{epoch:number,requests:Query[]}})=>{
  const results=data.requests.flatMap(q=>{
    const found=resolve(q)
    return found?[[q.key,found]]:[]
  })
  postMessage({epoch:data.epoch,results})
}
