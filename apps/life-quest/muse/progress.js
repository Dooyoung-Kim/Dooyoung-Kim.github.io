'use strict'
// A separate writer per client avoids replacing the other device's file.
const progress = (() => {
  async function read(dir,date,client){
    let file
    try{file=await (await dir.getFileHandle(date+'.'+client+'.json')).getFile()}
    catch(e){if(e.name==='NotFoundError')return null;throw e}
    if(file.size>65536)throw Error('size')
    const data=JSON.parse(await file.text())
    if(data.date!==date||!Array.isArray(data.items)||data.items.length>100||
      !data.items.every(m=>typeof m.title==='string'&&m.title.length>0&&
      Number.isSafeInteger(m.stamp)&&m.stamp>=0&&m.stamp<=Date.now()+300000&&typeof m.done==='boolean'))throw Error('format')
    return data
  }
  function merge(...sources){
    const marks=new Map()
    for(const source of sources){
      for(const m of source?.items||[]){
        const prev=marks.get(m.title)
        if(!prev||m.stamp>prev.stamp||(m.stamp===prev.stamp&&!m.done))marks.set(m.title,m)
      }
    }
    return marks
  }
  async function snapshot(dir,date){
    const [phone,web,live]=await Promise.all(['iphone','web','live'].map(client=>read(dir,date,client)))
    const received=merge(phone,live)
    const marks=merge(phone,live,web)
    const pending=[...marks.values()].some(m=>{
      const ack=received.get(m.title)
      return !ack || ack.stamp<m.stamp || ack.done!==m.done
    })
    return {phone,web,live,pending,marks}
  }
  async function update(dir,date,title,done){
    const run=async()=>{
      const {web,marks}=await snapshot(dir,date)
      const items=merge(web)
      items.set(title,{title,done,stamp:Math.max(Date.now(),(marks.get(title)?.stamp||0)+1)})
      const file=await dir.getFileHandle(date+'.web.json',{create:true})
      const stream=await file.createWritable()
      try{
        await stream.write(JSON.stringify({date,items:[...items.values()]}))
        await stream.close()
      }catch(error){await stream.abort().catch(()=>{});throw error}
    }
    return navigator.locks ? navigator.locks.request('lifequest-'+date,run) : run()
  }
  return {snapshot,update,merge}
})()
