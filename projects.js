const imageKeys=new WeakMap(),assets=new Map(),past=[],future=[]
let head=null,restoring=false,saveTimer,saveSeq=0,dbHandle,dirtyProject=false,autoKey='latest',savedPresets=[]
function readURL(file){
  return new Promise((resolve,reject)=>{
    const r=new FileReader()
    r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)
  })
}
function rememberImage(img,key=crypto.randomUUID()){
  if(!imageKeys.has(img))imageKeys.set(img,key)
  assets.set(imageKeys.get(img),img)
  return imageKeys.get(img)
}
function projectPhotoUI(){
  $('info').textContent=photo.width+' × '+photo.height+' px'
  $('list').replaceChildren()
  effects.forEach((f,i)=>{
    const button=document.createElement('button'),thumb=document.createElement('canvas')
    filter(thumb,240,f,f.values)
    button.append(thumb,f.name);button.onclick=()=>select(i)
    $('list').append(button)
  })
}
function effectState(){
  return {effect:effects[active].name,values:inputs.map(el=>+el.value),tint:$('tint').value,
    settings:[dotSize,dotAngle,vignette,thresholdEl,pixels,spread,softness,brush,hardness,flow].map(el=>+el.value),
    grain:currentGrain(),print:printSettings(),scope:$('scope').value,graphics}
}
function getProject(){
  const state={version:1,...effectState(),board:boardState(),photo:rememberImage(board?.items[0].img||photo),name:$('status').textContent,
    pieces:pieces.map(p=>({...p,img:p.img?rememberImage(p.img):null})),layers,boxes,points,strokes,
    hidden:$('hideBG').checked,background:$('backgroundMode').value}
  const ui={photoIndex,editing,layer:current?.id,paper:piece?.id,boxIndex,selected,mode,graphicIndex,panPaper}
  return {data:JSON.stringify(state),ui}
}
function packProject(snap=getProject()){
  const state=JSON.parse(snap.data),images={}
  for(const id of [state.photo,...(state.board?.items||[]).map(p=>p.img),...state.pieces.map(p=>p.img)])if(id)images[id]=assets.get(id).src
  return {format:'effect-studio',state,images,ui:snap.ui}
}
function restoreEffect(s){
  const i=effects.findIndex(f=>f.name===s.effect)
  select(i<0?0:i)
  inputs.forEach((el,k)=>setRange(el,s.values[k]))
  $('tint').value=s.tint
  ;[dotSize,dotAngle,vignette,thresholdEl,pixels,spread,softness,brush,hardness,flow].forEach((el,k)=>setRange(el,s.settings[k]))
  for(const [key,el] of Object.entries(grainInputs))setRange(el,s.grain[key])
  for(const [key,el] of Object.entries(printInputs))setRange(el,s.print[key])
  $('scope').value=s.scope;scopeTip()
  graphics.splice(0,graphics.length,...s.graphics);graphicIndex=0;graphicUI()
}
function restoreState(snap){
  const s=JSON.parse(snap.data),ui=snap.ui||{}
  restoring=true
  try{
    priorVisibility=null;cancelAnimationFrame(pending);original=false
    const next=assets.get(s.photo),changed=photo!==next
    photo=next;restoreBoard(s.board,ui.photoIndex);$('status').textContent=s.name
    if(changed)projectPhotoUI()
    pieces.splice(0,pieces.length,...s.pieces.map(p=>({...p,img:p.img?assets.get(p.img):null})))
    layers.splice(0,layers.length,...s.layers)
    boxes=s.boxes;boxIndex=Math.min(ui.boxIndex||0,Math.max(0,boxes.length-1))
    piece=pieces.find(p=>p.id===ui.paper)||pieces.at(-1)
    current=layers.find(l=>l.id===ui.layer)||layers.at(-1)
    serial=Math.max(0,...layers.map(l=>l.id));paperSerial=Math.max(0,...pieces.map(p=>p.id))
    for(const stack of [paperHistory,undoStack,boxHistory,historyHeat])stack.length=0
    maskTool="";maskDraft=[];maskStroke=null;paperMulti.clear();extraItems.clear();drawing=false;gesture=null;paperDrag=null;drag=null
    $('hideBG').checked=s.hidden
    restoreEffect(s)
    points=s.points;strokes=s.strokes;selected=ui.selected||0;tool(ui.mode||0)
    graphicIndex=Math.min(ui.graphicIndex||0,Math.max(0,graphics.length-1));graphicUI()
    $('backgroundMode').value=s.background
    panPaper=!!ui.panPaper;paperUI();selectLayer(current);boxUI()
    tab(ui.editing||false);render()
    head=getProject()
  }finally{restoring=false}
}
async function openProject(data){
  if(data?.format!=='effect-studio'||data.state?.version!==1)throw Error('지원하지 않는 프로젝트 파일입니다.')
  const s={...data.state,board:structuredClone(data.state.board)}
  for(const key of ['layers','pieces','boxes','strokes','points','graphics','settings','values'])if(!Array.isArray(s[key]))throw Error('편집 데이터가 손상됐습니다.')
  const ids=new Map(),loaded=[]
  for(const id of new Set([s.photo,...(s.board?.items||[]).map(p=>p.img),...s.pieces.map(p=>p.img).filter(Boolean)])){
    const url=data.images[id]
    if(typeof url!=='string'||!/^data:image\/(png|jpeg|avif|webp);base64,/i.test(url))throw Error('이미지를 확인하세요.')
    const img=new Image();img.src=url;await img.decode()
    img.hasAlpha=url.startsWith('data:image/png')
    loaded.push([id,img])
  }
  for(const [id,img] of loaded)ids.set(id,rememberImage(img))
  const prev=head
  if(s.board){
    const {w,h,items}=s.board
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>64000000||!items.length)throw Error('캔버스 오류')
    migratePictures(s)
    for(const p of items)p.img=ids.get(p.img)
  }
  const state={...s,photo:ids.get(s.photo),pieces:s.pieces.map(p=>({...p,img:ids.get(p.img)||null}))}
  try{restoreState({data:JSON.stringify(state),ui:data.ui})}
  catch(err){if(prev)restoreState(prev);throw err}
  if(prev){past.push(prev);future.length=0}
  historyButtons()
}
function historyButtons(){
  while(past.length>55)past.shift()
  if(assets.size>1){
    const used=new Set()
    for(const snapshot of [head,...past,...future]){
      if(!snapshot)continue
      const state=JSON.parse(snapshot.data)
      used.add(state.photo);for(const p of state.board?.items||[])used.add(p.img)
      for(const p of state.pieces)used.add(p.img)
    }
    for(const key of assets.keys())if(!used.has(key))assets.delete(key)
  }
  $('undoAll').disabled=!past.length;$('redoAll').disabled=!future.length
}
function checkpoint(){
  if(!photo||restoring||!head)return
  const next=getProject()
  if(next.data!==head.data){
    past.push(head);if(past.length>55)past.shift()
    future.length=0;head=next;historyButtons();queueSave()
  }else head.ui=next.ui
}
function historyMove(back){
  checkpoint()
  const from=back?past:future,to=back?future:past
  if(!from.length)return
  to.push(head);restoreState(from.pop());historyButtons();queueSave()
}
function projectLoaded(img){
  rememberImage(img)
  if(!head){head=getProject();historyButtons();if(img.src!==sample)queueSave()}
  else checkpoint()
}
function openLocal(){
  if(!dbHandle)dbHandle=new Promise((ok,fail)=>{
    const r=indexedDB.open('effect-studio-projects',1)
    r.onupgradeneeded=()=>r.result.createObjectStore('projects')
    r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)
  })
  return dbHandle
}
async function localEntry(key,value){
  const db=await openLocal()
  return new Promise((ok,fail)=>{
    const tx=db.transaction('projects',value===undefined?'readonly':'readwrite')
    const store=tx.objectStore('projects')
    const r=value===undefined?store.get(key):store.put(value,key)
    tx.oncomplete=()=>ok(r.result)
    tx.onabort=()=>fail(tx.error)
  })
}
function savedMessage(msg){$('projectInfo').textContent=msg;$('saveFlag').textContent=msg}
function queueSave(){
  if(!$('autoSave').checked)return
  dirtyProject=true;clearTimeout(saveTimer)
  savedMessage('저장 중…')
  saveTimer=setTimeout(flushProject,240)
}
async function flushProject(){
  if(!head||!dirtyProject||!$('autoSave').checked)return
  clearTimeout(saveTimer)
  const seq=++saveSeq,snap=head
  try{
    await localEntry(autoKey,{...packProject(snap),time:Date.now()})
    if(seq===saveSeq&&snap===head){
      dirtyProject=false;savedMessage('이 기기에 저장됨')
    }
  }catch{savedMessage('저장 실패 · JSON으로 저장하세요')}
}
function renderPresets(){
  $('presets').replaceChildren(...savedPresets.map((p,i)=>new Option(p.name,i)))
  $('usePreset').disabled=$('dropPreset').disabled=!savedPresets.length
}
function initProjects(){
  $('fx').insertAdjacentHTML('beforeend','<details class=toolbox><summary>내 효과 프리셋</summary><input type=text placeholder="프리셋 이름" id=presetTitle maxlength=50><div class=row><button id=savePreset>현재 효과 저장</button><select id=presets></select></div><div class=row><button id=usePreset>적용</button><button id=dropPreset>삭제</button></div></details>')
  $('projectBtn').onclick=()=>$('projectDialog').showModal()
  $('writeJSON').onclick=()=>{
    if(photo)downloadES(new Blob([JSON.stringify(packProject())],{type:'application/json'}),'Effect-Studio.json')
  }
  $('readJSON').onclick=()=>$('jsonFile').click()
  $('jsonFile').onchange=async e=>{
    const f=e.target.files[0];e.target.value=''
    if(!f)return
    try{await openProject(JSON.parse(await f.text()));queueSave();$('projectDialog').close()}
    catch(err){$('projectInfo').textContent='열기 실패 · '+err.message}
  }
  for(const [button,key] of [['recover','latest'],['recoverForma','forma']])$(button).onclick=async()=>{
    try{
      const last=await localEntry(key)
      if(!last)throw Error('저장된 작업이 없습니다.')
      await openProject(last);queueSave();$('projectDialog').close()
    }catch(err){$('projectInfo').textContent=err.message}
  }
  $('undoAll').onclick=()=>historyMove(true);$('redoAll').onclick=()=>historyMove(false)
  $('autoSave').onchange=()=>{
    try{localStorage.setItem('es.autosave',String($('autoSave').checked))}catch{}
    if($('autoSave').checked){navigator.storage?.persist?.().catch(()=>{});queueSave()}
    else{clearTimeout(saveTimer);dirtyProject=false;savedMessage('자동 저장 꺼짐')}
  }
  try{$('autoSave').checked=localStorage.getItem('es.autosave')!=='false'}catch{}
  let inputTimer;document.addEventListener('input',()=>{clearTimeout(inputTimer);inputTimer=setTimeout(checkpoint,180)})
  for(const type of ['click','change','pointerup','keyup','focusout'])document.addEventListener(type,()=>setTimeout(checkpoint,0),true)
  window.addEventListener('keydown',e=>{
    if(!(e.ctrlKey||e.metaKey))return
    const k=e.key.toLowerCase()
    if(k==='s'){e.preventDefault();$('writeJSON').click()}
    if(['z','y'].includes(k)&&!e.target.matches('textarea,input[type=text]')){
      e.preventDefault();historyMove(k==='z'&&!e.shiftKey)
    }
  })
  function finalize(){checkpoint();flushProject()}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)finalize()})
  window.addEventListener('pagehide',finalize)
  window.addEventListener('beforeunload',e=>{checkpoint();if(dirtyProject){flushProject();e.preventDefault();e.returnValue=''}})
  renderPresets()
  localEntry('presets').then(p=>{savedPresets=p||[];renderPresets()}).catch(()=>savedMessage('브라우저 저장 불가'))
  $('savePreset').onclick=async()=>{
    savedPresets.push({name:$('presetTitle').value.trim()||effects[active].name,settings:structuredClone(effectState())})
    renderPresets();$('presets').selectedIndex=savedPresets.length-1
    try{await localEntry('presets',savedPresets)}catch{notifyES('프리셋 저장 실패')}
  }
  $('usePreset').onclick=()=>{restoreEffect(structuredClone(savedPresets[+$('presets').value].settings));render()}
  $('dropPreset').onclick=()=>{savedPresets.splice(+$('presets').value,1);renderPresets();localEntry('presets',savedPresets)}
}
async function startStudio(){
  if($('autoSave').checked){
    try{
      const last=await localEntry(autoKey)
      if(last){await openProject(last);savedMessage('이 기기에 저장됨');notifyES('마지막 작업을 복구했습니다.');return}
    }catch{savedMessage('복구 실패 · JSON 저장 권장')}
  }
  await loadPhoto()
}
