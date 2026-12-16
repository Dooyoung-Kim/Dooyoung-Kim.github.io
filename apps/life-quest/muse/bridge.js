'use strict'
const el=id=>document.getElementById(id)
function dates(){
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Melbourne',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',hourCycle:'h23'}).formatToParts().map(x=>[x.type,+x.value]))
  return [0,1].map(i=>new Date(Date.UTC(parts.year,parts.month-1,parts.day+i)).toISOString().slice(0,10))
}
let writing=false, polling=false, lastDraw=""
let idx=0,folder,manual=false,request=0,shown=''
const statusText=s=>el('status').textContent=s
function clear(){
  lastDraw=''
  el('app').hidden=true
  el('app').removeAttribute('href')
  el('cards').replaceChildren()
}
function draw(data,state){
  const key=JSON.stringify([data,state?.pending,!!state?.phone,!!state?.live,state&&[...state.marks]])
  if(key===lastDraw)return
  clear()
  if(data.date!==dates()[idx] || !Array.isArray(data.goals)||data.goals.length>5)throw Error()
  const rows=data.goals.map(s=>{
    const p=s.split('|').map(x=>x.trim())
    if(!/^P[123]$/.test(p[0])||!['지성','탐험','건강','자산'].includes(p[1])||!p[2]||p[2].length>120||p.length>4||(p[3]||'').length>200||/[\x00-\x1f]/.test(s))throw Error()
    return p
  }).sort((a,b)=>a[0].localeCompare(b[0]))
  statusText(data.date+'　·　'+rows.length+'개')
  if(state){
    const count=rows.filter(r=>state.marks.get(r[2])?.done).length
    statusText(data.date+' · '+count+'/'+rows.length+' 완료 · '+(state.pending?'iPhone 반영 대기':state.live?'iPhone 기록 일치':state.phone?'iPhone 기록 수신':'iPhone 기록 대기'))
  }
  rows.forEach(([rank,area,title,step],i)=>{
    const card=document.createElement('article')
    for(const [tag,text] of [['b',(i===0&&rank==='P1'?'MAIN · ':'')+rank+' · '+area],['h3',title],['p',step]]){
      if(text){const item=document.createElement(tag);item.textContent=text;card.append(item)}
    }
    if(state){
      const done=state.marks.get(title)?.done===true
      const button=document.createElement('button')
      button.textContent=done?'✓ 완료됨 · 취소':'완료하기'
      button.setAttribute('aria-pressed',done)
      button.setAttribute('aria-label',title+(done?' 완료 취소':' 완료'))
      button.onclick=async()=>{
        if(writing||!folder||data.date!==dates()[0])return
        writing=true
        ++request
        lastDraw=''
        const dir=folder
        button.disabled=true
        try{
          if(await dir.requestPermission({mode:'readwrite'})!=='granted')throw Error()
          await progress.update(dir,data.date,title,!done)
          if(dir===folder)await load()
        }catch{button.disabled=false;statusText('저장하지 못했습니다. 읽기·쓰기 권한을 확인하세요.')}
        finally{writing=false}
      }
      card.append(button)
    }
    el('cards').append(card)
  })
  lastDraw=key
  if(rows.length){
    el('app').href='lifequest-dkim://review/#'+encodeURIComponent(JSON.stringify(data))
    el('app').hidden=false
  }
}
async function load(){
  const id=++request,date=dates()[idx]
  shown=date
  el('today').setAttribute('aria-pressed',idx===0)
  el('next').setAttribute('aria-pressed',idx===1)
  el('off').hidden=!folder
  if(!folder||manual){clear();statusText(date+' · 폴더를 연결하거나 파일을 여세요.');return}
  try{
    const dir=folder
    const permission=await dir.queryPermission({mode:'readwrite'})
    if(id!==request)return
    el('resume').hidden=permission==='granted'
    const file=await (await folder.getFileHandle(date+'.json')).getFile()
    if(file.size>16000)throw Error()
    const data=JSON.parse(await file.text())
    const state=idx===0 ? await progress.snapshot(dir,date) : null
    if(id===request)draw(data,state)
  }catch(e){
    if(id!==request)return
    clear()
    statusText(date+(e.name==='NotFoundError'?' · 아직 도착한 목표가 없어요.':' · 폴더 권한 또는 파일 형식을 확인하세요.'))
  }
}
function select(i){idx=i;manual=false;load()}
el('today').onclick=()=>select(0)
el('next').onclick=()=>select(1)
async function handle(value){
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('life-quest-inbox',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('folder')
    req.onsuccess=()=>resolve(req.result)
    req.onerror=reject
  })
  return new Promise((resolve,reject)=>{
    const store=db.transaction('folder','readwrite').objectStore('folder')
    const op=value===undefined?store.get(1):value===null?store.delete(1):store.put(value,1)
    op.onsuccess=()=>resolve(op.result)
    op.onerror=reject
  })
}
el('resume').onclick=async()=>{
  try{if(await folder.requestPermission({mode:'readwrite'})==='granted')select(idx)
  else statusText('읽기·쓰기 권한이 필요합니다.')}catch{statusText('폴더를 다시 선택하세요.')}
}
el('folder').onclick=async()=>{
  try{
    if(!window.showDirectoryPicker)return statusText('Mac Chrome에서 연결하거나 파일 열기를 사용하세요.')
    const dir=await showDirectoryPicker({mode:'readwrite'})
    if(dir.name!=='LifeQuest')return statusText('LifeQuest 전용 폴더만 선택하세요.')
    folder=dir;select(idx);await handle(dir)
  }catch(e){if(e.name!=='AbortError')statusText('폴더를 다시 선택해 주세요.')}
}
el('off').onclick=async()=>{folder=null;el("resume").hidden=true;select(idx);await handle(null)}
function review(data){
  const i=dates().indexOf(data.date)
  if(i===-1)throw Error()
  idx=i;manual=true;load();draw(data)
}
el('file').onchange=async e=>{
  try{const f=e.target.files[0];if(f.size>16000)throw Error();review(JSON.parse(await f.text()))}
  catch{statusText('오늘 또는 내일의 Life Quest JSON 파일을 선택하세요.')}
  e.target.value=''
}
function draft(){return {date:dates()[idx],goals:el('draft').value.trim().split(/\r?\n/)}}
el('preview').onclick=()=>{try{review(draft())}catch{statusText('형식을 확인하세요. 목표는 최대 5개예요.')}}
el('copy').onclick=async()=>{
  try{const d=draft();review(d);await navigator.clipboard.writeText(location.origin+location.pathname+'#'+encodeURIComponent(JSON.stringify(d)));statusText('링크를 복사했어요. 개인 기기에서만 여세요.')}
  catch{statusText('입력 형식과 복사 권한을 확인하세요.')}
}
async function init(){
  if(location.hash){
    const raw=location.hash.slice(1)
    history.replaceState(null,'',location.pathname)
    try{review(JSON.parse(decodeURIComponent(raw)))}catch{statusText('링크 형식이나 목표 날짜를 확인하세요.')}
    return
  }
  load()
  try{const saved=await handle();if(saved&&!folder&&!manual){folder=saved;load()}}catch{}
}
init()
// Never overlap reads or replace an unchanged card while a button has focus.
async function refresh(){
  if(writing||polling||document.hidden||manual&&shown===dates()[idx]||!folder)return
  polling=true
  try{await load()}finally{polling=false}
}
document.addEventListener('visibilitychange',refresh)
setInterval(refresh,850)
